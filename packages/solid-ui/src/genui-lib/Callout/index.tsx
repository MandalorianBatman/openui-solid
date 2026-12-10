// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent, useStateField } from "openui-solid";
import { createEffect, Show } from "solid-js";
import { Markdown } from "../../shared/Markdown";
import { CalloutSchema } from "./schema";

export { CalloutSchema } from "./schema";

const AUTO_DISMISS_MS = 3000;

const variantMap: Record<string, "neutral" | "info" | "warning" | "success" | "danger"> = {
  info: "info",
  warning: "warning",
  success: "success",
  error: "danger",
  neutral: "neutral",
};

export const Callout = defineComponent({
  name: "Callout",
  props: CalloutSchema,
  description:
    "Callout banner. Optional visible is a reactive $boolean — auto-dismisses after 3s by setting $visible to false.",
  component: (p) => {
    const field = useStateField("visible", () => p.props.visible);
    // Without a `visible` binding the callout always shows; with one, the binding decides.
    const isVisible = () =>
      !field.isReactive || field.value === true || (field.value as unknown) === "true";

    // Auto-dismiss: set $visible = false after 3s.
    createEffect(
      () => field.isReactive && isVisible(),
      (dismissable) => {
        if (!dismissable) return;
        const timer = setTimeout(() => field.setValue(false), AUTO_DISMISS_MS);
        return () => clearTimeout(timer);
      },
    );

    return (
      <Show when={isVisible()}>
        <div
          class={["oui-callout", `oui-callout--${variantMap[p.props.variant] ?? "info"}`]}
          role={p.props.variant === "error" || p.props.variant === "warning" ? "alert" : "status"}
        >
          <div class="oui-callout__title">{p.props.title}</div>
          <Markdown class="oui-callout__description" text={p.props.description} />
        </div>
      </Show>
    );
  },
});
