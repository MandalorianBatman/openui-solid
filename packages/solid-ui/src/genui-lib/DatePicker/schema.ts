import { reactive } from "openui-solid";
import { z } from "zod/v4";
import { rulesSchema } from "../rules.js";

export const DatePickerSchema = z.object({
  name: z.string(),
  mode: z.enum(["single", "range"]).optional(),
  rules: rulesSchema,
  value: reactive(z.unknown().optional()),
});
