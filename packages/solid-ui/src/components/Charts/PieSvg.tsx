import { createMemo, createSignal, For, Show } from "solid-js";
import { ChartFrame } from "./ChartFrame";
import { arcPath, chartColor, formatValue } from "./utils/chartUtils";
import { toChartNumber } from "./utils/chartValue";

export type SliceRow = Record<string, string | number | null>;

const S = 300;
const C = S / 2;
const R = 140;

export function PieSvg(props: {
  data: SliceRow[];
  variant?: "pie" | "donut";
  appearance?: "circular" | "semiCircular";
}) {
  const [hover, setHover] = createSignal(-1);
  const semi = () => props.appearance === "semiCircular";
  const inner = () => (props.variant === "donut" ? R * 0.62 : 0);

  const slices = createMemo(() => {
    const rows = props.data.map((r) => ({
      label: String(r["category"] ?? ""),
      value: Math.max(toChartNumber(r["value"]) ?? 0, 0),
    }));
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

  return (
    <ChartFrame class="oui-chart--pie" legend={legend()}>
      {(ctx) => (
        <svg
          class="oui-chart__svg"
          viewBox={`0 0 ${S} ${semi() ? C + 8 : S}`}
          role="img"
          aria-label={`${props.variant === "donut" ? "donut" : "pie"} chart`}
        >
          <For each={slices().items} keyed={false}>
            {(s, i) => (
              <path
                class="oui-chart__slice"
                d={s().d}
                fill={s().color}
                style={{ opacity: hover() >= 0 && hover() !== i ? 0.55 : 1 }}
                onPointerMove={(e) => {
                  setHover(i);
                  ctx.show(e, s().label, [
                    {
                      color: s().color,
                      label: `${Math.round(s().pct * 1000) / 10}%`,
                      value: formatValue(s().value),
                    },
                  ]);
                }}
                onPointerLeave={() => {
                  setHover(-1);
                  ctx.hide();
                }}
              />
            )}
          </For>
          <Show when={props.variant === "donut" && !semi()}>
            <text
              class="oui-chart__center"
              x={C}
              y={C}
              text-anchor="middle"
              dominant-baseline="central"
            >
              {formatValue(slices().total)}
            </text>
          </Show>
          <Show when={props.variant === "donut" && semi()}>
            <text class="oui-chart__center" x={C} y={C - 10} text-anchor="middle">
              {formatValue(slices().total)}
            </text>
          </Show>
        </svg>
      )}
    </ChartFrame>
  );
}
