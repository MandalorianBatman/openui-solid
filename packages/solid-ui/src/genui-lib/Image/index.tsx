import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { retryImage } from "../../components/_shared/retryImage.js";
import { ImageSchema } from "./schema.js";

export { ImageSchema } from "./schema.js";

export const Image = defineComponent({
  name: "Image",
  props: ImageSchema,
  description: "Image with alt text and optional URL",
  component: (p) => (
    <Show
      when={p.props.src}
      fallback={<div class="oui-image oui-image--empty" role="img" aria-label={p.props.alt} />}
    >
      <img
        class="oui-image"
        src={p.props.src}
        alt={p.props.alt ?? ""}
        loading="lazy"
        ref={retryImage()}
      />
    </Show>
  ),
});
