import { defineComponent } from "openui-solid";
import { TagPill } from "../../components/Tag/Tag";
import { IconWrapper } from "../Icon";
import { TagSchema } from "./schema";

export * from "./schema";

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
