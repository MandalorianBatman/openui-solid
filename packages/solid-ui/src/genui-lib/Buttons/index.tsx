import { defineComponent, RenderNode } from "openui-solid";
import { ButtonsSchema } from "./schema.js";

export { ButtonsSchema } from "./schema.js";

export const Buttons = defineComponent({
  name: "Buttons",
  props: ButtonsSchema,
  description: 'Group of Button components. direction: "row" (default) | "column".',
  component: (p) => (
    <div class={["oui-buttons", { "oui-buttons--column": p.props.direction === "column" }]}>
      <RenderNode value={p.props.buttons} />
    </div>
  ),
});
