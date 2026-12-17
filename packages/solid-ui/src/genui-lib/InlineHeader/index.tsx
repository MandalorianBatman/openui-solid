import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { Markdown } from "../../components/_shared/Markdown.js";
import { InlineHeaderSchema } from "./schema.js";

export * from "./schema.js";

export const InlineHeader = defineComponent({
  name: "InlineHeader",
  props: InlineHeaderSchema,
  description:
    "Compact section heading with an optional one-line description, for use inside cards.",
  component: (p) => (
    <div class="oui-inline-header">
      <h4 class="oui-inline-header__heading">
        <Markdown inline text={p.props.heading} />
      </h4>
      <Show when={p.props.description}>
        <p class="oui-inline-header__description">
          <Markdown inline text={p.props.description} />
        </p>
      </Show>
    </div>
  ),
});
