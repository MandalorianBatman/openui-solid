import { defineComponent } from "openui-solid";
import { z } from "zod/v4";

// Data-only: FollowUpBlock reads each item's text and draws the button.
export const FollowUpItem = defineComponent({
  name: "FollowUpItem",
  props: z.object({
    text: z.string(),
  }),
  description: "Clickable follow-up suggestion — when clicked, sends text as user message",
  component: () => null,
});
