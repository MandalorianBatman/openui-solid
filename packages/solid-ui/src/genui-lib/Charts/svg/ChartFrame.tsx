// Shared chart shell: measures its width (so SVG text keeps a constant pixel size), renders a
// legend and a hover tooltip. Charts draw into the SVG returned by `children`.
import { createSignal, For, onSettled, Show, untrack, type Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";

export type LegendItem = { label: string; color: string };
export type TipRow = { color?: string; label: string; value: string };
export type ChartCtx = {
  width: Accessor<number>;
  show: (e: MouseEvent, title: string | undefined, rows: TipRow[]) => void;
  hide: () => void;
};

type Tip = { x: number; y: number; flip: boolean; title?: string; rows: TipRow[] };

export function ChartFrame(props: {
  legend?: LegendItem[];
  class?: string;
  children: (ctx: ChartCtx) => JSX.Element;
}) {
  let el!: HTMLDivElement;
  const [width, setWidth] = createSignal(600);
  const [tip, setTip] = createSignal<Tip | null>(null);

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
    show(e, title, rows) {
      const box = el.getBoundingClientRect();
      const x = e.clientX - box.left;
      setTip({ x, y: e.clientY - box.top, flip: x > box.width / 2, title, rows });
    },
    hide: () => setTip(null),
  };

  return (
    <div class={["oui-chart", props.class]} ref={el}>
      {untrack(() => props.children(ctx))}
      <Show when={(props.legend?.length ?? 0) > 0}>
        <ul class="oui-chart__legend">
          <For each={props.legend} keyed={false}>
            {(item) => (
              <li class="oui-chart__legend-item">
                <span class="oui-chart__swatch" style={{ background: item().color }} />
                {item().label}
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
