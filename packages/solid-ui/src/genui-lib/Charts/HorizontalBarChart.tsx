// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { createMemo, Show } from "solid-js";
import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { buildChartData, hasAllProps } from "../helpers";
import { HBarChart } from "./svg/HBarChart";
import { SeriesSchema } from "./Series";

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
    const data = createMemo(() =>
      hasAllProps(p.props as Record<string, unknown>, "labels", "series")
        ? buildChartData(p.props.labels, p.props.series)
        : [],
    );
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
