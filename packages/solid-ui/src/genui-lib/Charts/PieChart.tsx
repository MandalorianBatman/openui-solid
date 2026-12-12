import { defineComponent, useIsQueryLoading } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { z } from "zod/v4";
import { PieSvg } from "../../components/Charts/PieSvg.js";
import { sliceChartData } from "../helpers.js";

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
    const isQueryLoading = useIsQueryLoading();
    const data = createMemo(() => sliceChartData(p.props.labels, p.props.values));
    return (
      <Show
        when={data().length > 0}
        fallback={
          <Show when={isQueryLoading()}>
            <div class="oui-chart oui-chart--skeleton" />
          </Show>
        }
      >
        <PieSvg
          data={data()}
          variant={p.props.variant ?? "pie"}
          appearance={p.props.appearance ?? "circular"}
        />
      </Show>
    );
  },
});
