import { icons } from "lucide";
import { createMemo, Show } from "solid-js";

type IconNode = [string, Record<string, string | number>][];

/** Semantic icon category to a representative lucide icon, used when `name` doesn't resolve. */
const categoryFallbacks: Record<string, string> = {
  accessibility: "accessibility", account: "user", animals: "cat", arrows: "arrow-right",
  brands: "box", buildings: "building", charts: "chart-line", communication: "message-square",
  connectivity: "wifi", cursors: "mouse-pointer", design: "palette", development: "code",
  devices: "smartphone", emoji: "smile", files: "file", finance: "dollar-sign",
  "food-beverage": "cooking-pot", gaming: "gamepad", home: "house", layout: "layout",
  mail: "mail", math: "calculator", medical: "heart-pulse", multimedia: "music",
  nature: "tree-pine", navigation: "map-pin", notifications: "bell", people: "users",
  photography: "camera", science: "microscope", seasons: "sun", security: "shield",
  shapes: "circle", shopping: "shopping-cart", social: "share-2", sports: "trophy",
  sustainability: "leaf", text: "type", time: "clock", tools: "wrench",
  transportation: "car", travel: "plane", weather: "cloud",
};

// "circle-check", "CircleCheck" and "circle_check" all normalise to "circlecheck".
const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

let index: Map<string, IconNode> | undefined;
function lookup(name: string | undefined): IconNode | undefined {
  if (!name) return undefined;
  if (!index) {
    index = new Map();
    for (const [key, node] of Object.entries(icons)) index.set(normalize(key), node as IconNode);
  }
  return index.get(normalize(name));
}

const escapeAttr = (v: string | number) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/** The inner SVG markup of the lucide icon for `name`, else the category's icon, else nothing. */
export function resolveIconSvg(name: string | undefined, category?: string): string | undefined {
  const node = lookup(name) ?? lookup(categoryFallbacks[category?.trim().toLowerCase() ?? ""]);
  if (!node) return undefined;
  return node
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .map(([k, v]) => ` ${k}="${escapeAttr(v)}"`)
        .join("");
      return `<${tag}${a}/>`;
    })
    .join("");
}

export type IconWrapperProps = {
  name?: string;
  category?: string;
  size?: number;
  class?: string;
};

/** A lucide icon as an inline `<svg>`; unknown names render nothing. */
export function IconWrapper(props: IconWrapperProps) {
  const svg = createMemo(() => resolveIconSvg(props.name, props.category));
  return (
    <Show when={svg()}>
      {(inner) => (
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
          innerHTML={inner()}
        />
      )}
    </Show>
  );
}
