// Ported from @openuidev/react-ui (MIT, Thesys Inc.): the schema is unchanged, so the model
// sees the same component signatures as with OpenUI's React library.
import { z } from "zod/v4";
import { ContentChildUnion } from "../unions";

export const AccordionItemSchema = z.object({
  value: z.string(),
  trigger: z.string(),
  content: z.array(ContentChildUnion),
});
