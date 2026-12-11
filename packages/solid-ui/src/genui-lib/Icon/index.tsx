import { defineComponent } from "openui-solid";
import { IconWrapper } from "../../components/_shared/icons/IconWrapper";
import { IconSchema } from "./schema";

export { IconWrapper, type IconWrapperProps } from "../../components/_shared/icons/IconWrapper";
export * from "./schema";

export const Icon = defineComponent({
  name: "Icon",
  props: IconSchema,
  description:
    "A lucide icon by kebab-case name (e.g. 'circle-check'). Optional category picks a topical fallback when the name doesn't resolve.",
  component: (p) => <IconWrapper name={p.props.name} category={p.props.category} />,
});
