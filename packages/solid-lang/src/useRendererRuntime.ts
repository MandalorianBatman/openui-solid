// The Solid glue of lang-core's renderer runtime (`@openuidev/lang-core/runtime`).
//
//   subscribe  the one bridge: each store or query notification bumps `revision`, from the
//              first settle until disposal
//   render     a memo over the props and `revision`: the program may read any state or result
//   snapshots  memos over `revision` that keep their identity until the store (or the query
//              results) really change; `state` reconciles the store's snapshot into a Solid
//              store, so a field reader re-runs only when its own key changes
//   mount      onSettled (client only)
//   commit     scheduled with onFlush once the flush that drew a render is over, then run in an
//              effect of this component
//   unmount    the onSettled cleanup
//
// The library is fixed for a runtime's life: RendererRoot keys its message on it.
// The runtime owns every gate (streaming, bundle, generation, mounted): this file only wires
// its calls to Solid's reactivity and never branches on its state.
import type { ActionEvent, OpenUIError, ParseResult, QuerySnapshot } from "@openuidev/lang-core";
import {
  createRendererRuntime,
  type RendererRuntime,
  type RendererTree,
  type RendererView,
  type ToolProviderInput,
} from "@openuidev/lang-core/runtime";
import {
  createEffect,
  createMemo,
  createSignal,
  createStore,
  onFlush,
  onSettled,
  untrack,
  type Accessor,
  type Store,
} from "solid-js";
import type { Library } from "./library.js";

/** The Renderer props the runtime reads. Solid props are getters, so reads are tracked. */
export interface RendererRuntimeProps {
  response?: string | null;
  library: Library;
  isStreaming?: boolean;
  initialState?: Record<string, unknown>;
  toolProvider?: ToolProviderInput | null;
  onAction?: (event: ActionEvent) => void;
  onStateUpdate?: (state: Record<string, unknown>) => void;
  onError?: (errors: OpenUIError[]) => void;
  onParseResult?: (result: ParseResult | null) => void;
}

export interface RendererRuntimeBinding {
  runtime: RendererRuntime;
  /** Keeps its identity while text streams in, so readers do not re-run on every chunk. */
  view: Accessor<RendererView>;
  /** The evaluated message: follows the props and every store or query notification. */
  tree: Accessor<RendererTree>;
  /** Bumped on every store or query notification: the program may read any state or result. */
  revision: Accessor<number>;
  /** The store's snapshot: a new object on every state change, the same one otherwise. */
  storeSnapshot: Accessor<Record<string, unknown>>;
  /** The query manager's snapshot: a new object when results, loading or errors change. */
  querySnapshot: Accessor<QuerySnapshot>;
  /** The store's snapshot as a Solid store: a read tracks only the key it reads. */
  state: Store<Record<string, unknown>>;
}

/** One renderer runtime for the calling component's life. Call it in a component body. */
export function useRendererRuntime(props: RendererRuntimeProps): RendererRuntimeBinding {
  const runtime = createRendererRuntime({
    library: untrack(() => props.library),
    initialState: () => props.initialState,
    toolProvider: () => props.toolProvider ?? undefined,
    // Read on every call, so new callback props never re-create anything.
    callbacks: () =>
      untrack(() => ({
        onAction: props.onAction,
        onStateUpdate: props.onStateUpdate,
        onError: props.onError,
        onParseResult: props.onParseResult,
      })),
  });

  // The runtime's notifications can arrive while Solid runs an effect (a child persisting its
  // default value), so the revision may be written from owned scope.
  const [revision, setRevision] = createSignal(0, { ownedWrite: true });

  // The runtime memoizes: the same objects come back while nothing changed, so the memos below
  // only notify their readers on a real change.
  const out = createMemo(() => {
    revision();
    return runtime.render(props.response ?? null, props.isStreaming ?? false);
  });
  const view = createMemo(() => out().view);
  const tree = createMemo(() => out().tree);
  const storeSnapshot = createMemo(() => {
    revision();
    return view().store.getSnapshot();
  });
  const querySnapshot = createMemo(() => {
    revision();
    return view().queryManager.getSnapshot();
  });
  // Reconciled from each snapshot: only the keys whose values changed notify their readers.
  const [state] = createStore(() => storeSnapshot());

  // Client only: follow the runtime's notifications for the mounted life, then mount.
  onSettled(() => {
    const stop = runtime.subscribe(() => setRevision((n) => n + 1));
    runtime.mount();
    return () => {
      stop();
      runtime.unmount();
    };
  });

  // After every render: sync state, queries, mutations, errors and the parse result. Commit is
  // keyed inside the runtime, so a repeat is a no-op.
  // It runs once the flush that drew the render is over (vue-lang's nextTick): the children's
  // default-value effects of that flush have run, and the store and query notifications commit
  // causes start an update of their own. `drawn` carries the render out of that flush into an
  // effect, so a host callback that throws reaches the app's error boundary.
  const [drawn, setDrawn] = createSignal<object>();
  createEffect(
    () => out(),
    (rendered) => onFlush(() => setDrawn(rendered)),
  );
  // Deferred: nothing is drawn yet at creation, and the first commit is mount()'s.
  // Host callbacks may read reactive values; those reads are one-off, not subscriptions.
  createEffect(drawn, () => untrack(() => runtime.commit()), { defer: true });

  return { runtime, view, tree, revision, storeSnapshot, querySnapshot, state };
}
