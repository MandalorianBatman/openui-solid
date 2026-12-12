import { defineComponent, RenderNode } from "openui-solid";
import { flexStyle } from "../../components/_shared/flex.js";
import { CardSchema } from "./schema.js";

export { CardSchema } from "./schema.js";

export const Card = defineComponent({
  name: "Card",
  props: CardSchema,
  description:
    'Styled container. variant: "card" (default, elevated) | "sunk" (recessed) | "clear" (transparent). Always full width. Accepts all Stack flex params (default: direction "column"). Cards flex to share space in row/wrap layouts.',
  component: (p) => (
    <div
      class={["oui-card", `oui-card--${p.props.variant ?? "card"}`]}
      style={flexStyle(p.props, { align: "stretch" })}
    >
      <RenderNode value={p.props.children} />
    </div>
  ),
});
