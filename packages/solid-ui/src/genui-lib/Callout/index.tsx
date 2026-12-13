import { defineComponent, useIsStreaming, useStateField } from "openui-solid";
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
    const isStreaming = useIsStreaming();
    const field = useStateField("visible", () => p.props.visible);
    // Without a `visible` binding the callout always shows; with one, the binding decides.
    // A memo, so the timer below restarts only when visibility flips, not on every store write.
    const isVisible = createMemo(
      () => !field.isReactive || field.value === true || (field.value as unknown) === "true",
    );
    const isUrgent = () => p.props.variant === "error" || p.props.variant === "warning";
    const dismissable = createMemo(() => field.isReactive && isVisible());

    createEffect(dismissable, (canDismiss) => {
      if (!canDismiss) return;
      const timer = setTimeout(() => field.setValue(false), AUTO_DISMISS_MS);
      return () => clearTimeout(timer);
    });

    // Screen readers announce a live region when it is inserted, not when its role changes. So
    // while the text streams the callout is no live region, and once it is complete it is
    // rebuilt as a status (an alert for the urgent variants) that is announced once.
    const callout = (role?: "alert" | "status") => (
      <div
        class={["oui-callout", `oui-callout--${variantMap[p.props.variant] ?? "info"}`]}
        role={role}
        aria-live={role ? undefined : "off"}
      >
        <div class="oui-callout__title">{p.props.title}</div>
        <Markdown class="oui-callout__description" text={p.props.description} />
      </div>
    );

    return (
      <Show when={isVisible()}>
        <Show when={!isStreaming()} fallback={callout()}>
          {callout(isUrgent() ? "alert" : "status")}
        </Show>
      </Show>
    );
  },
});
