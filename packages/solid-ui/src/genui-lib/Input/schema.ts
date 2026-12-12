import { reactive } from "openui-solid";
import { z } from "zod/v4";
import { rulesSchema } from "../rules.js";

export const InputSchema = z.object({
  name: z.string(),
  placeholder: z.string().optional(),
  type: z.enum(["text", "email", "password", "number", "url"]).optional(),
  rules: rulesSchema,
  value: reactive(z.string().optional()),
});
