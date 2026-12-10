// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { ImageBlockSchema } from "./schema";
import { retryImage } from "../../shared/retryImage";

export { ImageBlockSchema } from "./schema";

export const ImageBlock = defineComponent({
  name: "ImageBlock",
  props: ImageBlockSchema,
  description: "Image block with loading state",
  component: (p) => {
    const [loaded, setLoaded] = createSignal(false);
    const [failed, setFailed] = createSignal(false);

    // A new src (it streams in a piece at a time) starts loading again. The memo keeps other
    // prop changes (alt streaming in after a load) from resetting an image that already loaded.
    const src = createMemo(() => p.props.src);
    createEffect(
      () => src(),
      () => {
        setLoaded(false);
        setFailed(false);
      },
      { defer: true },
    );

    return (
      <Show when={src()}>
        <div class={["oui-image-block", { "oui-image-block--error": failed() }]}>
          <Show when={!failed()}>
            <img
              class={["oui-image-block__image", { "oui-image-block__image--loaded": loaded() }]}
              src={src()}
              alt={p.props.alt ?? ""}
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
