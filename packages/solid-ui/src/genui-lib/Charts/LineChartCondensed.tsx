import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { XYChart } from "../../components/Charts/XYChart";
import { buildChartData, hasAllProps } from "../helpers";
import { SeriesSchema } from "./Series";

export const LineChartCondensedSchema = z.object({
  labels: z.array(z.string()),
  series: z.array(SeriesSchema),
  variant: z.enum(["linear", "natural", "step"]).optional(),
  xLabel: z.string().optional(),
  yLabel: z.string().optional(),
  height: z.number().optional(),
});

export const LineChartCondensed = defineComponent({
  name: "LineChart",
  props: LineChartCondensedSchema,
  description: "Lines over categories; use for trends and continuous data over time",
  component: (p) => {
    const data = createMemo(() =>
      hasAllProps(p.props as Record<string, unknown>, "labels", "series")
        ? buildChartData(p.props.labels, p.props.series)
        : [],
    );
    return (
      <Show when={data().length > 0}>
        <XYChart
          kind="line"
          data={data()}
          variant={p.props.variant}
          xLabel={p.props.xLabel}
          yLabel={p.props.yLabel}
          height={p.props.height as number | undefined}
        />
      </Show>
    );
  },
});
