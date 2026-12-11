import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { StackedBarSvg } from "../../components/Charts/StackedBarSvg";
import { asArray, buildSliceData } from "../helpers";

export const SingleStackedBarChartSchema = z.object({
  labels: z.array(z.string()),
  values: z.array(z.number()),
});

export const SingleStackedBarChart = defineComponent({
  name: "SingleStackedBarChart",
  props: SingleStackedBarChartSchema,
  description:
    "Single horizontal stacked bar; use plucked arrays: SingleStackedBarChart(data.categories, data.values)",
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
        <StackedBarSvg data={data()} />
      </Show>
    );
  },
});
