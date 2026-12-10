// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent, RenderNode } from "openui-solid";
import { flexStyle } from "../../shared/flex";
import { CardSchema } from "./schema";

export { CardSchema } from "./schema";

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
