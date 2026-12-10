// Ported from @openuidev/react-ui (MIT, Thesys Inc.): the schema is unchanged, so the model
// sees the same component signatures as with OpenUI's React library.
import { z } from "zod/v4";

const ImageItemSchema = z.object({
  src: z.string(),
  alt: z.string().optional(),
  details: z.string().optional(),
});

export const ImageGallerySchema = z.object({
  images: z.array(ImageItemSchema),
});
