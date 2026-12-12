import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { XYChart } from "../../components/Charts/XYChart.js";
import { seriesChartData } from "../helpers.js";
import { SeriesSchema } from "./Series.js";

export const AreaChartCondensedSchema = z.object({
  labels: z.array(z.string()),
  series: z.array(SeriesSchema),
  variant: z.enum(["linear", "natural", "step"]).optional(),
  xLabel: z.string().optional(),
  yLabel: z.string().optional(),
  height: z.number().optional(),
});

export const AreaChartCondensed = defineComponent({
  name: "AreaChart",
  props: AreaChartCondensedSchema,
  description: "Filled area under lines; use for cumulative totals or volume trends over time",
  component: (p) => {
    const data = createMemo(() => seriesChartData(p.props));
    return (
      <Show when={data().length > 0}>
        <XYChart
          kind="area"
          data={data()}
          variant={p.props.variant}
          xLabel={p.props.xLabel}
          yLabel={p.props.yLabel}
          height={p.props.height}
        />
      </Show>
    );
  },
});
