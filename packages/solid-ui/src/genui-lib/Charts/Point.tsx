// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { z } from "zod/v4";

export const PointSchema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number().optional(),
});

export const Point = defineComponent({
  name: "Point",
  props: PointSchema,
  description: "Data point with numeric coordinates",
  component: () => null,
});
