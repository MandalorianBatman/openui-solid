// Radial bar chart: one concentric track per category, arc length proportional to its value.
import { createMemo, createSignal, For } from "solid-js";
import { toChartNumber } from "../../chartValue";
import { ChartFrame } from "./ChartFrame";
import { arcPath, chartColor, formatValue } from "./chartUtils";
import type { SliceRow } from "./PieSvg";

const S = 300;
const C = S / 2;
const OUTER = 140;
const INNER = 36;
const SWEEP = Math.PI * 1.5;

export function RadialSvg(props: { data: SliceRow[] }) {
  const [hover, setHover] = createSignal(-1);

  const tracks = createMemo(() => {
    const rows = props.data.map((r) => ({
      label: String(r["category"] ?? ""),
      value: Math.max(toChartNumber(r["value"]) ?? 0, 0),
    }));
    const max = Math.max(...rows.map((r) => r.value), 0) || 1;
    const band = (OUTER - INNER) / Math.max(rows.length, 1);
    const thick = Math.min(band * 0.78, 22);
    return rows.map((r, i) => {
      const outer = OUTER - i * band;
      const inner = outer - thick;
      return {
        ...r,
        color: chartColor(i),
        track: arcPath(C, C, inner, outer, 0, SWEEP),
        bar: r.value > 0 ? arcPath(C, C, inner, outer, 0, Math.max((r.value / max) * SWEEP, 0.02)) : "",
      };
    });
  });

  const legend = createMemo(() => tracks().map((t) => ({ label: t.label, color: t.color })));

  return (
    <ChartFrame class="oui-chart--radial" legend={legend()}>
      {(ctx) => (
        <svg class="oui-chart__svg" viewBox={`0 0 ${S} ${S}`} role="img" aria-label="radial chart">
          <For each={tracks()} keyed={false}>
            {(t, i) => (
              <g
                style={{ opacity: hover() >= 0 && hover() !== i ? 0.55 : 1 }}
                onPointerMove={(e) => {
                  setHover(i);
                  ctx.show(e, t().label, [{ color: t().color, label: "Value", value: formatValue(t().value) }]);
                }}
                onPointerLeave={() => {
                  setHover(-1);
                  ctx.hide();
                }}
              >
                <path class="oui-chart__track" d={t().track} />
                <path class="oui-chart__slice" d={t().bar} fill={t().color} />
              </g>
            )}
          </For>
        </svg>
      )}
    </ChartFrame>
  );
}
