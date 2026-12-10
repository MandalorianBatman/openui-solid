// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { LabelSchema } from "./schema";

export { LabelSchema } from "./schema";

export const Label = defineComponent({
  name: "Label",
  props: LabelSchema,
  description: "Text label",
  component: (p) => <span class="oui-label">{p.props.text}</span>,
});
