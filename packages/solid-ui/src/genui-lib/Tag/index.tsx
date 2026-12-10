// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { IconWrapper } from "../Icon";
import { TagSchema } from "./schema";

export { TagSchema } from "./schema";

export const Tag = defineComponent({
  name: "Tag",
  props: TagSchema,
  description: "Styled tag/badge with optional Icon and variant",
  component: (p) => {
    const icon = () => p.props.icon as { props?: { name?: string; category?: string } } | undefined;
    return (
      <span
        class={[
          "oui-tag",
          `oui-tag--${p.props.size ?? "md"}`,
          `oui-tag--${p.props.variant ?? "neutral"}`,
        ]}
      >
        <IconWrapper name={icon()?.props?.name} category={icon()?.props?.category} size={14} />
        <span class="oui-tag__text">{p.props.text}</span>
      </span>
    );
  },
});
