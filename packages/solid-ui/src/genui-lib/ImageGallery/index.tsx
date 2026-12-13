import { Portal } from "@solidjs/web";
import { defineComponent } from "openui-solid";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { trapTab, useRendererHost, useRestoreFocus } from "../../components/_shared/dialog.js";
import { useImageSrc } from "../../components/_shared/imageSrc.js";
import { Markdown } from "../../components/_shared/Markdown.js";
import { retryImage } from "../../components/_shared/retryImage.js";
import { ImageGallerySchema } from "./schema.js";

export { ImageGallerySchema } from "./schema.js";

type GalleryImage = { src: string; alt?: string; details?: string };

export const ImageGallery = defineComponent({
  name: "ImageGallery",
  props: ImageGallerySchema,
  description: "Gallery grid of images with modal preview",
  component: (p) => {
    const images = () => (Array.isArray(p.props.images) ? (p.props.images as GalleryImage[]) : []);
    const [selected, setSelected] = createSignal<number | null>(null);
    // The lightbox mounts inside the renderer root so its theme tokens apply.
    const [host, hostRef] = useRendererHost();
    let lightbox: HTMLDivElement | undefined;

    const current = () => {
      const i = selected();
      return i == null ? undefined : images()[i];
    };
    const fullSrc = useImageSrc(() => current()?.src);
    const step = (delta: number) => {
      const count = images().length;
      const i = selected();
      if (i != null && count) setSelected((i + delta + count) % count);
    };

    // Move focus into the lightbox while open; hand it back on close. A memo, so stepping
    // between images (Prev/Next) does not re-run the effect and pull focus off the control.
    const isOpen = createMemo(() => selected() != null);
    useRestoreFocus(isOpen, () => queueMicrotask(() => lightbox?.focus()));

    return (
      <Show when={images().length > 0}>
        <div class="oui-image-gallery" ref={hostRef}>
          <For each={images()} keyed={false}>
            {(image, i) => {
              const src = useImageSrc(() => image().src);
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
                <button
                  type="button"
                  class="oui-image-gallery__thumb"
                  aria-label={image().alt ? `Enlarge: ${image().alt}` : "Enlarge image"}
                  onClick={() => setSelected(i)}
                >
                  <Show when={src() && !failed()}>
                    <img
                      src={src()}
                      alt={image().alt ?? ""}
                      referrerpolicy="no-referrer"
                      loading="lazy"
                      ref={retryImage(() => setFailed(true))}
                    />
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
        <Show when={current() && host()}>
          {(mount) => (
            <Portal mount={mount()}>
              <div
                class="oui-modal__backdrop"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setSelected(null);
                }}
              >
                <div
                  ref={lightbox}
                  class="oui-image-gallery__lightbox"
                  role="dialog"
                  aria-modal="true"
                  aria-label={current()?.alt || "Image preview"}
                  tabindex="-1"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      setSelected(null);
                    } else if (e.key === "ArrowRight") step(1);
                    else if (e.key === "ArrowLeft") step(-1);
                    // aria-modal promises focus stays in the dialog.
                    else if (e.key === "Tab" && lightbox) trapTab(e, lightbox);
                  }}
                >
                  <button
                    type="button"
                    class="oui-modal__close oui-image-gallery__close"
                    aria-label="Close"
                    onClick={() => setSelected(null)}
                  >
                    ×
                  </button>
                  <Show when={fullSrc()}>
                    <img
                      class="oui-image-gallery__full"
                      src={fullSrc()}
                      alt={current()?.alt ?? ""}
                      referrerpolicy="no-referrer"
                      ref={retryImage()}
                    />
                  </Show>
                  <Show when={current()?.details}>
                    <Markdown class="oui-image-gallery__details" text={current()?.details} />
                  </Show>
                  <Show when={images().length > 1}>
                    <button
                      type="button"
                      class="oui-carousel__nav oui-carousel__nav--prev"
                      aria-label="Previous image"
                      onClick={() => step(-1)}
                    />
                    <button
                      type="button"
                      class="oui-carousel__nav oui-carousel__nav--next"
                      aria-label="Next image"
                      onClick={() => step(1)}
                    />
                  </Show>
                </div>
              </div>
            </Portal>
          )}
        </Show>
      </Show>
    );
  },
});
