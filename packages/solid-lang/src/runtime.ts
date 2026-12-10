// The Solid glue of lang-core's renderer runtime (`@openuidev/lang-core/runtime`).
//
//   render     a memo that also reads the epoch, so store and query changes render again
//   subscribe  bumps the epoch from the first settle until disposal
//   mount      onSettled (client only)
//   commit     an effect on the render output: its apply phase runs after the DOM updated
//   unmount    the onSettled cleanup
//
// The runtime owns every gate (streaming, bundle, generation, mounted): this file only wires
// its calls to Solid's reactivity and never branches on its state.
import type { ActionEvent, OpenUIError, ParseResult } from "@openuidev/lang-core";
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
  onSettled,
  untrack,
  type Accessor,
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
  /** Bumped on every store or query notification. */
  epoch: Accessor<number>;
}

/** One renderer runtime for the calling component's life. Call it in a component body. */
export function useRendererRuntime(props: RendererRuntimeProps): RendererRuntimeBinding {
  const runtime = createRendererRuntime({
    // Fixed for the runtime's life: the Renderer starts a new message when the library changes.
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

  // Internal plumbing: the runtime's notifications can arrive while Solid runs an effect (a
  // child persisting its default value), so the epoch may be written from owned scope.
  const [epoch, setEpoch] = createSignal(0, { ownedWrite: true });

  // The runtime memoizes: the same objects come back while nothing changed, so the memos below
  // only notify their readers on a real change.
  const out = createMemo(() => {
    epoch();
    return runtime.render(props.response ?? null, props.isStreaming ?? false);
  });
  const view = createMemo(() => out().view);
  const tree = createMemo(() => out().tree);

  // Client only: follow the runtime's notifications for the mounted life, then mount.
  onSettled(() => {
    const stop = runtime.subscribe(() => setEpoch((n) => n + 1));
    runtime.mount();
    return () => {
      stop();
      runtime.unmount();
    };
  });

  // After every render: sync state, queries, mutations, errors and the parse result. Commit is
  // keyed inside the runtime, so a repeat is a no-op, and before mount it does nothing.
  createEffect(
    () => out(),
    () => runtime.commit(),
  );

  return { runtime, view, tree, epoch };
}
