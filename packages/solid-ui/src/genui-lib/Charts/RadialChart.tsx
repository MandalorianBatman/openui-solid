import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { RadialSvg } from "../../components/Charts/RadialSvg.js";
import { sliceChartData } from "../helpers.js";

export const RadialChartSchema = z.object({
  labels: z.array(z.string()),
  values: z.array(z.number()),
});

export const RadialChart = defineComponent({
  name: "RadialChart",
  props: RadialChartSchema,
  description: "Radial bars; use plucked arrays: RadialChart(data.categories, data.values)",
  component: (p) => {
    const data = createMemo(() => sliceChartData(p.props.labels, p.props.values));
    return (
      <Show when={data().length > 0}>
        <RadialSvg data={data()} />
      </Show>
    );
  },
});
