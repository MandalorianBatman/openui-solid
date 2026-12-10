// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent, RenderNode, type ComponentRenderProps } from "openui-solid";
import { For } from "solid-js";
import { z } from "zod/v4";
import { ContentChildUnion } from "../unions";

type CarouselRenderProps = ComponentRenderProps<{
  children: unknown[][];
  variant?: "card" | "sunk";
}>;

/** Shared renderer: also usable by a chat library's Carousel variant (wider content union). */
export const CarouselRenderer = (p: CarouselRenderProps) => {
  let track!: HTMLDivElement;
  const scrollBy = (direction: 1 | -1) =>
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div class="oui-carousel" role="region" aria-roledescription="carousel">
      <button
        type="button"
        class="oui-carousel__nav oui-carousel__nav--prev"
        aria-label="Previous"
        onClick={() => scrollBy(-1)}
      />
      <div
        class="oui-carousel__track"
        ref={track}
        tabindex="0"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") scrollBy(1);
          else if (e.key === "ArrowLeft") scrollBy(-1);
          else return;
          e.preventDefault();
        }}
      >
        <For each={p.props.children ?? []} keyed={false}>
          {(item) => (
            <div
              class={["oui-carousel__item", `oui-carousel__item--${p.props.variant ?? "card"}`]}
              role="group"
              aria-roledescription="slide"
            >
              <RenderNode value={item()} />
            </div>
          )}
        </For>
      </div>
      <button
        type="button"
        class="oui-carousel__nav oui-carousel__nav--next"
        aria-label="Next"
        onClick={() => scrollBy(1)}
      />
    </div>
  );
};

export const Carousel = defineComponent({
  name: "Carousel",
  props: z.object({
    children: z.array(z.array(ContentChildUnion)),
    variant: z.enum(["card", "sunk"]).optional(),
  }),
  description: "Horizontal scrollable carousel",
  component: CarouselRenderer,
});
