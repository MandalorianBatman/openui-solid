import type {
  ElementNode,
  LibraryActionEvent,
  OpenUIError,
  ParseResult,
} from "@openuidev/lang-core";
import type { ToolProviderInput } from "@openuidev/lang-core/runtime";
import type { JSX } from "@solidjs/web";
import {
  children,
  createContext,
  createMemo,
  deep,
  getObserver,
  omit,
  Show,
  untrack,
  useContext,
  type Accessor,
  type Element,
} from "solid-js";
import { OpenUIContext, type OpenUIContextValue } from "./context.js";
import type { Library } from "./library.js";
import { dimStyle, errorStyle, Spinner } from "./parts.js";
import { ElementRenderer, RenderErrorContext, renderNode } from "./RenderNode.js";
import { useRendererRuntime } from "./useRendererRuntime.js";

export interface RendererQueryState {
  /** Whether any query is waiting for generation or fetching data. */
  isLoading: boolean;
  errors: OpenUIError[];
  retry: () => void;
  isRetrying: boolean;
}

/**
 * Props accepted by the Renderer (and Renderer.Root). `RendererProps<typeof library>` types
 * `onAction`'s event by the library's custom actions; the default is `ActionEvent`.
 */
export interface RendererProps<L extends Library = Library> {
  /** Raw response: openui-lang code, or a stored message with protocol markers. */
  response?: string | null;
  /** Component library from createLibrary(). */
  library: L;
  /** Whether the LLM is still streaming (form interactions disabled during streaming). */
  isStreaming?: boolean;
  /** Callback when a component triggers an action. Typed by the library's custom actions. */
  onAction?: (event: LibraryActionEvent<L>) => void;
  /** Called whenever the state changes, with the raw state map. Declared defaults do not call it. */
  onStateUpdate?: (state: Record<string, unknown>) => void;
  /** State to restore: `$`-prefixed keys are bindings, everything else is form state. */
  initialState?: Record<string, unknown>;
  /** Called whenever the parse result changes, with the raw (unevaluated) result. */
  onParseResult?: (result: ParseResult | null) => void;
  /** Tool provider for Query()/Mutation() calls: a function map or an MCP client. */
  toolProvider?: ToolProviderInput | null;
  /** Custom loading indicator. Defaults to a spinner. */
  queryLoader?: Element;
  /** Called with structured errors; [] when they are resolved. Without it, one console.error. */
  onError?: (errors: OpenUIError[]) => void;
  /** Class for the default content's root element. */
  class?: string;
  /**
   * Your own layout from the slots (`Renderer.Content`, `Renderer.QueryLoading`, ...). Children
   * that draw nothing (`undefined`, `null`, `false`, an empty array) show the default content; for
   * a Renderer that shows only what its children draw, use `Renderer.Root`.
   */
  children?: Element;
}

interface RendererContextValue {
  root: Accessor<ElementNode | null>;
  query: Accessor<RendererQueryState>;
  loader: () => Element;
}

const RendererContext = createContext<RendererContextValue>();

function useRendererContext(): RendererContextValue {
  return useContext(RendererContext);
}

