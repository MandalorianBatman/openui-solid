// Vertical cartesian chart: bars (grouped / stacked), lines and areas over a category axis.
// Areas always stack, as OpenUI's React AreaChart does (stacked by default, one running total per
// row): a missing value adds nothing and leaves a gap in its own band. Everything is derived in
// memos from `props.data`, so streamed rows update the chart in place.
import { createMemo, For, Show } from "solid-js";
import { AxisLabels } from "./AxisLabels.js";
import { ChartFrame } from "./ChartFrame.js";
import {
  bandPath,
  categoryOf,
  chartColor,
  chartLabel,
  createStacker,
  formatTick,
  linePath,
  niceTicks,
  rowValue,
  seriesKeys,
  seriesLegend,
  seriesTable,
  seriesTips,
  thinStep,
  TICK_CHAR_WIDTH,
  truncate,
  valueExtent,
  type ChartRow,
  type CurveType,
  type Pt,
} from "./utils/chartUtils.js";

/** Category labels on the x axis are cut to this many characters. */
const X_LABEL_CHARS = 14;

export type XYChartProps = {
  kind: "bar" | "line" | "area";
  data: ChartRow[];
  variant?: string;
  xLabel?: string;
  yLabel?: string;
  height?: number;
};

export function XYChart(props: XYChartProps) {
  const keys = createMemo(() => seriesKeys(props.data));
  const cats = createMemo(() => props.data.map(categoryOf));
  const stacked = () => props.kind === "bar" && props.variant === "stacked";
  const curve = (): CurveType =>
    props.variant === "linear" || props.variant === "step" ? props.variant : "natural";

  // Stacked areas: per series and row, the running total below the series and including it,
  // or null where the series has no value there.
  const areaStack = createMemo(() => {
    if (props.kind !== "area") return null;
    const ks = keys();
    const out = ks.map(() => [] as ({ lo: number; hi: number } | null)[]);
    for (const row of props.data) {
      let total = 0;
      ks.forEach((k, si) => {
        const v = rowValue(row, k);
        if (v === null) {
          out[si]!.push(null);
        } else {
          out[si]!.push({ lo: total, hi: total + v });
          total += v;
        }
      });
    }
    return out;
  });

  const legend = createMemo(() => seriesLegend(keys()));
  const label = createMemo(() =>
    chartLabel(`${stacked() ? "stacked " : ""}${props.kind} chart`, {
      xLabel: props.xLabel,
      yLabel: props.yLabel,
      series: keys(),
    }),
  );
  const table = createMemo(() => seriesTable(props.data, keys(), props.xLabel));
  const tips = createMemo(() => seriesTips(props.data, keys()));

  return (
    <ChartFrame label={label()} table={table()} tips={tips()} legend={legend()}>
      {(ctx) => {
        const hover = ctx.hover;
        const n = () => cats().length;

        const axis = createMemo(() => {
          let lo = 0;
          let hi = 0;
          const st = areaStack();
          if (st) {
            for (const series of st)
              for (const s of series) {
                if (!s) continue;
                hi = Math.max(hi, s.hi);
                lo = Math.min(lo, s.hi);
              }
            return niceTicks(lo, hi, 5);
          }
          return niceTicks(...valueExtent(props.data, keys(), stacked()), 5);
        });

        const box = createMemo(() => {
          const W = Math.max(ctx.width(), 220);
          const H = props.height && props.height > 80 ? props.height : 300;
          const a = axis();
          const labelChars = Math.max(...a.ticks.map((t) => formatTick(t, a.step).length));
          const left = 14 + labelChars * TICK_CHAR_WIDTH + (props.yLabel ? 18 : 0);
          const right = 14;
          const top = 12;
          const bottom = 26 + (props.xLabel ? 20 : 0);
          return { W, H, left, right, top, bottom, iw: W - left - right, ih: H - top - bottom };
        });

        const yOf = (v: number) => {
          const a = axis();
          const b = box();
          return b.top + b.ih * (1 - (v - a.min) / (a.max - a.min || 1));
        };

        // x position of category i (bands for bars/lines, edge to edge for areas)
        const spread = () => props.kind === "area" && n() > 1;
        const step = () => (spread() ? box().iw / (n() - 1) : box().iw / Math.max(n(), 1));
        const xOf = (i: number) => box().left + (spread() ? i * step() : (i + 0.5) * step());
        // Hover zone of category i, kept inside the plot (an area's edge zones would overhang it).
        const hitX0 = (i: number) => Math.max(xOf(i) - step() / 2, box().left);
        const hitX1 = (i: number) => Math.min(xOf(i) + step() / 2, box().left + box().iw);

        const bars = createMemo(() => {
          if (props.kind !== "bar") return [];
          const out: { x: number; y: number; w: number; h: number; color: string }[] = [];
          const k = keys().length;
          const band = step();
          const group = band * 0.72;
          const barW = Math.min(stacked() ? group : group / Math.max(k, 1), 56);
          props.data.forEach((row, i) => {
            const stackFrom = createStacker();
            keys().forEach((key, si) => {
              const v = rowValue(row, key);
              if (v === null) return;
              const from = stacked() ? stackFrom(v) : 0;
              const y0 = yOf(from);
              const y1 = yOf(from + v);
              const x = stacked() ? xOf(i) - barW / 2 : xOf(i) - (barW * k) / 2 + si * barW;
              out.push({
                x: x + (stacked() ? 0 : 1),
                y: Math.min(y0, y1),
                w: Math.max(barW - (stacked() ? 0 : 2), 1),
                h: Math.max(Math.abs(y1 - y0), v === 0 ? 0 : 1),
                color: chartColor(si),
              });
            });
          });
          return out;
        });

        const lines = createMemo(() => {
          if (props.kind === "bar") return [];
          const st = areaStack();
          return keys().map((key, si) => {
            if (st) {
              // The band runs from the total below this series up to the total including it;
              // the line and dots sit on its upper edge.
              const pts: (Pt | null)[] = st[si]!.map((s, i) =>
                s ? { x: xOf(i), y: yOf(s.hi) } : null,
              );
              const floor = st[si]!.map((s, i) => (s ? { x: xOf(i), y: yOf(s.lo) } : null));
              return {
                color: chartColor(si),
                line: linePath(pts, curve()),
                area: bandPath(pts, floor, curve()),
                pts,
              };
            }
            const pts: (Pt | null)[] = props.data.map((row, i) => {
              const v = rowValue(row, key);
              return v === null ? null : { x: xOf(i), y: yOf(v) };
            });
            return { color: chartColor(si), line: linePath(pts, curve()), area: "", pts };
          });
        });

        const dots = createMemo(() => {
          const out: { x: number; y: number; color: string; i: number; lone: boolean }[] = [];
          lines().forEach((s) => {
            s.pts.forEach((p, i) => {
              if (!p) return;
              const lone = !s.pts[i - 1] && !s.pts[i + 1];
              out.push({ x: p.x, y: p.y, color: s.color, i, lone });
            });
          });
          return out;
        });

        const xLabels = createMemo(() => {
          const maxLen = Math.max(1, ...cats().map((c) => Math.min(c.length, X_LABEL_CHARS)));
          const k = thinStep(n(), box().iw, maxLen * TICK_CHAR_WIDTH + 10);
          return cats().map((c, i) => ({
            text: truncate(c, X_LABEL_CHARS),
            x: xOf(i),
            show: i % k === 0,
            i,
          }));
        });

        const anchor = (i: number) =>
          !spread() ? "middle" : i === 0 ? "start" : i === n() - 1 ? "end" : "middle";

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
                    x1={box().left}
                    x2={box().W - box().right}
                    y1={yOf(t())}
                    y2={yOf(t())}
                  />
                  <text
                    class="oui-chart__tick"
                    x={box().left - 8}
                    y={yOf(t())}
                    text-anchor="end"
                    dominant-baseline="central"
                  >
                    {formatTick(t(), axis().step)}
                  </text>
                </g>
              )}
            </For>

            <Show when={hover() >= 0 && props.kind !== "bar"}>
              <line
                class="oui-chart__guide"
                x1={xOf(hover())}
                x2={xOf(hover())}
                y1={box().top}
                y2={box().top + box().ih}
              />
            </Show>
            <Show when={hover() >= 0 && props.kind === "bar"}>
              <rect
                class="oui-chart__band"
                x={xOf(hover()) - step() / 2}
                y={box().top}
                width={step()}
                height={box().ih}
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

            <For each={lines()} keyed={false}>
              {(s) => (
                <g>
                  <Show when={s().area}>
                    <path class="oui-chart__area" d={s().area} fill={s().color} />
                  </Show>
                  <path class="oui-chart__line" d={s().line} stroke={s().color} fill="none" />
                </g>
              )}
            </For>

            <For each={dots()} keyed={false}>
              {(d) => (
                <circle
                  class="oui-chart__dot"
                  cx={d().x}
                  cy={d().y}
                  r={
                    hover() === d().i
                      ? 4.5
                      : d().lone || (props.kind === "line" && n() <= 24)
                        ? 3
                        : 0
                  }
                  stroke={d().color}
                />
              )}
            </For>

            <For each={xLabels()} keyed={false}>
              {(l) => (
                <Show when={l().show}>
                  <text
                    class="oui-chart__tick"
                    x={l().x}
                    y={box().top + box().ih + 17}
                    text-anchor={anchor(l().i)}
                  >
                    {l().text}
                  </text>
                </Show>
              )}
            </For>

            <AxisLabels box={box()} xLabel={props.xLabel} yLabel={props.yLabel} />

            <For each={cats()} keyed={false}>
              {(_, i) => (
                <rect
                  class="oui-chart__hit"
                  x={hitX0(i)}
                  y={box().top}
                  width={hitX1(i) - hitX0(i)}
                  height={box().ih}
                  onPointerMove={(e) => ctx.point(e, i)}
                  onPointerDown={(e) => ctx.point(e, i)}
                  onPointerLeave={ctx.leave}
                />
              )}
            </For>
          </svg>
        );
      }}
    </ChartFrame>
  );
}
