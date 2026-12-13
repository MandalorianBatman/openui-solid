import { createMemo, For, Show } from "solid-js";
import { AxisLabels } from "./AxisLabels.js";
import { ChartFrame } from "./ChartFrame.js";
import {
  categoryOf,
  chartColor,
  chartLabel,
  createStacker,
  formatTick,
  niceTicks,
  rowValue,
  seriesKeys,
  seriesLegend,
  seriesTable,
  seriesTips,
  TICK_CHAR_WIDTH,
  truncate,
  valueExtent,
  type ChartRow,
} from "./utils/chartUtils.js";

/** Category labels on the y axis are cut to this many characters. */
const CATEGORY_LABEL_CHARS = 22;

export function HBarChart(props: {
  data: ChartRow[];
  variant?: string;
  xLabel?: string;
  yLabel?: string;
}) {
  const keys = createMemo(() => seriesKeys(props.data));
  const cats = createMemo(() => props.data.map(categoryOf));
  const stacked = () => props.variant === "stacked";

  const legend = createMemo(() => seriesLegend(keys()));
  const label = createMemo(() =>
    chartLabel(`${stacked() ? "stacked " : ""}horizontal bar chart`, {
      xLabel: props.xLabel,
      yLabel: props.yLabel,
      series: keys(),
    }),
  );
  const table = createMemo(() => seriesTable(props.data, keys(), props.yLabel));
  const tips = createMemo(() => seriesTips(props.data, keys()));

  return (
    <ChartFrame label={label()} table={table()} tips={tips()} legend={legend()}>
      {(ctx) => {
        const hover = ctx.hover;

        const axis = createMemo(() => niceTicks(...valueExtent(props.data, keys(), stacked()), 5));

        const box = createMemo(() => {
          const W = Math.max(ctx.width(), 220);
          const labelChars = Math.min(
            CATEGORY_LABEL_CHARS,
            Math.max(3, ...cats().map((c) => c.length)),
          );
          const left = 16 + labelChars * TICK_CHAR_WIDTH + (props.yLabel ? 18 : 0);
          const right = 16;
          const top = 8;
          const bottom = 26 + (props.xLabel ? 20 : 0);
          const rowH = keys().length > 1 && !stacked() ? 14 * keys().length + 14 : 40;
          const ih = Math.max(cats().length, 1) * rowH;
          return {
            W,
            H: ih + top + bottom,
            left,
            right,
            top,
            bottom,
            iw: W - left - right,
            ih,
            rowH,
          };
        });

        const xOf = (v: number) => {
          const a = axis();
          return box().left + box().iw * ((v - a.min) / (a.max - a.min || 1));
        };
        const yOf = (i: number) => box().top + (i + 0.5) * box().rowH;

        const bars = createMemo(() => {
          const out: { x: number; y: number; w: number; h: number; color: string }[] = [];
          const k = keys().length;
          const group = box().rowH * 0.72;
          const barH = Math.min(stacked() ? group : group / Math.max(k, 1), 28);
          props.data.forEach((row, i) => {
            const stackFrom = createStacker();
            keys().forEach((key, si) => {
              const v = rowValue(row, key);
              if (v === null) return;
              const from = stacked() ? stackFrom(v) : 0;
              const x0 = xOf(from);
              const x1 = xOf(from + v);
              out.push({
                x: Math.min(x0, x1),
                w: Math.max(Math.abs(x1 - x0), v === 0 ? 0 : 1),
                y: stacked() ? yOf(i) - barH / 2 : yOf(i) - (barH * k) / 2 + si * barH + 1,
                h: Math.max(barH - (stacked() ? 0 : 2), 1),
                color: chartColor(si),
              });
            });
          });
          return out;
        });

        return (
          <svg
            class="oui-chart__svg"
            viewBox={`0 0 ${box().W} ${box().H}`}
            width="100%"
            height={box().H}
            {...ctx.a11y}
          >
            <For each={axis().ticks} keyed={false}>
              {(t) => (
                <g>
                  <line
                    class={["oui-chart__grid", { "oui-chart__grid--zero": t() === 0 }]}
                    x1={xOf(t())}
                    x2={xOf(t())}
                    y1={box().top}
                    y2={box().top + box().ih}
                  />
                  <text
                    class="oui-chart__tick"
                    x={xOf(t())}
                    y={box().top + box().ih + 17}
                    text-anchor="middle"
                  >
                    {formatTick(t(), axis().step)}
                  </text>
                </g>
              )}
            </For>

            <Show when={hover() >= 0}>
              <rect
                class="oui-chart__band"
                x={box().left}
                y={box().top + hover() * box().rowH}
                width={box().iw}
                height={box().rowH}
              />
            </Show>

            <For each={bars()} keyed={false}>
              {(b) => (
                <rect
                  class="oui-chart__bar"
                  x={b().x}
                  y={b().y}
                  width={b().w}
                  height={b().h}
                  rx="2"
                  fill={b().color}
                />
              )}
            </For>

            <For each={cats()} keyed={false}>
              {(c, i) => (
                <>
                  <text
                    class="oui-chart__tick"
                    x={box().left - 8}
                    y={yOf(i)}
                    text-anchor="end"
                    dominant-baseline="central"
                  >
                    {truncate(c(), CATEGORY_LABEL_CHARS)}
                  </text>
                  <rect
                    class="oui-chart__hit"
                    x={0}
                    y={box().top + i * box().rowH}
                    width={box().W}
                    height={box().rowH}
                    onPointerMove={(e) => ctx.point(e, i)}
                    onPointerDown={(e) => ctx.point(e, i)}
                    onPointerLeave={ctx.leave}
                  />
                </>
              )}
            </For>

            <AxisLabels box={box()} xLabel={props.xLabel} yLabel={props.yLabel} />
          </svg>
        );
      }}
    </ChartFrame>
  );
}
