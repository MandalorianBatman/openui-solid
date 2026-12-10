import type { JSX } from "@solidjs/web";
import { For, type Accessor } from "solid-js";

/** A URL from the model, or undefined when its scheme could run script. */
export function safeUrl(url: string | null | undefined): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed || /^(?:javascript|data|vbscript|file)\s*:/i.test(trimmed)) return undefined;
  return trimmed;
}

/** A CSS `url("...")` value for a model-provided image URL, or undefined when it is unsafe. */
export function toCssUrl(url: string | null | undefined): string | undefined {
  const safe = safeUrl(url);
  if (!safe) return undefined;
  return `url("${safe.replace(/[\\"\n\r]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}")`;
}

/** Enter/Space activates a card that is a `role="button"` div (not a button inside the card). */
export function cardKeyDown(onActivate: () => void) {
  return (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onActivate();
  };
}

/** True when a click landed on a control inside the card (a Button, link, input). */
export function isInnerControl(event: Event): boolean {
  const target = event.target as Element | null;
  return !!target?.closest?.("button, a, input, select, textarea") && target !== event.currentTarget;
}

export interface CardBlockLayoutProps<T> {
  /** Which block this is; becomes `oui-card-block--<cardType>`. */
  cardType: string;
  items: readonly T[] | undefined;
  layout?: "grid" | "carousel";
  responsive?: boolean;
  /** Columns of the grid on a wide container. */
  maxPerRow: 2 | 3;
  gap?: number | string;
  children: (item: Accessor<T>, index: number) => JSX.Element;
}

/**
 * The grid (or horizontal carousel) every card block lays its items out in. Items are one flat
 * list, so a streamed chunk that appends an item mounts only that card.
 */
export function CardBlockLayout<T>(props: CardBlockLayoutProps<T>): JSX.Element {
  return (
    <div
      class={[
        "oui-card-block",
        `oui-card-block--${props.cardType}`,
        `oui-card-block--${props.layout ?? "grid"}`,
        `oui-card-block--per-row-${props.maxPerRow}`,
        { "oui-card-block--responsive": props.responsive !== false },
      ]}
      style={{
        "--oui-card-gap":
          props.gap == null ? undefined : typeof props.gap === "number" ? `${props.gap}px` : props.gap,
      }}
    >
      <div class="oui-card-block__track">
        <For each={props.items ?? []} keyed={false}>
          {(item, index) => <div class="oui-card-block__cell">{props.children(item, index)}</div>}
        </For>
      </div>
    </div>
  );
}
