import { defineComponent } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { StackedBarSvg } from "../../components/Charts/StackedBarSvg.js";
import { sliceChartData } from "../helpers.js";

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
    const data = createMemo(() => sliceChartData(p.props.labels, p.props.values));
    return (
      <Show when={data().length > 0}>
        <StackedBarSvg data={data()} />
      </Show>
    );
  },
});
