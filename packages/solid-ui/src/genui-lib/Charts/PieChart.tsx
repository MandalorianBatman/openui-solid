import { defineComponent } from "openui-solid";
import { createMemo } from "solid-js";
import { z } from "zod/v4";
import { PieSvg } from "../../components/Charts/PieSvg.js";
import { sliceChartData } from "../helpers.js";
import { ChartGate } from "./ChartGate.js";

export const PieChartSchema = z.object({
  labels: z.array(z.string()),
  values: z.array(z.number()),
  variant: z.enum(["pie", "donut"]).optional(),
  appearance: z.enum(["circular", "semiCircular"]).optional(),
});

export const PieChart = defineComponent({
  name: "PieChart",
  props: PieChartSchema,
  description: "Circular slices; use plucked arrays: PieChart(data.categories, data.values)",
  component: (p) => {
    const data = createMemo(() => sliceChartData(p.props.labels, p.props.values));
    return (
      <ChartGate ready={data().length > 0}>
        <PieSvg
          data={data()}
          variant={p.props.variant ?? "pie"}
          appearance={p.props.appearance ?? "circular"}
        />
      </ChartGate>
    );
  },
});
