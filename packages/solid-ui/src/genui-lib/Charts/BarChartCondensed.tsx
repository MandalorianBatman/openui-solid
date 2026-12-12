import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { XYChart } from "../../components/Charts/XYChart.js";
import { seriesChartData } from "../helpers.js";
import { SeriesSchema } from "./Series.js";

export const BarChartCondensedSchema = z.object({
  labels: z.array(z.string()),
  series: z.array(SeriesSchema),
  variant: z.enum(["grouped", "stacked"]).optional(),
  xLabel: z.string().optional(),
  yLabel: z.string().optional(),
  height: z.number().optional(),
});

export const BarChartCondensed = defineComponent({
  name: "BarChart",
  props: BarChartCondensedSchema,
  description: "Vertical bars; use for comparing values across categories with one or more series",
  component: (p) => {
    const data = createMemo(() => seriesChartData(p.props));
    return (
      <Show when={data().length > 0}>
        <XYChart
          kind="bar"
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
