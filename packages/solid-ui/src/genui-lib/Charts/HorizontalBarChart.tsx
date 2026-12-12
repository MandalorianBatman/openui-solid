import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { HBarChart } from "../../components/Charts/HBarChart.js";
import { seriesChartData } from "../helpers.js";
import { SeriesSchema } from "./Series.js";

export const HorizontalBarChartSchema = z.object({
  labels: z.array(z.string()),
  series: z.array(SeriesSchema),
  variant: z.enum(["grouped", "stacked"]).optional(),
  xLabel: z.string().optional(),
  yLabel: z.string().optional(),
});

export const HorizontalBarChart = defineComponent({
  name: "HorizontalBarChart",
  props: HorizontalBarChartSchema,
  description: "Horizontal bars; prefer when category labels are long or for ranked lists",
  component: (p) => {
    const data = createMemo(() => seriesChartData(p.props));
    return (
      <Show when={data().length > 0}>
        <HBarChart
          data={data()}
          variant={p.props.variant}
          xLabel={p.props.xLabel}
          yLabel={p.props.yLabel}
        />
      </Show>
    );
  },
});
