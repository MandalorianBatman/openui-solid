import { createMemo, For } from "solid-js";
import { ChartFrame } from "./ChartFrame.js";
import {
  chartColor,
  formatPercent,
  formatValue,
  sliceRows,
  type SliceRow,
} from "./utils/chartUtils.js";

export function StackedBarSvg(props: { data: SliceRow[] }) {
  const parts = createMemo(() => {
    const rows = sliceRows(props.data);
    const total = rows.reduce((s, r) => s + r.value, 0);
    return rows.map((r, i) => ({
      ...r,
      color: chartColor(i),
      pct: total ? r.value / total : 0,
    }));
  });

  const legend = createMemo(() =>
    parts().map((p) => ({ label: p.label, color: p.color, value: formatPercent(p.pct) })),
  );

  return (
    <ChartFrame
      class="oui-chart--stacked"
      legend={legend()}
      legendClass="oui-chart__legend--values"
    >
      {(ctx) => (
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
                      label: formatPercent(p().pct),
                      value: formatValue(p().value),
                    },
                  ])
                }
                onPointerLeave={ctx.hide}
              />
            )}
          </For>
        </div>
      )}
    </ChartFrame>
  );
}
