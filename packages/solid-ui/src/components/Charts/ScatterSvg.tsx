import { createMemo, For, Show } from "solid-js";
import { ChartFrame } from "./ChartFrame";
import { chartColor, formatTick, formatValue, niceTicks } from "./utils/chartUtils";

export type ScatterDataset = { name: string; data: { x: number; y: number; z?: number }[] };

export function ScatterSvg(props: { data: ScatterDataset[]; xLabel?: string; yLabel?: string }) {
  const bounds = createMemo(() => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const ds of props.data) {
      for (const p of ds.data) {
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
        if (p.z !== undefined) {
          z0 = Math.min(z0, p.z);
          z1 = Math.max(z1, p.z);
        }
      }
    }
    if (x0 === Infinity) return { x: niceTicks(0, 1), y: niceTicks(0, 1), z0: 0, z1: 0 };
    return { x: niceTicks(x0, x1, 6), y: niceTicks(y0, y1, 5), z0, z1 };
  });

  const legend = createMemo(() =>
    props.data.length > 1
      ? props.data.map((d, i) => ({ label: d.name, color: chartColor(i) }))
      : [],
  );

  return (
    <ChartFrame legend={legend()}>
      {(ctx) => {
        const box = createMemo(() => {
          const W = Math.max(ctx.width(), 220);
          const H = 320;
          const y = bounds().y;
          const labelChars = Math.max(...y.ticks.map((t) => formatTick(t, y.step).length));
          const left = 14 + labelChars * 6.4 + (props.yLabel ? 18 : 0);
          const right = 18;
          const top = 14;
          const bottom = 28 + (props.xLabel ? 20 : 0);
          return { W, H, left, right, top, bottom, iw: W - left - right, ih: H - top - bottom };
        });
        const xOf = (v: number) => {
          const a = bounds().x;
          return box().left + box().iw * ((v - a.min) / (a.max - a.min || 1));
        };
        const yOf = (v: number) => {
          const a = bounds().y;
          return box().top + box().ih * (1 - (v - a.min) / (a.max - a.min || 1));
        };
        const radius = (z: number | undefined) => {
          const b = bounds();
          if (z === undefined || b.z1 === b.z0) return 5;
          return 4 + 10 * Math.sqrt((z - b.z0) / (b.z1 - b.z0));
        };

        const points = createMemo(() =>
          props.data.flatMap((ds, si) =>
            ds.data.map((p) => ({
              name: ds.name,
              color: chartColor(si),
              x: xOf(p.x),
              y: yOf(p.y),
              r: radius(p.z),
              raw: p,
            })),
          ),
        );

        return (
          <svg
            class="oui-chart__svg"
            viewBox={`0 0 ${box().W} ${box().H}`}
            width="100%"
            height={box().H}
            role="img"
            aria-label="scatter chart"
          >
            <For each={bounds().y.ticks} keyed={false}>
              {(t) => (
                <g>
                  <line
                    class="oui-chart__grid"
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
                    {formatTick(t(), bounds().y.step)}
                  </text>
                </g>
              )}
            </For>
            <For each={bounds().x.ticks} keyed={false}>
              {(t) => (
                <g>
                  <line
                    class="oui-chart__grid oui-chart__grid--v"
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
                    {formatTick(t(), bounds().x.step)}
                  </text>
                </g>
              )}
            </For>

            <For each={points()} keyed={false}>
              {(p) => (
                <circle
                  class="oui-chart__point"
                  cx={p().x}
                  cy={p().y}
                  r={p().r}
                  fill={p().color}
                  stroke={p().color}
                  onPointerMove={(e) =>
                    ctx.show(e, p().name || undefined, [
                      {
                        label: props.xLabel || "x",
                        value: formatValue(p().raw.x),
                        color: p().color,
                      },
                      { label: props.yLabel || "y", value: formatValue(p().raw.y) },
                      ...(p().raw.z !== undefined
                        ? [{ label: "size", value: formatValue(p().raw.z!) }]
                        : []),
                    ])
                  }
                  onPointerLeave={ctx.hide}
                />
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
