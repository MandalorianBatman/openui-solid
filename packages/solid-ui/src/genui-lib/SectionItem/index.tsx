import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { SectionContentChildUnion } from "../sectionContentUnion.js";

// Data-only: SectionBlock reads each item's props and draws the section.
export const SectionItem = defineComponent({
  name: "SectionItem",
  props: z.object({
    value: z.string(),
    trigger: z.string(),
    content: z.array(SectionContentChildUnion),
  }),
  description: "Section with a label and collapsible content — used inside SectionBlock",
  component: () => null,
});
