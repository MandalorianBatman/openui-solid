// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { SeparatorSchema } from "./schema";

export * from "./schema";

export const Separator = defineComponent({
  name: "Separator",
  props: SeparatorSchema,
  description: "Visual divider between content sections",
  component: (p) => (
    <div
      class={["oui-separator", `oui-separator--${p.props.orientation ?? "horizontal"}`]}
      role={p.props.decorative ? "none" : "separator"}
      aria-orientation={p.props.decorative ? undefined : (p.props.orientation ?? "horizontal")}
    />
  ),
});
