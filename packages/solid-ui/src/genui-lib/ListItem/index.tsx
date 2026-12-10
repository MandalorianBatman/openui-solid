// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { actionPropSchema } from "../Action/schema";

// Data-only: ListBlock reads each item's props and draws the row.
export const ListItem = defineComponent({
  name: "ListItem",
  props: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    image: z
      .object({
        src: z.string(),
        alt: z.string(),
      })
      .optional(),
    actionLabel: z.string().optional(),
    action: actionPropSchema.optional(),
  }),
  description:
    "Item in a ListBlock — displays a title with an optional subtitle and image. When action is provided, the item becomes clickable.",
  component: () => null,
});
