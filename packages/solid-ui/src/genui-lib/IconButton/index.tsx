// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  useFormName,
  useIsStreaming,
  useTriggerAction,
  type ActionPlan,
} from "openui-solid";
import { IconWrapper } from "../Icon";
import { IconButtonSchema } from "./schema";

export { IconButtonSchema, type IconButtonProps } from "./schema";

export const IconButton = defineComponent({
  name: "IconButton",
  props: IconButtonSchema,
  description:
    "Icon-only button. name is the accessible label and the action label; icon is an Icon; action fires on click.",
  component: (p) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const icon = () => p.props.icon as { props?: { name?: string; category?: string } } | undefined;
    return (
      <button
        type="button"
        class={[
          "oui-icon-button",
          `oui-icon-button--${p.props.variant ?? "secondary"}`,
          `oui-icon-button--${p.props.size ?? "medium"}`,
          `oui-icon-button--${p.props.shape ?? "square"}`,
        ]}
        aria-label={p.props.name}
        title={p.props.name}
        disabled={isStreaming()}
        onClick={() =>
          triggerAction(p.props.name, formName(), p.props.action as ActionPlan | undefined)
        }
      >
        <IconWrapper name={icon()?.props?.name} category={icon()?.props?.category} size={16} />
      </button>
    );
  },
});
