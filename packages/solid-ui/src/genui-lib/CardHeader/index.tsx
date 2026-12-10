// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { CardHeaderSchema } from "./schema";

export { CardHeaderSchema } from "./schema";

export const CardHeader = defineComponent({
  name: "CardHeader",
  props: CardHeaderSchema,
  description: "Header with optional title and subtitle",
  component: (p) => (
    <header class="oui-card-header">
      <Show when={p.props.title}>
        <h3 class="oui-card-header__title">{p.props.title}</h3>
      </Show>
      <Show when={p.props.subtitle}>
        <p class="oui-card-header__subtitle">{p.props.subtitle}</p>
      </Show>
    </header>
  ),
});
