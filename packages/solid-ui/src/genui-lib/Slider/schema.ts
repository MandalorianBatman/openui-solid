import { reactive } from "openui-solid";
import { z } from "zod/v4";
import { rulesSchema } from "../rules.js";

export const SliderSchema = z.object({
  name: z.string(),
  variant: z.enum(["continuous", "discrete"]),
  min: z.number(),
  max: z.number(),
  step: z.number().optional(),
  defaultValue: z.array(z.number()).optional(),
  label: z.string().optional(),
  rules: rulesSchema,
  value: reactive(z.array(z.number()).optional()),
});
