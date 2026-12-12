import { defineComponent } from "openui-solid";
import { Markdown } from "../../components/_shared/Markdown.js";
import { MarkDownRendererSchema } from "./schema.js";

export { MarkDownRendererSchema } from "./schema.js";

export const MarkDownRenderer = defineComponent({
  name: "MarkDownRenderer",
  props: MarkDownRendererSchema,
  description: "Renders markdown text with optional container variant",
  component: (p) => (
    <div class={["oui-markdown", `oui-markdown--${p.props.variant ?? "clear"}`]}>
      <Markdown text={p.props.textMarkdown} />
    </div>
  ),
});
