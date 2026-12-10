// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { Markdown } from "../../shared/Markdown";
import { TextContentSchema } from "./schema";

export { TextContentSchema } from "./schema";

export const TextContent = defineComponent({
  name: "TextContent",
  props: TextContentSchema,
  description:
    'Text block. Supports markdown. Optional size: "small" | "default" | "large" | "small-heavy" | "large-heavy".',
  component: (p) => (
    <Markdown
      class={`oui-text oui-text--${p.props.size ?? "default"}`}
      text={p.props.text == null ? "" : String(p.props.text)}
    />
  ),
});
