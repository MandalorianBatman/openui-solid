// Radar (spider) chart: one polygon per series, one spoke per category. A missing value (null,
// or not streamed yet) leaves a gap at its spoke, as in OpenUI's React RadarChart: each run of
// present axes gets an open line plus a fill wedge from the centre, and a lone axis gets a dot.
import { createMemo, For, Show } from "solid-js";
import { ChartFrame } from "./ChartFrame.js";
import {
  categoryOf,
  chartColor,
  chartLabel,
  circularRuns,
  niceTicks,
  polar,
  rowValue,
  seriesKeys,
  seriesLegend,
  seriesTable,
  seriesTips,
  truncate,
  type ChartRow,
  type Pt,
} from "./utils/chartUtils.js";

const S = 380;
const C = S / 2;
const R = 120;

export function RadarSvg(props: { data: ChartRow[] }) {
  const keys = createMemo(() => seriesKeys(props.data));
  const cats = createMemo(() => props.data.map(categoryOf));

  const axis = createMemo(() => {
    let hi = 0;
    for (const row of props.data)
      for (const k of keys()) {
        const v = rowValue(row, k);
        if (v !== null) hi = Math.max(hi, v);
      }
    return niceTicks(0, hi, 5);
  });
  const angle = (i: number) => (i / Math.max(cats().length, 1)) * Math.PI * 2;
  const radius = (v: number) => (R * v) / (axis().max || 1);
  // The outer end of spoke i.
  const tip = (i: number) => polar(C, C, R, angle(i));
  // Where spoke i's label sits, and which way it reads from there.
  const labelAt = (i: number) => polar(C, C, R + 14, angle(i));
  const labelAnchor = (i: number) => {
    const s = Math.sin(angle(i));
    return Math.abs(s) < 0.2 ? "middle" : s > 0 ? "start" : "end";
  };

  // One decimal is plenty at this size; keep it so the drawn paths stay the same.
  const path = (pts: Pt[]) =>
    pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("");
  const ring = (t: number) => path(cats().map((_, i) => polar(C, C, radius(t), angle(i)))) + "Z";

  const shapes = createMemo(() =>
    keys().map((k, si) => {
      const pts = props.data.map((row, i) => {
        const v = rowValue(row, k);
        return v === null ? null : polar(C, C, radius(v), angle(i));
      });
      const color = chartColor(si);
      const runs = circularRuns(pts.map((p) => p !== null));
      if (!runs) {
        const d = path(pts as Pt[]) + "Z";
        return { color, fill: d, line: d, dots: [] as Pt[], pts };
      }
      const pieces = runs.map((run) => run.map((i) => pts[i]!));
      const open = pieces.filter((r) => r.length > 1);
      return {
        color,
        fill: open.map((r) => path([{ x: C, y: C }, ...r]) + "Z").join(""),
        line: open.map(path).join(""),
        dots: pieces.filter((r) => r.length === 1).map((r) => r[0]!),
        pts,
      };
    }),
  );

  const legend = createMemo(() => seriesLegend(keys()));
  const label = createMemo(() => chartLabel("radar chart", { series: keys() }));
  const table = createMemo(() => seriesTable(props.data, keys()));
  const tips = createMemo(() => seriesTips(props.data, keys()));

  return (
    <ChartFrame
      class="oui-chart--radar"
      label={label()}
      table={table()}
      tips={tips()}
      legend={legend()}
    >
      {(ctx) => (
        <svg class="oui-chart__svg" viewBox={`0 0 ${S} ${S}`} {...ctx.a11y}>
          <For each={axis().ticks.slice(1)} keyed={false}>
            {(t) => <path class="oui-chart__grid" d={ring(t())} fill="none" />}
          </For>
          <For each={cats()} keyed={false}>
            {(c, i) => (
              <g>
                <line class="oui-chart__grid" x1={C} y1={C} x2={tip(i).x} y2={tip(i).y} />
                <text
                  class="oui-chart__tick"
                  x={labelAt(i).x}
                  y={labelAt(i).y}
                  text-anchor={labelAnchor(i)}
                  dominant-baseline="central"
                >
                  {truncate(c(), 16)}
                </text>
              </g>
            )}
          </For>
          <For each={shapes()} keyed={false}>
            {(s) => (
              <>
                <path
                  class="oui-chart__area oui-chart__area--radar"
                  d={s().fill}
                  fill={s().color}
                />
                <path class="oui-chart__line" d={s().line} stroke={s().color} fill="none" />
                <For each={s().dots} keyed={false}>
                  {(p) => (
                    <circle class="oui-chart__dot" cx={p().x} cy={p().y} r="3" stroke={s().color} />
                  )}
                </For>
              </>
            )}
          </For>
          <Show when={ctx.hover() >= 0}>
            <line
              class="oui-chart__guide"
              x1={C}
              y1={C}
              x2={tip(ctx.hover()).x}
              y2={tip(ctx.hover()).y}
            />
            <For each={shapes()} keyed={false}>
              {(s) => (
                <Show when={s().pts[ctx.hover()]}>
                  {(p) => (
                    <circle
                      class="oui-chart__dot oui-chart__dot--active"
                      cx={p().x}
                      cy={p().y}
                      r="5"
                      stroke={s().color}
                    />
                  )}
                </Show>
              )}
            </For>
          </Show>
          <For each={cats()} keyed={false}>
            {(c, i) => (
              <circle
                class="oui-chart__hit"
                cx={tip(i).x}
                cy={tip(i).y}
                r="22"
                onPointerMove={(e) => ctx.point(e, i)}
                onPointerDown={(e) => ctx.point(e, i)}
                onPointerLeave={ctx.leave}
              />
            )}
          </For>
        </svg>
      )}
    </ChartFrame>
  );
}
