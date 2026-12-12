import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { TextBlock } from "../../components/_shared/TextBlock.js";
import { safeUrl } from "../../components/_shared/utils/safeUrl.js";
import { ImageTextLargeSchema } from "./schema.js";

export * from "./schema.js";

export const ImageTextLarge = defineComponent({
  name: "ImageTextLarge",
  props: ImageTextLargeSchema,
  description:
    "A full-width banner image above a bold title and optional subtitle. src must be a real image URL.",
  component: (p) => (
    <div class="oui-image-text-large">
      <div class="oui-image-text-large__image">
        <Show when={safeUrl(p.props.src)}>
          {(src) => <img src={src()} alt={p.props.alt ?? p.props.title ?? ""} loading="lazy" />}
        </Show>
      </div>
      <div class="oui-image-text-large__content">
        <TextBlock variant="highlight-text" primary={p.props.title} secondary={p.props.subtitle} />
      </div>
    </div>
  ),
});
