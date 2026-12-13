import { defineComponent } from "openui-solid";
import { createEffect, createSignal, Show } from "solid-js";
import { useImageSrc } from "../../components/_shared/imageSrc.js";
import { retryImage } from "../../components/_shared/retryImage.js";
import { ImageSchema } from "./schema.js";

export { ImageSchema } from "./schema.js";

export const Image = defineComponent({
  name: "Image",
  props: ImageSchema,
  description: "Image with alt text and optional URL",
  component: (p) => {
    const src = useImageSrc(() => p.props.src);
    const [failed, setFailed] = createSignal(false);
    // A different src gets its own chance to load.
    createEffect(
      src,
      () => {
        setFailed(false);
      },
      { defer: true },
    );

    return (
      <Show
        when={src()}
        fallback={<div class="oui-image oui-image--empty" role="img" aria-label={p.props.alt} />}
      >
        <Show
          when={!failed()}
          fallback={
            <div
              class="oui-image oui-image--error"
              role="img"
              aria-label={p.props.alt || "Image unavailable"}
            >
              Image unavailable
            </div>
          }
        >
          <img
            class="oui-image"
            src={src()}
            alt={p.props.alt ?? ""}
            referrerpolicy="no-referrer"
            loading="lazy"
            ref={retryImage(() => setFailed(true))}
          />
        </Show>
      </Show>
    );
  },
});
