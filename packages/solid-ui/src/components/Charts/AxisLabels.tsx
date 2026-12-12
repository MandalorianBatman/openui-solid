import { Show } from "solid-js";

/** The plot area of a cartesian chart, as its `box` memo describes it. */
export type PlotBox = { left: number; iw: number; top: number; ih: number; H: number };

/** Optional axis titles: the x label centred under the plot, the y label rotated on its left. */
export function AxisLabels(props: { box: PlotBox; xLabel?: string; yLabel?: string }) {
  return (
    <>
      <Show when={props.xLabel}>
        <text
          class="oui-chart__axis-label"
          x={props.box.left + props.box.iw / 2}
          y={props.box.H - 6}
          text-anchor="middle"
        >
          {props.xLabel}
        </text>
      </Show>
      <Show when={props.yLabel}>
        <text
          class="oui-chart__axis-label"
          transform={`translate(12 ${props.box.top + props.box.ih / 2}) rotate(-90)`}
          text-anchor="middle"
        >
          {props.yLabel}
        </text>
      </Show>
    </>
  );
}
