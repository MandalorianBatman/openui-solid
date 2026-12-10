// Ported from @openuidev/react-ui (MIT, Thesys Inc.): the schema is unchanged, so the model
// sees the same component signatures as with OpenUI's React library.
import { z } from "zod/v4";

export const InlineHeaderSchema = z.object({
  heading: z.string(),
  description: z.string().optional(),
});
export type InlineHeaderProps = z.infer<typeof InlineHeaderSchema>;
