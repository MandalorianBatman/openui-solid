import { createMemo, For } from "solid-js";
import { ChartFrame } from "./ChartFrame";
import type { SliceRow } from "./PieSvg";
import { chartColor, formatValue } from "./utils/chartUtils";
import { toChartNumber } from "./utils/chartValue";

export function StackedBarSvg(props: { data: SliceRow[] }) {
  const parts = createMemo(() => {
    const rows = props.data.map((r) => ({
      label: String(r["category"] ?? ""),
      value: Math.max(toChartNumber(r["value"]) ?? 0, 0),
    }));
    const total = rows.reduce((s, r) => s + r.value, 0);
    return rows.map((r, i) => ({
      ...r,
      color: chartColor(i),
      pct: total ? (r.value / total) * 100 : 0,
    }));
  });

  return (
    <ChartFrame class="oui-chart--stacked">
      {(ctx) => (
        <>
          <div class="oui-stackbar" role="img" aria-label="stacked bar">
            <For each={parts()} keyed={false}>
              {(p) => (
                <div
                  class="oui-stackbar__seg"
                  style={{ "flex-grow": p().value, background: p().color }}
                  onPointerMove={(e) =>
                    ctx.show(e, p().label, [
                      {
                        color: p().color,
                        label: `${Math.round(p().pct * 10) / 10}%`,
                        value: formatValue(p().value),
                      },
                    ])
                  }
                  onPointerLeave={ctx.hide}
                />
              )}
            </For>
          </div>
          <ul class="oui-chart__legend oui-chart__legend--values">
            <For each={parts()} keyed={false}>
              {(p) => (
                <li class="oui-chart__legend-item">
                  <span class="oui-chart__swatch" style={{ background: p().color }} />
                  {p().label}
                  <span class="oui-chart__legend-value">{Math.round(p().pct * 10) / 10}%</span>
                </li>
              )}
            </For>
          </ul>
        </>
      )}
    </ChartFrame>
  );
}
