import { dynamic, isServer } from "@solidjs/web";
import type { IconNode } from "lucide";
import { useIsStreaming } from "openui-solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import { categoryFallbacks } from "./categoryFallbacks.js";

type IconIndex = Map<string, IconNode>;

// "circle-check", "CircleCheck" and "circle_check" all normalise to "circlecheck".
const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

const [index, setIndex] = createSignal<IconIndex>();
const [failed, setFailed] = createSignal(false);
let loading: Promise<void> | undefined;

/**
 * Loads the Lucide icon set on first use. The model may name any of its ~2,500 icons, so the
 * whole set must be reachable, but it lives in its own chunk instead of every app's main bundle.
 * One shared promise serves every icon. A failed import (offline, a missing chunk) is reported once
 * and not retried: the browser keeps a failed module's error for the page's life, so a retry would
 * only fail again. Icons then draw nothing.
 */
export function loadIcons(): Promise<void> {
  loading ??= import("lucide")
    .then(({ icons }) => {
      setIndex(new Map(Object.entries(icons).map(([key, node]) => [normalize(key), node])));
    })
    .catch((error: unknown) => {
      setFailed(true);
      console.warn("openui-solid-ui: the icon set failed to load, icons are not drawn.", error);
    });
  return loading;
}

function lookup(icons: IconIndex, name: string | undefined): IconNode | undefined {
  return name ? icons.get(normalize(name)) : undefined;
}

export type IconWrapperProps = {
  name?: string;
  category?: string;
  size?: number;
  class?: string;
};

/** One shape of a Lucide icon (`path`, `circle`, ...), drawn from its node data. */
function Shape(props: { node: IconNode[number] }) {
  const Tag = dynamic(() => props.node[0]);
  return <Tag {...props.node[1]} />;
}

/**
 * A lucide icon as an inline `<svg>`. It is drawn at its final size at once and filled in when the
 * icon set arrives, so nothing shifts. Unknown names draw nothing, except while the answer streams:
 * a name that is still arriving keeps the icon drawn so far until it resolves.
 */
export function IconWrapper(props: IconWrapperProps) {
  if (!isServer) void loadIcons();
  const isStreaming = useIsStreaming();

  const shapes = createMemo<IconNode | undefined>((drawn) => {
    const icons = index();
    if (!icons) return undefined;
    const fallback = categoryFallbacks[props.category?.trim().toLowerCase() ?? ""];
    return (
      lookup(icons, props.name) ?? lookup(icons, fallback) ?? (isStreaming() ? drawn : undefined)
    );
  });
  // Until the set has loaded, hold the space for an icon that was asked for.
  const visible = () => {
    if (failed()) return false;
    return index() ? shapes() !== undefined : Boolean(props.name || props.category);
  };

  return (
    <Show when={visible()}>
      <svg
        class={["oui-icon", props.class]}
        xmlns="http://www.w3.org/2000/svg"
        width={props.size ?? 14}
        height={props.size ?? 14}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <For each={shapes()}>{(node) => <Shape node={node} />}</For>
      </svg>
    </Show>
  );
}
