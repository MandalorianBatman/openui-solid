import { createMemo, For } from "solid-js";
import { ChartFrame } from "./ChartFrame.js";
import {
  chartColor,
  chartLabel,
  formatPercent,
  formatValue,
  sliceRows,
  sliceTable,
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

  const label = createMemo(() =>
    chartLabel("stacked bar", { slices: parts().map((p) => p.label) }),
  );
  const table = createMemo(() => sliceTable(parts()));
  const tips = createMemo(() =>
    parts().map((p) => ({
      title: p.label,
      rows: [{ color: p.color, label: formatPercent(p.pct), value: formatValue(p.value) }],
    })),
  );

  return (
    <ChartFrame
      class="oui-chart--stacked"
      label={label()}
      table={table()}
      tips={tips()}
      legend={legend()}
      legendClass="oui-chart__legend--values"
    >
      {(ctx) => (
        <div class="oui-stackbar" {...ctx.a11y}>
          <For each={parts()} keyed={false}>
            {(p, i) => (
              <div
                class="oui-stackbar__seg"
                style={{
                  "flex-grow": p().value,
                  background: p().color,
                  opacity: ctx.hover() >= 0 && ctx.hover() !== i ? 0.55 : 1,
                }}
                onPointerMove={(e) => ctx.point(e, i)}
                onPointerDown={(e) => ctx.point(e, i)}
                onPointerLeave={ctx.leave}
              />
            )}
          </For>
        </div>
      )}
    </ChartFrame>
  );
}
