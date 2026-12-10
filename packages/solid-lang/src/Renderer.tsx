import type {
  ElementNode,
  LibraryActionEvent,
  OpenUIError,
  ParseResult,
} from "@openuidev/lang-core";
import type { ToolProviderInput } from "@openuidev/lang-core/runtime";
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
import { ElementRenderer, RenderErrorContext, renderNode } from "./RenderNode.js";
import { useRendererRuntime, type RendererRuntimeProps } from "./runtime.js";

export interface RendererQueryState {
  /** A query is waiting for generation or fetching data. */
  isLoading: boolean;
  errors: OpenUIError[];
  retry: () => void;
  isRetrying: boolean;
}

/**
 * The Renderer's props. `RendererProps<typeof library>` types `onAction`'s event by the
 * library's custom actions.
 */
export interface RendererProps<L extends Library = Library> {
  /** The model's answer so far: OpenUI Lang, or a stored message with protocol markers. */
  response?: string | null;
  /** The component library from `createLibrary()`. */
  library: L;
  /** The model is still writing: elements draw as they arrive and interactions wait. */
  isStreaming?: boolean;
  /** A component ran an action (a button's @ToAssistant, a custom action, ...). */
  onAction?: (event: LibraryActionEvent<L>) => void;
  /** The state changed (raw state map). Declared defaults do not call it. */
  onStateUpdate?: (state: Record<string, unknown>) => void;
  /** State to restore: `$`-prefixed keys are bindings, other keys are forms. */
  initialState?: Record<string, unknown>;
  /** The raw (unevaluated) parse result, whenever it changes. */
  onParseResult?: (result: ParseResult | null) => void;
  /** Tools for `Query()` and `Mutation()`: a function map or an MCP client. */
  toolProvider?: ToolProviderInput | null;
  /** What to show while a query loads. Defaults to a small spinner. */
  queryLoader?: Element;
  /** Structured errors; `[]` once they clear. Without it, one console.error. */
  onError?: (errors: OpenUIError[]) => void;
  /** Class for the default content's root element. */
  class?: string;
  /** Compose your own layout from `Renderer.Content`, `Renderer.QueryLoading`, ... */
  children?: Element;
}

interface RendererContextValue {
  root: Accessor<ElementNode | null>;
  query: Accessor<RendererQueryState>;
  loader: () => Element;
}

const RendererContext = createContext<RendererContextValue>();

/** Query loading, failures and retry of the nearest Renderer. */
export function useRendererQuery(): Accessor<RendererQueryState> {
  return useContext(RendererContext).query;
}

/** One message's runtime: provides the contexts and renders its children. */
function RendererMessage(props: RendererProps) {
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

/** The runtime without presentation: renders its children inside the Renderer's contexts. */
export function RendererRoot<L extends Library>(props: RendererProps<L>): Element {
  // A runtime belongs to one library: a different library starts a new message.
  return (
    <Show when={props.library} keyed>
      {(library) => <RendererMessage {...(props as RendererProps)} library={library} />}
    </Show>
  );
}

/** The generated content, kept mounted while queries load or fail. */
export function RendererContent(props: { hidden?: boolean; class?: string }): Element {
  const renderer = useContext(RendererContext);
  return (
    <Show when={renderer.root()}>
      {(root) => (
        <div
          class={props.class}
          aria-busy={renderer.query().isLoading ? "true" : undefined}
          hidden={props.hidden || renderer.query().errors.length > 0}
          style={{
            opacity: renderer.query().isLoading ? 0.7 : 1,
            transition: "opacity 0.2s ease",
          }}
        >
          <ElementRenderer node={root()} />
        </div>
      )}
    </Show>
  );
}

/** Query loading feedback, except while a query failure is shown. */
export function RendererQueryLoading(props: { children?: Element }): Element {
  const renderer = useContext(RendererContext);
  return (
    <Show when={renderer.query().isLoading && renderer.query().errors.length === 0}>
      {props.children ?? renderer.loader()}
    </Show>
  );
}

/** Its children when queries fail. */
export function RendererQueryError(props: { children?: Element }): Element {
  const query = useRendererQuery();
  return <Show when={query().errors.length > 0}>{props.children}</Show>;
}

/** A button that refetches the failed queries. */
export function RendererRetry(props: { disabled?: boolean; class?: string; children?: Element }) {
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

/** What `<Renderer>` shows without children: the content, dimmed under a loader while queries run. */
export function RendererDefaultContent(props: { class?: string }): Element {
  const renderer = useContext(RendererContext);
  return (
    <Show when={renderer.root()}>
      {(root) => (
        <div
          class={["openui-renderer", props.class]}
          aria-busy={renderer.query().isLoading ? "true" : undefined}
          style={{ position: "relative" }}
        >
          <Show when={renderer.query().isLoading}>{renderer.loader()}</Show>
          <div
            style={{
              opacity: renderer.query().isLoading ? 0.7 : 1,
              transition: "opacity 0.2s ease",
            }}
          >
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

let spinnerStyleInjected = false;

/** The default query loader: a small spinner in the top-right corner. */
function Spinner(): Element {
  if (!spinnerStyleInjected && typeof document !== "undefined") {
    spinnerStyleInjected = true;
    const style = document.createElement("style");
    style.textContent =
      "@keyframes openui-solid-spin { to { transform: rotate(360deg); } }";
    document.head.appendChild(style);
  }
  return (
    <div
      role="status"
      aria-label="Loading data"
      style={{
        position: "absolute",
        top: "8px",
        right: "8px",
        width: "16px",
        height: "16px",
        border: "2px solid #e5e7eb",
        "border-top-color": "#3b82f6",
        "border-radius": "50%",
        animation: "openui-solid-spin 0.6s linear infinite",
        "z-index": 10,
      }}
    />
  );
}
