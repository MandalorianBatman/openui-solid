// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { createMemo, Show } from "solid-js";
import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { asArray, buildSliceData } from "../helpers";
import { StackedBarSvg } from "./svg/StackedBarSvg";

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
