import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { PointSchema } from "./Point.js";

export const ScatterSeriesSchema = z.object({
  name: z.string(),
  points: z.array(PointSchema),
});

export const ScatterSeries = defineComponent({
  name: "ScatterSeries",
  props: ScatterSeriesSchema,
  description: "Named dataset",
  component: () => null,
});
