import { defineComponent } from "openui-solid";
import { LabelSchema } from "./schema.js";

export { LabelSchema } from "./schema.js";

export const Label = defineComponent({
  name: "Label",
  props: LabelSchema,
  description: "Text label",
  component: (p) => <span class="oui-label">{p.props.text}</span>,
});
