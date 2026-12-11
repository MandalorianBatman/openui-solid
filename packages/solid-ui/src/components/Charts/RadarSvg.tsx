// Radar (spider) chart: one polygon per series, one spoke per category. A missing value (null,
// or not streamed yet) leaves a gap at its spoke, as in OpenUI's React RadarChart: each run of
// present axes gets an open line plus a fill wedge from the centre, and a lone axis gets a dot.
import { createMemo, For } from "solid-js";
import { ChartFrame } from "./ChartFrame";
import {
  chartColor,
  circularRuns,
  formatValue,
  niceTicks,
  polar,
  seriesKeys,
  truncate,
  type Pt,
} from "./utils/chartUtils";
import { toChartNumber } from "./utils/chartValue";
import type { ChartRow } from "./XYChart";

const S = 380;
const C = S / 2;
const R = 120;

export function RadarSvg(props: { data: ChartRow[] }) {
  const keys = createMemo(() => seriesKeys(props.data));
  const cats = createMemo(() => props.data.map((r) => String(r["category"] ?? "")));
  const value = (row: ChartRow, key: string) => toChartNumber(row[key]);

  const axis = createMemo(() => {
    let hi = 0;
    for (const row of props.data)
      for (const k of keys()) {
        const v = value(row, k);
        if (v !== null) hi = Math.max(hi, v);
      }
    return niceTicks(0, hi, 5);
  });
  const angle = (i: number) => (i / Math.max(cats().length, 1)) * Math.PI * 2;
  const radius = (v: number) => (R * v) / (axis().max || 1);
  const ring = (t: number) =>
    cats()
      .map((_, i) => polar(C, C, radius(t), angle(i)))
      .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join("") + "Z";

  const path = (pts: Pt[]) =>
    pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("");

  const shapes = createMemo(() =>
    keys().map((k, si) => {
      const pts = props.data.map((row, i) => {
        const v = value(row, k);
        return v === null ? null : polar(C, C, radius(v), angle(i));
      });
      const color = chartColor(si);
      const runs = circularRuns(pts.map((p) => p !== null));
      if (!runs) {
        const d = path(pts as Pt[]) + "Z";
        return { color, fill: d, line: d, dots: [] as Pt[] };
      }
      const pieces = runs.map((run) => run.map((i) => pts[i]!));
      const open = pieces.filter((r) => r.length > 1);
      return {
        color,
        fill: open.map((r) => path([{ x: C, y: C }, ...r]) + "Z").join(""),
        line: open.map(path).join(""),
        dots: pieces.filter((r) => r.length === 1).map((r) => r[0]!),
      };
    }),
  );

  const legend = createMemo(() =>
    keys().length > 1 ? keys().map((k, i) => ({ label: k, color: chartColor(i) })) : [],
  );

  return (
    <ChartFrame class="oui-chart--radar" legend={legend()}>
      {(ctx) => (
        <svg class="oui-chart__svg" viewBox={`0 0 ${S} ${S}`} role="img" aria-label="radar chart">
          <For each={axis().ticks.slice(1)} keyed={false}>
            {(t) => <path class="oui-chart__grid" d={ring(t())} fill="none" />}
          </For>
          <For each={cats()} keyed={false}>
            {(c, i) => (
              <g>
                <line
                  class="oui-chart__grid"
                  x1={C}
                  y1={C}
                  x2={polar(C, C, R, angle(i)).x}
                  y2={polar(C, C, R, angle(i)).y}
                />
                <text
                  class="oui-chart__tick"
                  x={polar(C, C, R + 14, angle(i)).x}
                  y={polar(C, C, R + 14, angle(i)).y}
                  text-anchor={
                    Math.abs(Math.sin(angle(i))) < 0.2
                      ? "middle"
                      : Math.sin(angle(i)) > 0
                        ? "start"
                        : "end"
                  }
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
          <For each={cats()} keyed={false}>
            {(c, i) => (
              <circle
                class="oui-chart__hit"
                cx={polar(C, C, R, angle(i)).x}
                cy={polar(C, C, R, angle(i)).y}
                r="22"
                onPointerMove={(e) =>
                  ctx.show(
                    e,
                    c(),
                    keys().flatMap((k, si) => {
                      const v = value(props.data[i]!, k);
                      return v === null
                        ? []
                        : [{ color: chartColor(si), label: k, value: formatValue(v) }];
                    }),
                  )
                }
                onPointerLeave={ctx.hide}
              />
            )}
          </For>
        </svg>
      )}
    </ChartFrame>
  );
}
