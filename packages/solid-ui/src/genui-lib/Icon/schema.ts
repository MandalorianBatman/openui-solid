// Ported from @openuidev/react-ui (MIT, Thesys Inc.): the schema is unchanged, so the model
// sees the same component signatures as with OpenUI's React library.
import { z } from "zod/v4";

/**
 * The icon wire contract shared by every surface that embeds an `Icon`. Field order is
 * wire-load-bearing (openui-lang binds positionally): `name` first, `category` second.
 */
export const IconSchema = z.object({
  name: z
    .string()
    .describe("lucide-react icon name in kebab-case (e.g. 'circle-check', 'rocket')."),
  category: z
    .string()
    .optional()
    .describe(
      "Optional icon category (e.g. 'finance', 'charts', 'security', 'travel', 'people', 'time') used to pick a topical fallback icon when `name` doesn't resolve.",
    ),
});

export type IconProps = z.infer<typeof IconSchema>;
