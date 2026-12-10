// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { createMemo, Show } from "solid-js";
import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { buildChartData, hasAllProps } from "../helpers";
import { XYChart } from "./svg/XYChart";
import { SeriesSchema } from "./Series";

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
    const data = createMemo(() =>
      hasAllProps(p.props as Record<string, unknown>, "labels", "series")
        ? buildChartData(p.props.labels, p.props.series)
        : [],
    );
    return (
      <Show when={data().length > 0}>
        <XYChart
          kind="area"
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
