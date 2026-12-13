import { createMemo, For, Show } from "solid-js";
import { ChartFrame } from "./ChartFrame.js";
import {
  arcPath,
  chartColor,
  chartLabel,
  formatPercent,
  formatValue,
  sliceRows,
  sliceTable,
  type SliceRow,
} from "./utils/chartUtils.js";

const S = 300;
const C = S / 2;
const R = 140;

export function PieSvg(props: {
  data: SliceRow[];
  variant?: "pie" | "donut";
  appearance?: "circular" | "semiCircular";
}) {
  const semi = () => props.appearance === "semiCircular";
  const inner = () => (props.variant === "donut" ? R * 0.62 : 0);

  const slices = createMemo(() => {
    const rows = sliceRows(props.data);
    const total = rows.reduce((s, r) => s + r.value, 0);
    const span = semi() ? Math.PI : Math.PI * 2;
    const start = semi() ? -Math.PI / 2 : 0;
    let acc = 0;
    return {
      total,
      items: rows.map((r, i) => {
        const a0 = start + (total ? (acc / total) * span : 0);
        acc += r.value;
        const a1 = start + (total ? (acc / total) * span : 0);
        return {
          ...r,
          color: chartColor(i),
          d: arcPath(C, C, inner(), R, a0, a1),
          pct: total ? r.value / total : 0,
        };
      }),
    };
  });

  const legend = createMemo(() => slices().items.map((s) => ({ label: s.label, color: s.color })));
  const label = createMemo(() =>
    chartLabel(`${props.variant === "donut" ? "donut" : "pie"} chart`, {
      slices: slices().items.map((s) => s.label),
    }),
  );
  const table = createMemo(() => sliceTable(slices().items));
  const tips = createMemo(() =>
    slices().items.map((s) => ({
      title: s.label,
      rows: [{ color: s.color, label: formatPercent(s.pct), value: formatValue(s.value) }],
    })),
  );

  return (
    <ChartFrame
      class="oui-chart--pie"
      label={label()}
      table={table()}
      tips={tips()}
      legend={legend()}
    >
      {(ctx) => (
        <svg class="oui-chart__svg" viewBox={`0 0 ${S} ${semi() ? C + 8 : S}`} {...ctx.a11y}>
          <For each={slices().items} keyed={false}>
            {(s, i) => (
              <path
                class="oui-chart__slice"
                d={s().d}
                fill={s().color}
                style={{ opacity: ctx.hover() >= 0 && ctx.hover() !== i ? 0.55 : 1 }}
                onPointerMove={(e) => ctx.point(e, i)}
                onPointerDown={(e) => ctx.point(e, i)}
                onPointerLeave={ctx.leave}
              />
            )}
          </For>
          <Show when={props.variant === "donut"}>
            <text
              class="oui-chart__center"
              x={C}
              y={semi() ? C - 10 : C}
              text-anchor="middle"
              dominant-baseline={semi() ? undefined : "central"}
            >
              {formatValue(slices().total)}
            </text>
          </Show>
        </svg>
      )}
    </ChartFrame>
  );
}
