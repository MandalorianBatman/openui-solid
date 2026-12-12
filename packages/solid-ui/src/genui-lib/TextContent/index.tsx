import { defineComponent } from "openui-solid";
import { Markdown } from "../../components/_shared/Markdown.js";
import { TextContentSchema } from "./schema.js";

export { TextContentSchema } from "./schema.js";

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
