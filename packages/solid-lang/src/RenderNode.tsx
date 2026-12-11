import { isElementNode, type ElementNode } from "@openuidev/lang-core";
import { rendersSame, type RendererRuntime } from "@openuidev/lang-core/runtime";
import {
  createContext,
  createEffect,
  createMemo,
  Errored,
  For,
  Match,
  onSettled,
  Show,
  Switch,
  untrack,
  useContext,
  type Element,
} from "solid-js";
import { useOpenUI } from "./context.js";

/** @internal The Renderer's channel for element render failures (the runtime reports them). */
export const RenderErrorContext = createContext<RendererRuntime["setRenderError"]>();

const isElement = (value: unknown): value is ElementNode =>
  typeof value === "object" && value !== null && isElementNode(value);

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
      <Match when={isElement(props.value) && props.value}>
        {(node) => <ElementRenderer node={node()} />}
      </Match>
      <Match when={isText(props.value)}>{String(props.value)}</Match>
    </Switch>
  );
}

/**
 * The `renderNode` function handed to every component: `p.renderNode(p.props.children)`.
 * `<RenderNode value={...} />` is the same, and in JSX it is the better choice, because Solid
 * passes the value lazily and the slot then follows streaming updates without remounting.
 */
export function renderNode(value: unknown): Element {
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
  const ctx = useOpenUI();
  const node = createMemo(() => props.node, { equals: rendersSame });
  const component = createMemo(() => ctx.library.components[node().typeName]?.component);

  return (
    <Show when={component()} keyed>
      {(Component) => (
        <ElementBoundary node={node()}>
          <Component
            props={node().props}
            renderNode={ctx.renderNode}
            statementId={node().statementId}
          />
        </ElementBoundary>
      )}
    </Show>
  );
}

/**
 * One element's error boundary. A component that throws is reported through the runtime (which
 * ignores failures while streaming, when partial props are expected) and drawn as nothing. It is
 * tried again when a different element arrives, when streaming starts or ends, or when the
 * store or query results change.
 */
function ElementBoundary(props: { node: ElementNode; children: Element }): Element {
  const ctx = useOpenUI();
  const setRenderError = useContext(RenderErrorContext);
  const owner = {};
  onSettled(() => () => setRenderError(owner, null));

  return (
    <Errored
      fallback={(error, reset) => {
        // Reported while the fallback shows; cleared when it goes (the element rendered again)
        // or the element is removed.
        createEffect(
          () => error(),
          (failure) => {
            setRenderError(owner, {
              component: untrack(() => props.node.typeName),
              error: failure,
            });
            return () => setRenderError(owner, null);
          },
        );
        createEffect(
          () => [props.node, ctx.isStreaming(), ctx.epoch()],
          () => reset(),
          { defer: true },
        );
        return null;
      }}
    >
      {props.children}
      <Rendered onRendered={() => setRenderError(owner, null)} />
    </Errored>
  );
}

/** Calls back once the content before it rendered: the element's error, if any, is cleared. */
function Rendered(props: { onRendered: () => void }) {
  onSettled(() => props.onRendered());
  return null;
}
