// Shared chart shell: measures its width (so SVG text keeps a constant pixel size), renders a
// legend and a hover tooltip, and tracks which item is hovered. Charts draw into the SVG returned
// by `children`.
import type { JSX } from "@solidjs/web";
import { createSignal, For, onSettled, Show, untrack, type Accessor } from "solid-js";

/** A legend entry; `value` is shown after the label (the stacked bar's percentages). */
export type LegendItem = { label: string; color: string; value?: string };
export type TipRow = { color?: string; label: string; value: string };
export type ChartCtx = {
  width: Accessor<number>;
  /** The index passed to the last `show`, or -1 while nothing is hovered. */
  hover: Accessor<number>;
  /** Shows the tooltip at the pointer and records `index` (default -1) as the hovered item. */
  show: (e: MouseEvent, title: string | undefined, rows: TipRow[], index?: number) => void;
  hide: () => void;
};

type Tip = { x: number; y: number; flip: boolean; title?: string; rows: TipRow[] };

export function ChartFrame(props: {
  legend?: LegendItem[];
  /** An extra class for the legend list. */
  legendClass?: string;
  class?: string;
  children: (ctx: ChartCtx) => JSX.Element;
}) {
  let el!: HTMLDivElement;
  const [width, setWidth] = createSignal(600);
  const [tip, setTip] = createSignal<Tip | null>(null);
  const [hover, setHover] = createSignal(-1);

  onSettled(() => {
    const measure = () => setWidth(Math.round(el.clientWidth) || 600);
    measure();
    // Environments without layout (server rendering, jsdom) keep the measured width.
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  });

  const ctx: ChartCtx = {
    width,
    hover,
    show(e, title, rows, index = -1) {
      setHover(index);
      const box = el.getBoundingClientRect();
      const x = e.clientX - box.left;
      setTip({ x, y: e.clientY - box.top, flip: x > box.width / 2, title, rows });
    },
    hide() {
      setHover(-1);
      setTip(null);
    },
  };

  return (
    <div class={["oui-chart", props.class]} ref={el}>
      {untrack(() => props.children(ctx))}
      <Show when={(props.legend?.length ?? 0) > 0}>
        <ul class={["oui-chart__legend", props.legendClass]}>
          <For each={props.legend} keyed={false}>
            {(item) => (
              <li class="oui-chart__legend-item">
                <span class="oui-chart__swatch" style={{ background: item().color }} />
                {item().label}
                <Show when={item().value}>
                  <span class="oui-chart__legend-value">{item().value}</span>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <Show when={tip()}>
        {(t) => (
          <div
            class={["oui-chart__tip", { "oui-chart__tip--flip": t().flip }]}
            style={{ left: `${t().x}px`, top: `${t().y}px` }}
            role="tooltip"
          >
            <Show when={t().title}>
              <div class="oui-chart__tip-title">{t().title}</div>
            </Show>
            <For each={t().rows} keyed={false}>
              {(row) => (
                <div class="oui-chart__tip-row">
                  <Show when={row().color}>
                    <span class="oui-chart__swatch" style={{ background: row().color }} />
                  </Show>
                  <span class="oui-chart__tip-label">{row().label}</span>
                  <span class="oui-chart__tip-value">{row().value}</span>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
}
