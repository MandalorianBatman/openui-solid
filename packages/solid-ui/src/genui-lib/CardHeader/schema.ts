// Ported from @openuidev/react-ui (MIT, Thesys Inc.): the schema is unchanged, so the model
// sees the same component signatures as with OpenUI's React library.
import { z } from "zod/v4";

export const CardHeaderSchema = z.object({
  title: z.string().optional(),
  subtitle: z.string().optional(),
});
