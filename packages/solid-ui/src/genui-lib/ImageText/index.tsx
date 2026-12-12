import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { TextBlock } from "../../components/_shared/TextBlock.js";
import { safeUrl } from "../../components/_shared/utils/safeUrl.js";
import { ImageTextSchema } from "./schema.js";

export * from "./schema.js";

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
          <Show when={safeUrl(p.props.src)}>
            {(src) => <img src={src()} alt={p.props.alt ?? p.props.title ?? ""} loading="lazy" />}
          </Show>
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
