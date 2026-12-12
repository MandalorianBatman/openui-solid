import { defineComponent, useStateField } from "openui-solid";
import { createEffect, createMemo, Show } from "solid-js";
import { Markdown } from "../../components/_shared/Markdown.js";
import { CalloutSchema } from "./schema.js";

export { CalloutSchema } from "./schema.js";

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
    // A memo, so the timer below restarts only when visibility flips, not on every store write.
    const isVisible = createMemo(
      () => !field.isReactive || field.value === true || (field.value as unknown) === "true",
    );
    const dismissable = createMemo(() => field.isReactive && isVisible());

    createEffect(dismissable, (canDismiss) => {
      if (!canDismiss) return;
      const timer = setTimeout(() => field.setValue(false), AUTO_DISMISS_MS);
      return () => clearTimeout(timer);
    });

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
