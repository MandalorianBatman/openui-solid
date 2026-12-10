// Ported from @openuidev/react-ui (MIT, Thesys Inc.): the schema is unchanged, so the model
// sees the same component signatures as with OpenUI's React library.
import { reactive } from "openui-solid";
import { z } from "zod/v4";
import { rulesSchema } from "../rules";

type RefComponent = { ref: any };

export const CheckBoxItemSchema = z.object({
  label: z.string(),
  description: z.string(),
  name: z.string(),
  defaultChecked: z.boolean().optional(),
});

export function createCheckBoxGroupSchema(CheckBoxItem: RefComponent) {
  return z.object({
    name: z.string(),
    items: z.array(CheckBoxItem.ref),
    rules: rulesSchema,
    value: reactive(z.record(z.string(), z.boolean()).optional()),
  });
}
