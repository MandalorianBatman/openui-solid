// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { createMemo, Show } from "solid-js";
import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { toChartNumber } from "../chartValue";
import { asArray, hasAllProps } from "../helpers";
import { ScatterSeriesSchema } from "./ScatterSeries";
import { ScatterSvg, type ScatterDataset } from "./svg/ScatterSvg";

export const ScatterChartSchema = z.object({
  datasets: z.array(ScatterSeriesSchema),
  xLabel: z.string().optional(),
  yLabel: z.string().optional(),
});

const unwrap = (node: any) => (node?.type === "element" ? node.props : node);

export const ScatterChart = defineComponent({
  name: "ScatterChart",
  props: ScatterChartSchema,
  description: "X/Y scatter plot; use for correlations, distributions, and clustering",
  component: (p) => {
    const data = createMemo((): ScatterDataset[] => {
      if (!hasAllProps(p.props as Record<string, unknown>, "datasets")) return [];
      return asArray((p.props as any).datasets).map((ds: any) => {
        const dsProps = unwrap(ds);
        return {
          name: (dsProps?.name ?? "") as string,
          // Skip a point until both x and y arrive; a bad z just drops the size.
          data: asArray(dsProps?.points).flatMap((pt: any) => {
            const ptProps = unwrap(pt);
            const x = toChartNumber(ptProps?.x);
            const y = toChartNumber(ptProps?.y);
            if (x === null || y === null) return [];
            const z = toChartNumber(ptProps?.z);
            return [{ x, y, ...(z !== null ? { z } : {}) }];
          }),
        };
      });
    });
    return (
      <Show when={data().length > 0}>
        <ScatterSvg data={data()} xLabel={p.props.xLabel} yLabel={p.props.yLabel} />
      </Show>
    );
  },
});
