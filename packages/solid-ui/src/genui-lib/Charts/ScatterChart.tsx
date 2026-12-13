import { defineComponent } from "openui-solid";
import { createMemo } from "solid-js";
import { z } from "zod/v4";
import { ScatterSvg, type ScatterDataset } from "../../components/Charts/ScatterSvg.js";
import { toChartNumber } from "../../components/Charts/utils/chartValue.js";
import { asArray, hasAllProps } from "../helpers.js";
import { ChartGate } from "./ChartGate.js";
import { ScatterSeriesSchema } from "./ScatterSeries.js";

export const ScatterChartSchema = z.object({
  datasets: z.array(ScatterSeriesSchema),
  xLabel: z.string().optional(),
  yLabel: z.string().optional(),
});

type NodeProps = Record<string, unknown>;

/** An element node's props, or the value itself when it is already plain props. */
function unwrap(node: unknown): NodeProps | undefined {
  if (typeof node !== "object" || node === null) return undefined;
  const element = node as { type?: unknown; props?: NodeProps };
  return element.type === "element" ? element.props : (node as NodeProps);
}

export const ScatterChart = defineComponent({
  name: "ScatterChart",
  props: ScatterChartSchema,
  description: "X/Y scatter plot; use for correlations, distributions, and clustering",
  component: (p) => {
    const data = createMemo((): ScatterDataset[] => {
      if (!hasAllProps(p.props, "datasets")) return [];
      return asArray(p.props.datasets).map((ds) => {
        const dsProps = unwrap(ds);
        return {
          name: (dsProps?.["name"] ?? "") as string,
          // Skip a point until both x and y arrive; a bad z just drops the size.
          data: asArray(dsProps?.["points"]).flatMap((pt) => {
            const ptProps = unwrap(pt);
            const x = toChartNumber(ptProps?.["x"]);
            const y = toChartNumber(ptProps?.["y"]);
            if (x === null || y === null) return [];
            const z = toChartNumber(ptProps?.["z"]);
            return [{ x, y, ...(z !== null ? { z } : {}) }];
          }),
        };
      });
    });
    return (
      <ChartGate ready={data().length > 0}>
        <ScatterSvg data={data()} xLabel={p.props.xLabel} yLabel={p.props.yLabel} />
      </ChartGate>
    );
  },
});
