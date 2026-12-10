// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { PointSchema } from "./Point";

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
