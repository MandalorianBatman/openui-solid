import { isElementNode, type ElementNode } from "@openuidev/lang-core";
import { rendersSame, type RendererRuntime } from "@openuidev/lang-core/runtime";
import {
  createContext,
  createEffect,
  createMemo,
  Errored,
  For,
  Match,
  onCleanup,
  onFlush,
  onSettled,
  Show,
  Switch,
  untrack,
  useContext,
  type Accessor,
  type Element,
} from "solid-js";
import { useOpenUI } from "./context.js";
import type { ComponentRenderer } from "./library.js";

/** @internal The Renderer's channel for element render failures (the runtime reports them). */
export const RenderErrorContext = createContext<RendererRuntime["setRenderError"]>();

// Booleans draw as "true"/"false", as react-lang and vue-lang draw them.
const isText = (value: unknown): value is string | number | boolean =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

/**
 * Draws a parsed value where it sits: an element, a string, number or boolean, or an array of
 * those (nested arrays too). Use it for child slots:
 *
 * ```tsx
 * component: (p) => <section><RenderNode value={p.props.children} /></section>
 * ```
 *
 * Streaming keeps every slot in place: an array is drawn by position, so a chunk that appends a
 * child mounts only that child, and a chunk that changes one leaf updates only that leaf.
 * This is the recommended way to draw a slot; `renderNode(() => value)` is the function form.
 */
export function RenderNode(props: { value: unknown }): Element {
  return (
    <Switch>
      <Match when={Array.isArray(props.value) && (props.value as readonly unknown[])}>
        {(items) => (
          <For each={items()} keyed={false}>
            {(item) => <RenderNode value={item()} />}
          </For>
        )}
      </Match>
      <Match when={isElementNode(props.value) && props.value}>
        {(node) => <ElementRenderer node={node()} />}
      </Match>
      <Match when={isText(props.value)}>{String(props.value)}</Match>
    </Switch>
  );
}

/**
 * The `renderNode` function handed to every component. Prefer `<RenderNode value={...} />`; when
 * a function suits better, pass an accessor, which follows streaming updates the same way:
 *
 * ```tsx
 * component: (p) => <section>{p.renderNode(() => p.props.children)}</section>
 * ```
 *
 * A plain value (`p.renderNode(p.props.children)`, the React and Vue form) also works, but it is
 * read once: in JSX the whole call runs again whenever the value changes, which re-creates every
 * child component on each streamed chunk. Parsed values are never functions, so a function
 * argument is always taken as an accessor.
 */
export function renderNode(value: Accessor<unknown> | unknown): Element {
  if (typeof value === "function") {
    const read = value as Accessor<unknown>;
    return <RenderNode value={read()} />;
  }
  return <RenderNode value={value} />;
}

/**
 * Draws one element with its library component.
 *
 * A chunk that leaves the element unchanged (`rendersSame`) keeps the node it was drawn with, so
 * nothing below it re-runs. A changed element of the same type updates its component's props in
 * place; only a different type mounts a different component.
 */
export function ElementRenderer(props: { node: ElementNode }): Element {
  const node = createMemo(() => props.node, { equals: rendersSame });
  return <ElementBoundary node={node()} />;
}

/** Draws `node` with its library component; a different type mounts a different component. */
function ElementView(props: { node: ElementNode }): Element {
  const ctx = useOpenUI();
  // The library holds components with their props type erased; an element's evaluated props are
  // what its component's schema describes.
  const component = createMemo(
    () => ctx.library.components[props.node.typeName]?.component as ComponentRenderer | undefined,
  );
  return (
    <Show when={component()} keyed>
      {(Component) => (
        <Component
          props={props.node.props}
          renderNode={ctx.renderNode}
          statementId={props.node.statementId}
        />
      )}
    </Show>
  );
}

/**
 * One element's error boundary, as in react-lang and vue-lang. A component that throws is
 * reported through the runtime (which ignores failures while streaming, when partial props are
 * expected), and the element's last good node, the last one that rendered without throwing, is
 * drawn again in its place; an element that never rendered draws nothing. The failed node is
 * tried again when a different element arrives, when streaming starts or ends, or when the
 * store or query results change.
 *
 * The last good node is a real render: while it shows, its component is mounted a second time
 * (Solid keeps the failed instance alive, hidden, to re-run what threw), so that instance's body
 * and effects run again, and it is disposed once the element renders again. Nothing goes through
 * the runtime twice: a default is only stored into an empty field, and queries and tools belong
 * to the program, not to a component.
 */
function ElementBoundary(props: { node: ElementNode }): Element {
  const ctx = useOpenUI();
  const setRenderError = useContext(RenderErrorContext);
  const boundary = {};
  // The fallback shows while `failed`. A node becomes `good` once the flush that drew it is over
  // without the fallback showing. That is one microtask per changed element per chunk, which is
  // cheap: unchanged elements keep their node (`rendersSame`) and schedule nothing, and a chunk
  // usually changes only the element being streamed and its ancestors.
  let failed = false;
  let good: ElementNode | undefined;
  createEffect(
    () => props.node,
    (node) =>
      onFlush(() => {
        if (!failed) good = node;
      }),
  );
  onSettled(() => () => setRenderError(boundary, null));
  // What may fix a failed element: another node, streaming starting or ending, or new state or
  // query results, which a component can read without them reaching its props.
  const retryInputs = () => [
    props.node,
    ctx.isStreaming(),
    ctx.storeSnapshot(),
    ctx.querySnapshot(),
  ];

  return (
    <Errored
      fallback={(error, reset) => {
        failed = true;
        // Reported while the fallback shows, the latest error replacing the previous one without
        // a gap; cleared when the fallback goes: the element rendered again or was removed.
        createEffect(
          () => error(),
          (failure) => {
            setRenderError(boundary, {
              component: untrack(() => props.node.typeName),
              error: failure,
            });
          },
        );
        onCleanup(() => {
          failed = false;
          // Promoted by the node effect's rule: an effect of the retried node may still throw in
          // this flush, and the fallback it brings back must not draw the failing node. A plain
          // microtask: onFlush warns in an owned scope, where a cleanup may run, and adds a flush
          // this plain write does not need.
          const node = untrack(() => props.node);
          queueMicrotask(() => {
            if (!failed) good = node;
          });
          setRenderError(boundary, null);
        });
        createEffect(retryInputs, () => reset(), { defer: true });
        // Drawn afresh, as the content stays hidden while the fallback shows. If it throws too
        // (it reads the state that broke the element), nothing is drawn rather than failing the
        // parent element.
        const last = good;
        return (
          last && (
            <Errored fallback={null}>
              <ElementView node={last} />
            </Errored>
          )
        );
      }}
    >
      <ElementView node={props.node} />
    </Errored>
  );
}
