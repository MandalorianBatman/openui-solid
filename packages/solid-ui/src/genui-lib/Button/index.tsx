// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  ACTION_STEPS,
  defineComponent,
  useFormName,
  useFormValidation,
  useIsStreaming,
  useTriggerAction,
  type ActionPlan,
} from "openui-solid";
import { ButtonSchema } from "./schema";

export { ButtonSchema } from "./schema";

const variants: Record<string, "primary" | "secondary" | "tertiary"> = {
  primary: "primary",
  secondary: "secondary",
  ghost: "tertiary",
  tertiary: "tertiary",
};

export const Button = defineComponent({
  name: "Button",
  props: ButtonSchema,
  description: "Clickable button",
  component: (p) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();

    const onClick = () => {
      const action = p.props.action as ActionPlan | undefined;
      // A primary button in a form validates it first when the action sends or saves something.
      if (validation && (p.props.variant ?? "primary") === "primary") {
        const needsValidation = action?.steps
          ? action.steps.some(
              (s) =>
                s.type === ACTION_STEPS.ToAssistant ||
                s.type === "custom_action" ||
                (s.type === ACTION_STEPS.Run && s.refType === "mutation"),
            )
          : true;
        if (needsValidation && !validation.validateForm()) return;
      }
      triggerAction(p.props.label, formName(), action);
    };

    return (
      <button
        type="button"
        class={[
          "oui-button",
          `oui-button--${variants[p.props.variant ?? "primary"] ?? "primary"}`,
          `oui-button--${p.props.size ?? "medium"}`,
          { "oui-button--destructive": p.props.type === "destructive" },
        ]}
        disabled={isStreaming()}
        onClick={onClick}
      >
        {p.props.label}
      </button>
    );
  },
});
