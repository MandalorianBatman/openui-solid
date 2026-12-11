import type {
  ElementNode,
  LibraryActionEvent,
  OpenUIError,
  ParseResult,
} from "@openuidev/lang-core";
import type { ToolProviderInput } from "@openuidev/lang-core/runtime";
import type { JSX } from "@solidjs/web";
import {
  createContext,
  createMemo,
  omit,
  Show,
  untrack,
  useContext,
  type Accessor,
  type Element,
} from "solid-js";
import { OpenUIContext, type OpenUIContextValue } from "./context.js";
import type { Library } from "./library.js";
import { dimStyle, Spinner } from "./parts.js";
import { ElementRenderer, RenderErrorContext, renderNode } from "./RenderNode.js";
import { useRendererRuntime, type RendererRuntimeProps } from "./useRendererRuntime.js";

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
  /** Your own layout from the slots (`Renderer.Content`, `Renderer.QueryLoading`, ...). */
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

/** One message's runtime: provides the contexts and renders its children. */
function RendererMessage(props: RendererProps): Element {
  const { runtime, view, tree, epoch } = useRendererRuntime(props as RendererRuntimeProps);

  const isStreaming = createMemo(() => view().isStreaming);
  const isQueryLoading = createMemo(() => tree().isQueryLoading);
  const storeSnapshot = createMemo(() => {
    epoch();
    return view().store.getSnapshot();
  });
  const querySnapshot = createMemo(() => {
    epoch();
    return view().queryManager.getSnapshot();
  });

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
    epoch,
    storeSnapshot,
    querySnapshot,
    get evaluationContext() {
      return view().evaluationContext;
    },
    getFieldValue: (formName, name) => {
      epoch();
      return view().getFieldValue(formName, name);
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
      <RenderErrorContext value={(owner, failure) => runtime.setRenderError(owner, failure)}>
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
      {(library) => <RendererMessage {...(props as RendererProps)} library={library} />}
    </Show>
  );
}

/** Displays generated content, preserving mounted components while queries load or fail. */
export function RendererContent(props: { hidden?: boolean; class?: string }): Element {
  const renderer = useRendererContext();
  return (
    <Show when={renderer.root()}>
      {(root) => (
        <div
          style={dimStyle(renderer.query().isLoading)}
          class={props.class}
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

/** A button that retries the failed queries. */
export function RendererRetry(props: {
  disabled?: boolean;
  class?: string;
  children?: Element;
}): JSX.Element {
  const query = useRendererQuery();
  return (
    <button
      type="button"
      class={props.class}
      disabled={props.disabled || query().isLoading || query().errors.length === 0}
      onClick={() => query().retry()}
    >
      {props.children ?? "Retry"}
    </button>
  );
}

/** What `Renderer` shows without children, to compose with your own. */
export function RendererDefaultContent(props: { class?: string }): Element {
  const renderer = useRendererContext();
  return (
    <Show when={renderer.root()}>
      {(root) => (
        <div
          class={["openui-renderer", props.class]}
          aria-busy={renderer.query().isLoading ? "true" : undefined}
          style={{ position: "relative" }}
        >
          <Show when={renderer.query().isLoading}>{renderer.loader()}</Show>
          <div style={dimStyle(renderer.query().isLoading)}>
            <ElementRenderer node={root()} />
          </div>
        </div>
      )}
    </Show>
  );
}

function DefaultRenderer<L extends Library>(props: RendererProps<L>): Element {
  const rest = omit(props, "children", "class");
  return (
    <RendererRoot {...rest}>
      {props.children ?? <RendererDefaultContent class={props.class} />}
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
