import { createMemo, createSignal, For, Show } from "solid-js";
import { ChartFrame } from "./ChartFrame";
import {
  chartColor,
  formatTick,
  formatValue,
  niceTicks,
  seriesKeys,
  truncate,
} from "./utils/chartUtils";
import { toChartNumber } from "./utils/chartValue";
import type { ChartRow } from "./XYChart";

export function HBarChart(props: {
  data: ChartRow[];
  variant?: string;
  xLabel?: string;
  yLabel?: string;
}) {
  const keys = createMemo(() => seriesKeys(props.data));
  const cats = createMemo(() => props.data.map((r) => String(r["category"] ?? "")));
  const stacked = () => props.variant === "stacked";
  const value = (row: ChartRow, key: string) => toChartNumber(row[key]);

  const legend = createMemo(() =>
    keys().length > 1 ? keys().map((k, i) => ({ label: k, color: chartColor(i) })) : [],
  );

  return (
    <ChartFrame legend={legend()}>
      {(ctx) => {
        const [hover, setHover] = createSignal(-1);

        const axis = createMemo(() => {
          let lo = 0;
          let hi = 0;
          for (const row of props.data) {
            let pos = 0;
            let neg = 0;
            for (const k of keys()) {
              const v = value(row, k);
              if (v === null) continue;
              if (stacked()) {
                if (v >= 0) pos += v;
                else neg += v;
              } else {
                hi = Math.max(hi, v);
                lo = Math.min(lo, v);
              }
            }
            if (stacked()) {
              hi = Math.max(hi, pos);
              lo = Math.min(lo, neg);
            }
          }
          return niceTicks(lo, hi, 5);
        });

        const box = createMemo(() => {
          const W = Math.max(ctx.width(), 220);
          const labelChars = Math.min(22, Math.max(3, ...cats().map((c) => c.length)));
          const left = 16 + labelChars * 6.4 + (props.yLabel ? 18 : 0);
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
            let pos = 0;
            let neg = 0;
            keys().forEach((key, si) => {
              const v = value(row, key);
              if (v === null) return;
              let from = 0;
              if (stacked()) {
                from = v >= 0 ? pos : neg;
                if (v >= 0) pos += v;
                else neg += v;
              }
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

        const tooltip = (e: MouseEvent, i: number) => {
          setHover(i);
          ctx.show(
            e,
            cats()[i],
            keys().flatMap((k, si) => {
              const v = value(props.data[i]!, k);
              return v === null ? [] : [{ color: chartColor(si), label: k, value: formatValue(v) }];
            }),
          );
        };
        const leave = () => {
          setHover(-1);
          ctx.hide();
        };

        return (
          <svg
            class="oui-chart__svg"
            viewBox={`0 0 ${box().W} ${box().H}`}
            width="100%"
            height={box().H}
            role="img"
            aria-label="horizontal bar chart"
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
                    {truncate(c(), 22)}
                  </text>
                  <rect
                    class="oui-chart__hit"
                    x={0}
                    y={box().top + i * box().rowH}
                    width={box().W}
                    height={box().rowH}
                    onPointerMove={(e) => tooltip(e, i)}
                    onPointerLeave={leave}
                  />
                </>
              )}
            </For>

            <Show when={props.xLabel}>
              <text
                class="oui-chart__axis-label"
                x={box().left + box().iw / 2}
                y={box().H - 6}
                text-anchor="middle"
              >
                {props.xLabel}
              </text>
            </Show>
            <Show when={props.yLabel}>
              <text
                class="oui-chart__axis-label"
                transform={`translate(12 ${box().top + box().ih / 2}) rotate(-90)`}
                text-anchor="middle"
              >
                {props.yLabel}
              </text>
            </Show>
          </svg>
        );
      }}
    </ChartFrame>
  );
}
