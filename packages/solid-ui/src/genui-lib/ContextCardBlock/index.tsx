import type { SubComponentOf } from "openui-solid";
import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import {
  CardBlockLayout,
  clickableCardProps,
} from "../../components/_shared/cards/CardBlockLayout.js";
import { CardIcon } from "../../components/_shared/cards/CardIcon.js";
import { useImageSrc } from "../../components/_shared/imageSrc.js";
import { Markdown } from "../../components/_shared/Markdown.js";
import { toCssUrl } from "../../components/_shared/utils/safeUrl.js";
import { useCardItemAction } from "../cardActionUtils.js";
import { CardTag } from "../cardTagUtils.js";
import { ContextCardBlockSchema, type ContextCardItemProps } from "./schema.js";

export * from "./schema.js";

type ContextCardItemElement = SubComponentOf<ContextCardItemProps>;

function getContextTitleText(item: ContextCardItemElement): string {
  const { title } = item.props;
  if (!title) return "";
  return typeof title === "string" ? title : (title.props?.text ?? "");
}

export const ContextCardBlock = defineComponent({
  name: "ContextCardBlock",
  props: ContextCardBlockSchema,
  description:
    "A grid or carousel of compact tinted context cards (title or tag plus a short bold body); an optional action makes every card clickable.",
  component: (p) => {
    const items = () => p.props.items as ContextCardItemElement[] | undefined;
    const { clickable, onItemClick } = useCardItemAction(
      items,
      () => p.props.action,
      (item, index) => {
        const { id, body, bgColor, bgImageSrc, bgImageAlt } = item.props;
        const titleText = getContextTitleText(item);
        return {
          label: titleText || id || `Context card ${index + 1}`,
          context: {
            itemIndex: index,
            itemId: id,
            itemTitle: titleText,
            itemBody: body,
            itemBgColor: bgColor,
            itemBgImageSrc: bgImageSrc,
            itemBgImageAlt: bgImageAlt,
          },
        };
      },
    );

    return (
      <CardBlockLayout
        cardType="context"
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
          const tint = () => (image() ? "image" : item().props.bgColor);
          const titleText = () => {
            const title = item().props.title;
            return typeof title === "string" ? title : undefined;
          };
          const titleTag = () => {
            const title = item().props.title;
            return typeof title === "string" ? undefined : title;
          };
          return (
            <div
              class={[
                "oui-context-card",
                clickable() ? "oui-context-card--clickable" : "oui-context-card--static",
                { [`oui-context-card--${tint()}`]: !!tint() },
              ]}
              style={{ "background-image": image() }}
              {...card}
            >
              {/* The picture is a background, so its description gets a node of its own. */}
              <Show when={image() && item().props.bgImageAlt}>
                {(alt) => <span class="oui-visually-hidden" role="img" aria-label={alt()} />}
              </Show>
              <div class="oui-context-card__top">
                <Show when={titleText()}>
                  <span class="oui-context-card__title">{titleText()}</span>
                </Show>
                <CardTag tag={titleTag()} />
                <Show when={clickable()}>
                  <CardIcon name="chevron-right" size={16} />
                </Show>
              </div>
              <Show when={item().props.body}>
                <Markdown inline class="oui-context-card__body" text={item().props.body} />
              </Show>
            </div>
          );
        }}
      </CardBlockLayout>
    );
  },
});
