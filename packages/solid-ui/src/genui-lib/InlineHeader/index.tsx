// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { InlineHeaderSchema } from "./schema";

export * from "./schema";

export const InlineHeader = defineComponent({
  name: "InlineHeader",
  props: InlineHeaderSchema,
  description:
    "Compact section heading with an optional one-line description, for use inside cards.",
  component: (p) => (
    <div class="oui-inline-header">
      <h4 class="oui-inline-header__heading">{p.props.heading}</h4>
      <Show when={p.props.description}>
        <p class="oui-inline-header__description">{p.props.description}</p>
      </Show>
    </div>
  ),
});
