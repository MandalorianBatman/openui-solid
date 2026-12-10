// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { CardIcon } from "../../shared/CardIcon";
import { TextBlock } from "../../shared/TextBlock";
import { IconTextSchema } from "./schema";

export * from "./schema";

export const IconText = defineComponent({
  name: "IconText",
  props: IconTextSchema,
  description:
    "An icon badge with a title and optional subtitle, laid out horizontally or vertically. iconVariant sets the badge color.",
  component: (p) => (
    <div class={["oui-icon-text", `oui-icon-text--${p.props.layout ?? "horizontal"}`]}>
      <span class={["oui-icon-badge", `oui-icon-badge--${p.props.iconVariant ?? "neutral"}`]}>
        <CardIcon name={p.props.icon?.props?.name} size={18} />
      </span>
      <div class="oui-icon-text__content">
        <TextBlock
          variant={p.props.bold ? "highlight-text-number-subtext" : "text-subtext"}
          primary={p.props.title}
          secondary={p.props.subtitle}
          size={p.props.layout === "vertical" ? "sm" : "xs"}
        />
      </div>
    </div>
  ),
});
