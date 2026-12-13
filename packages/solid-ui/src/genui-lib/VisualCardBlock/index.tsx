import type { SubComponentOf } from "openui-solid";
import { defineComponent, RenderNode } from "openui-solid";
import { Show } from "solid-js";
import {
  CardBlockLayout,
  clickableCardProps,
} from "../../components/_shared/cards/CardBlockLayout.js";
import { CardIcon } from "../../components/_shared/cards/CardIcon.js";
import { useImageSrc } from "../../components/_shared/imageSrc.js";
import { toCssUrl } from "../../components/_shared/utils/safeUrl.js";
import { useCardItemAction } from "../cardActionUtils.js";
import { CardTag } from "../cardTagUtils.js";
import { VisualCardBlockSchema, type VisualCardItemProps } from "./schema.js";

export * from "./schema.js";

type VisualCardItemElement = SubComponentOf<VisualCardItemProps>;

export const VisualCardBlock = defineComponent({
  name: "VisualCardBlock",
  props: VisualCardBlockSchema,
  description:
    "A grid or carousel of photo-first cards: a full-bleed background image with a tag on top and a bold text panel at the bottom; an optional action makes every card clickable.",
  component: (p) => {
    const items = () => p.props.items as VisualCardItemElement[] | undefined;
    const { clickable, onItemClick } = useCardItemAction(
      items,
      () => p.props.action,
      (item, index) => {
        const { id, body, tag, bgImageSrc, bgImageAlt } = item.props;
        const bodyValue = body?.props?.value;
        const tagText = tag?.props?.text;
        return {
          label: bodyValue || tagText || id || `Visual card ${index + 1}`,
          context: {
            itemIndex: index,
            itemId: id,
            itemTag: tagText,
            itemBody: bodyValue,
            itemBodySubtext: body?.props?.subtext,
            itemBgImageSrc: bgImageSrc,
            itemBgImageAlt: bgImageAlt,
          },
        };
      },
    );

    return (
      <CardBlockLayout
        cardType="visual"
        items={items()}
        layout={p.props.layout}
        responsive={p.props.responsive}
        maxPerRow={3}
        gap={p.props.gap}
      >
        {(item, index) => {
          const settled = useImageSrc(() => item().props.bgImageSrc);
          const image = () => toCssUrl(settled());
          const card = clickableCardProps(clickable, () => onItemClick(index));
          return (
            <div
              class={[
                "oui-visual-card",
                clickable() ? "oui-visual-card--clickable" : "oui-visual-card--static",
              ]}
              style={{ "--oui-visual-card-image": image() }}
              {...card}
            >
              {/* The picture is a background, so its description gets a node of its own. */}
              <Show when={image() && item().props.bgImageAlt}>
                {(alt) => <span class="oui-visually-hidden" role="img" aria-label={alt()} />}
              </Show>
              <div class="oui-visual-card__top">
                <div class="oui-visual-card__tag">
                  <CardTag tag={item().props.tag} />
                </div>
                <Show when={clickable()}>
                  <CardIcon name="chevron-right" size={16} />
                </Show>
              </div>
              <Show when={item().props.body}>
                {(body) => (
                  <div class="oui-visual-card__bottom">
                    <RenderNode value={body()} />
                  </div>
                )}
              </Show>
            </div>
          );
        }}
      </CardBlockLayout>
    );
  },
});
