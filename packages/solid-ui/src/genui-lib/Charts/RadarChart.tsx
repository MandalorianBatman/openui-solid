import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { RadarSvg } from "../../components/Charts/RadarSvg";
import { buildChartData, hasAllProps } from "../helpers";
import { SeriesSchema } from "./Series";

export const RadarChartSchema = z.object({
  labels: z.array(z.string()),
  series: z.array(SeriesSchema),
});

export const RadarChart = defineComponent({
  name: "RadarChart",
  props: RadarChartSchema,
  description: "Spider/web chart; use for comparing multiple variables across one or more entities",
  component: (p) => {
    const data = createMemo(() =>
      hasAllProps(p.props as Record<string, unknown>, "labels", "series")
        ? buildChartData(p.props.labels, p.props.series)
        : [],
    );
    return (
      <Show when={data().length > 0}>
        <RadarSvg data={data()} />
      </Show>
    );
  },
});
