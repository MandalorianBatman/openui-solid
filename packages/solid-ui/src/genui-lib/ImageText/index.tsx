// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { safeUrl } from "../../shared/CardBlockLayout";
import { TextBlock } from "../../shared/TextBlock";
import { ImageTextSchema } from "./schema";

export * from "./schema";

export const ImageText = defineComponent({
  name: "ImageText",
  props: ImageTextSchema,
  description:
    "A small square image (thumbnail/avatar) with a title and optional subtitle. src must be a real image URL.",
  component: (p) => {
    const layout = () => p.props.layout ?? "horizontal";
    const size = () => p.props.imageSize ?? (layout() === "horizontal" ? 40 : undefined);
    return (
      <div class={["oui-image-text", `oui-image-text--${layout()}`]}>
        <div
          class="oui-image-text__image"
          style={size() ? { width: `${size()}px`, height: `${size()}px` } : undefined}
        >
          {safeUrl(p.props.src) ? (
            <img src={safeUrl(p.props.src)} alt={p.props.alt ?? p.props.title ?? ""} loading="lazy" />
          ) : null}
        </div>
        <div class="oui-image-text__content">
          <TextBlock
            variant={p.props.bold ? "highlight-text-number-subtext" : "text-subtext"}
            primary={p.props.title}
            secondary={p.props.subtitle}
            size={layout() === "horizontal" ? "xs" : "sm"}
          />
        </div>
      </div>
    );
  },
});
