// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { Portal } from "@solidjs/web";
import { defineComponent } from "openui-solid";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { Markdown } from "../../shared/Markdown";
import { ImageGallerySchema } from "./schema";
import { retryImage } from "../../shared/retryImage";

export { ImageGallerySchema } from "./schema";

type GalleryImage = { src: string; alt?: string; details?: string };

export const ImageGallery = defineComponent({
  name: "ImageGallery",
  props: ImageGallerySchema,
  description: "Gallery grid of images with modal preview",
  component: (p) => {
    const images = () => (Array.isArray(p.props.images) ? (p.props.images as GalleryImage[]) : []);
    const [selected, setSelected] = createSignal<number | null>(null);
    // The lightbox mounts inside the renderer root so its theme tokens apply.
    const [host, setHost] = createSignal<Element>();
    let lightbox: HTMLDivElement | undefined;

    const current = () => {
      const i = selected();
      return i == null ? undefined : images()[i];
    };
    const step = (delta: number) => {
      const count = images().length;
      const i = selected();
      if (i != null && count) setSelected((i + delta + count) % count);
    };

    // Move focus into the lightbox while open; hand it back on close. A memo, so stepping
    // between images (Prev/Next) does not re-run the effect and pull focus off the control.
    const isOpen = createMemo(() => selected() != null);
    createEffect(
      () => isOpen(),
      (open) => {
        if (!open) return;
        const previous = document.activeElement as HTMLElement | null;
        queueMicrotask(() => lightbox?.focus());
        return () => previous?.focus?.();
      },
    );

    return (
      <Show when={images().length > 0}>
        <div
          class="oui-image-gallery"
          ref={(el) => queueMicrotask(() => setHost(el.closest(".openui-renderer") ?? document.body))}
        >
          <For each={images()} keyed={false}>
            {(image, i) => (
              <button
                type="button"
                class="oui-image-gallery__thumb"
                aria-label={image().alt ? `Enlarge: ${image().alt}` : "Enlarge image"}
                onClick={() => setSelected(i)}
              >
                <img src={image().src} alt={image().alt ?? ""} loading="lazy" ref={retryImage()} />
              </button>
            )}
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
                  <img
                    class="oui-image-gallery__full"
                    src={current()?.src}
                    alt={current()?.alt ?? ""}
                    ref={retryImage()}
                  />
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
