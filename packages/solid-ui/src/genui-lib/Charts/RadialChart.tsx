import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { RadialSvg } from "../../components/Charts/RadialSvg";
import { asArray, buildSliceData } from "../helpers";

export const RadialChartSchema = z.object({
  labels: z.array(z.string()),
  values: z.array(z.number()),
});

export const RadialChart = defineComponent({
  name: "RadialChart",
  props: RadialChartSchema,
  description: "Radial bars; use plucked arrays: RadialChart(data.categories, data.values)",
  component: (p) => {
    const data = createMemo(() => {
      const labels = asArray(p.props.labels) as string[];
      const values = asArray(p.props.values) as number[];
      if (labels.length > 0 && values.length > 0) {
        return labels.map((category, i) => ({
          category,
          value: typeof values[i] === "number" ? values[i]! : 0,
        }));
      }
      return buildSliceData(p.props.labels);
    });
    return (
      <Show when={data().length > 0}>
        <RadialSvg data={data()} />
      </Show>
    );
  },
});
