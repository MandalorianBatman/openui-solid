import { defineComponent } from "openui-solid";
import { TagPill } from "../../components/Tag/Tag.js";
import { IconWrapper } from "../Icon/index.js";
import { TagSchema } from "./schema.js";

export * from "./schema.js";

export const Tag = defineComponent({
  name: "Tag",
  props: TagSchema,
  description: "Styled tag/badge with optional Icon and variant",
  component: (p) => {
    const icon = () => p.props.icon as { props?: { name?: string; category?: string } } | undefined;
    return (
      <TagPill text={p.props.text} size={p.props.size} variant={p.props.variant}>
        <IconWrapper name={icon()?.props?.name} category={icon()?.props?.category} size={14} />
      </TagPill>
    );
  },
});
