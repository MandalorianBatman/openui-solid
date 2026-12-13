import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { useImageSrc } from "../../components/_shared/imageSrc.js";
import { TextBlock } from "../../components/_shared/TextBlock.js";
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
    const src = useImageSrc(() => p.props.src);
    return (
      <div class={["oui-image-text", `oui-image-text--${layout()}`]}>
        <div
          class="oui-image-text__image"
          style={size() ? { width: `${size()}px`, height: `${size()}px` } : undefined}
        >
          <Show when={src()}>
            {(url) => (
              <img
                src={url()}
                alt={p.props.alt ?? p.props.title ?? ""}
                loading="lazy"
                referrerpolicy="no-referrer"
              />
            )}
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