/** Query loading, failures and retry of the nearest Renderer root. */
export function useRendererQuery(): Accessor<RendererQueryState> {
  return useRendererContext().query;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** One message's runtime: provides the contexts and renders its children. */
function RendererMessage(props: RendererProps): Element {
  const { runtime, view, tree, revision, storeSnapshot, querySnapshot, state } =
    useRendererRuntime(props);

  const isStreaming = createMemo(() => view().isStreaming);
  const isQueryLoading = createMemo(() => tree().isQueryLoading);

  // Imperative calls (event handlers, effects) act on the view current at call time: an explicit
  // one-off read, not a subscription.
  const current = () => untrack(view);

  // One object for the message's life. The view keeps its identity while text streams in, so
  // the members that read it do not re-run on every chunk.
  const context: OpenUIContextValue = {
    library: untrack(() => props.library),
    renderNode,
    triggerAction: (...args) => current().triggerAction(...args),
    isStreaming,
    isQueryLoading,
    get store() {
      return view().store;
    },
    epoch: revision,
    storeSnapshot,
    querySnapshot,
    get evaluationContext() {
      return view().evaluationContext;
    },
    // Tracks the field's entry in `state`, down to every leaf of its value; the value itself is
    // the runtime's, so bindings and form fields read exactly as lang-core defines them. Only a
    // tracked read walks the value: an event handler's read subscribes nothing.
    getFieldValue: (formName, name) => {
      const scope = formName ? state[formName] : state;
      if (getObserver() && isRecord(scope)) deep(scope[name]);
      return current().getFieldValue(formName, name);
    },
    setFieldValue: (...args) => current().setFieldValue(...args),
    applyDefault: (request) => current().applyDefault(request),
    getParseResult: () => runtime.getParseResult(),
    get queryManager() {
      return view().queryManager;
    },
  };

  const query = createMemo<RendererQueryState>(() => {
    const { isQueryLoading: isLoading, queryErrors } = tree();
    return {
      isLoading,
      errors: queryErrors,
      retry: () => runtime.retry(),
      isRetrying: queryErrors.length > 0 && isLoading,
    };
  });

  const rendererContext: RendererContextValue = {
    root: createMemo(() => tree().root),
    query,
    loader: () => props.queryLoader ?? <Spinner />,
  };

  return (
    <OpenUIContext value={context}>
      <RenderErrorContext value={(boundary, failure) => runtime.setRenderError(boundary, failure)}>
        <RendererContext value={rendererContext}>{props.children}</RendererContext>
      </RenderErrorContext>
    </OpenUIContext>
  );
}

/** The runtime without presentation: renders its children. */
export function RendererRoot<L extends Library>(props: RendererProps<L>): Element {
  // A runtime belongs to one library: a different library starts a new message.
  return (
    <Show when={props.library} keyed>
      {(library) => <RendererMessage {...props} library={library} />}
    </Show>
  );
}

/**
 * Attributes for a slot's root `<div>`. `style` takes an object, merged under the slot's own
 * style; `class` is added to the slot's own classes.
 */
type DivSlotProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "style"> & {
  style?: JSX.CSSProperties;
};

/** Props of `Renderer.Content`: any attribute of its root `<div>`. */
export type RendererContentProps = DivSlotProps;

/** Displays generated content, preserving mounted components while queries load or fail. */
export function RendererContent(props: RendererContentProps): Element {
  const renderer = useRendererContext();
  const rest = omit(props, "style", "hidden");
  return (
    <Show when={renderer.root()}>
      {(root) => (
        <div
          {...rest}
          style={{ ...props.style, ...dimStyle(renderer.query().isLoading) }}
          aria-busy={renderer.query().isLoading ? "true" : undefined}
          hidden={props.hidden || renderer.query().errors.length > 0}
        >
          <ElementRenderer node={root()} />
        </div>
      )}
    </Show>
  );
}

/** Shows query loading feedback, except while a query failure is being displayed. */
export function RendererQueryLoading(props: { children?: Element }): Element {
  const renderer = useRendererContext();
  return (
    <Show when={renderer.query().isLoading && renderer.query().errors.length === 0}>
      {props.children ?? renderer.loader()}
    </Show>
  );
}

/** Shows its children when queries fail; renders nothing without them. */
export function RendererQueryError(props: { children?: Element }): Element {
  const query = useRendererQuery();
  return <Show when={query().errors.length > 0}>{props.children}</Show>;
}

/**
 * Props of `Renderer.Retry`: any attribute of its `<button>` except `type` and `onClick`, which
 * are the retry itself.
 */
export type RendererRetryProps = Omit<
  JSX.ButtonHTMLAttributes<HTMLButtonElement>,
  "type" | "onClick"
>;

/** A button that retries the failed queries. */
export function RendererRetry(props: RendererRetryProps): JSX.Element {
  const query = useRendererQuery();
  const rest = omit(props, "disabled", "children");
  return (
    <button
      {...rest}
      type="button"
      disabled={props.disabled || query().isLoading || query().errors.length === 0}
      onClick={() => query().retry()}
    >
      {props.children ?? "Retry"}
    </button>
  );
}

/** Props of `Renderer.DefaultContent`: any attribute of its root `<div>`. */
export type RendererDefaultContentProps = DivSlotProps;

/**
 * What `Renderer` shows without children, to compose with your own: the answer, dimmed under a
 * spinner while queries load, and a notice with a Retry button above it when a query fails.
 *
 * The notice reads "Some data could not be loaded." and the button "Retry", in English. For other
 * wording or another language, compose the slots instead:
 *
 * ```tsx
 * <Renderer.Root response={text()} library={library}>
 *   <Renderer.QueryError>
 *     <p role="alert">Daten konnten nicht geladen werden. <Renderer.Retry>Erneut</Renderer.Retry></p>
 *   </Renderer.QueryError>
 *   <Renderer.QueryLoading />
 *   <Renderer.Content />
 * </Renderer.Root>
 * ```
 */
export function RendererDefaultContent(props: RendererDefaultContentProps): Element {
  const renderer = useRendererContext();
  const rest = omit(props, "class", "style");
  return (
    <Show when={renderer.root()}>
      {(root) => (
        <div
          {...rest}
          class={["openui-renderer", props.class]}
          aria-busy={renderer.query().isLoading ? "true" : undefined}
          style={{ ...props.style, position: "relative" }}
        >
          <Show when={renderer.query().isLoading}>{renderer.loader()}</Show>
          <RendererQueryError>
            <div role="alert" class="openui-renderer__error" style={errorStyle}>
              <span class="openui-renderer__error-message">Some data could not be loaded.</span>
              <RendererRetry class="openui-renderer__retry" />
            </div>
          </RendererQueryError>
          <div style={dimStyle(renderer.query().isLoading)}>
            <ElementRenderer node={root()} />
          </div>
        </div>
      )}
    </Show>
  );
}

// `null`, `undefined` and booleans draw nothing: `{cond() && <X />}` with `cond()` false.
const isDrawn = (child: unknown) => child != null && typeof child !== "boolean";

/**
 * Its children, or `fallback` while they resolve to nothing. The children are created once, here
 * inside the Renderer's contexts, so the slots among them find their root.
 */
function ChildrenOr(props: { children?: Element; fallback: Element }): Element {
  const resolved = children(() => props.children);
  return (
    <Show when={resolved.toArray().some(isDrawn)} fallback={props.fallback}>
      {resolved()}
    </Show>
  );
}

function DefaultRenderer<L extends Library>(props: RendererProps<L>): Element {
  const rest = omit(props, "children", "class");
  return (
    <RendererRoot {...rest}>
      <ChildrenOr fallback={<RendererDefaultContent class={props.class} />}>
        {props.children}
      </ChildrenOr>
    </RendererRoot>
  );
}

/**
 * Draw a model's OpenUI Lang answer with a component library, live while it streams.
 *
 * ```tsx
 * <Renderer response={text()} isStreaming={streaming()} library={library} onAction={send} />
 * ```
 *
 * Compose the parts yourself with `Renderer.Root` and its slots.
 */
export const Renderer = Object.assign(DefaultRenderer, {
  Root: RendererRoot,
  Content: RendererContent,
  DefaultContent: RendererDefaultContent,
  QueryLoading: RendererQueryLoading,
  QueryError: RendererQueryError,
  Retry: RendererRetry,
});
