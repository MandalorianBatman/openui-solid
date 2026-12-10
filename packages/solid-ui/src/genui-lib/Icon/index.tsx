// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { IconWrapper } from "./IconWrapper";
import { IconSchema } from "./schema";

export { IconSchema, type IconProps } from "./schema";
export { IconWrapper, type IconWrapperProps } from "./IconWrapper";

export const Icon = defineComponent({
  name: "Icon",
  props: IconSchema,
  description:
    "A lucide icon by kebab-case name (e.g. 'circle-check'). Optional category picks a topical fallback when the name doesn't resolve.",
  component: (p) => <IconWrapper name={p.props.name} category={p.props.category} />,
});
