import { defineComponent } from "openui-solid";
import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { useImageSrc } from "../../components/_shared/imageSrc.js";
import { retryImage } from "../../components/_shared/retryImage.js";
import { safeUrl } from "../../components/_shared/utils/safeUrl.js";
import { ImageBlockSchema } from "./schema.js";

export { ImageBlockSchema } from "./schema.js";

export const ImageBlock = defineComponent({
  name: "ImageBlock",
  props: ImageBlockSchema,
  description: "Image block with loading state",
  component: (p) => {
    const [loaded, setLoaded] = createSignal(false);
    const [failed, setFailed] = createSignal(false);

    // A new src starts loading again. Other prop changes (alt streaming in after a load) leave
    // an image that already loaded alone.
    const src = useImageSrc(() => p.props.src);
    // The box shows (loading) as soon as there is an address that may be shown, before it is ready.
    const hasSource = createMemo(() => safeUrl(p.props.src, "image") !== undefined);
    createEffect(
      () => src(),
      () => {
        setLoaded(false);
        setFailed(false);
      },
      { defer: true },
    );

    return (
      <Show when={hasSource()}>
        <div class={["oui-image-block", { "oui-image-block--error": failed() }]}>
          <Show when={src() && !failed()}>
            <img
              class={["oui-image-block__image", { "oui-image-block__image--loaded": loaded() }]}
              src={src()}
              alt={p.props.alt ?? ""}
              referrerpolicy="no-referrer"
              onLoad={() => setLoaded(true)}
              ref={retryImage(() => setFailed(true))}
            />
          </Show>
          <Show when={!loaded() && !failed()}>
            <div class="oui-image-block__loader" />
          </Show>
          <Show when={failed()}>
            <span class="oui-image-block__error">Image unavailable</span>
          </Show>
        </div>
      </Show>
    );
  },
});
