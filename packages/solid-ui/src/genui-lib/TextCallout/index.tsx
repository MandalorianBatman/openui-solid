// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { TextCalloutSchema } from "./schema";

export { TextCalloutSchema } from "./schema";

export const TextCallout = defineComponent({
  name: "TextCallout",
  props: TextCalloutSchema,
  description: "Text callout with variant, title, and description",
  component: (p) => (
    <div class={["oui-text-callout", `oui-text-callout--${p.props.variant ?? "neutral"}`]}>
      <Show when={p.props.title}>
        <div class="oui-text-callout__title">{p.props.title}</div>
      </Show>
      <Show when={p.props.description}>
        <div class="oui-text-callout__description">{p.props.description}</div>
      </Show>
    </div>
  ),
});
