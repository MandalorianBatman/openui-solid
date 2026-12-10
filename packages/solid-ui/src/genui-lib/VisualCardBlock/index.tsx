// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import type { SubComponentOf } from "openui-solid";
import { defineComponent, RenderNode, useFormName, useIsStreaming, useTriggerAction } from "openui-solid";
import { CardBlockLayout, cardKeyDown, toCssUrl } from "../../shared/CardBlockLayout";
import { CardIcon } from "../../shared/CardIcon";
import { withItemContext } from "../cardActionUtils";
import { CardTag } from "../cardTagUtils";
import { VisualCardBlockSchema, type VisualCardItemProps } from "./schema";

export * from "./schema";

type VisualCardItemElement = SubComponentOf<VisualCardItemProps>;

export const VisualCardBlock = defineComponent({
  name: "VisualCardBlock",
  props: VisualCardBlockSchema,
  description:
    "A grid or carousel of photo-first cards: a full-bleed background image with a tag on top and a bold text panel at the bottom; an optional action makes every card clickable.",
  component: (p) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const clickable = () => Boolean(p.props.action) && !isStreaming();

    const onItemClick = (index: number) => {
      const item = (p.props.items as VisualCardItemElement[] | undefined)?.[index];
      if (!item || !p.props.action || isStreaming()) return;
      const { id, body, tag, bgImageSrc, bgImageAlt } = item.props;
      const bodyValue = body?.props?.value;
      const tagText = tag?.props?.text;
      triggerAction(
        bodyValue || tagText || id || `Visual card ${index + 1}`,
        formName(),
        withItemContext(p.props.action, {
          itemIndex: index,
          itemId: id,
          itemTag: tagText,
          itemBody: bodyValue,
          itemBodySubtext: body?.props?.subtext,
          itemBgImageSrc: bgImageSrc,
          itemBgImageAlt: bgImageAlt,
        }),
      );
    };

    return (
      <CardBlockLayout
        cardType="visual"
        items={p.props.items as VisualCardItemElement[] | undefined}
        layout={p.props.layout}
        responsive={p.props.responsive}
        maxPerRow={3}
        gap={p.props.gap}
      >
        {(item, index) => {
          const image = () => toCssUrl(item().props.bgImageSrc);
          return (
            <div
              class={["oui-visual-card", clickable() ? "oui-visual-card--clickable" : "oui-visual-card--static"]}
              style={{ "--oui-visual-card-image": image() }}
              aria-label={image() ? item().props.bgImageAlt : undefined}
              role={clickable() ? "button" : undefined}
              tabindex={clickable() ? 0 : undefined}
              onClick={() => clickable() && onItemClick(index)}
              onKeyDown={(e) => clickable() && cardKeyDown(() => onItemClick(index))(e)}
            >
              <div class="oui-visual-card__top">
                <div class="oui-visual-card__tag">
                  <CardTag tag={item().props.tag} />
                </div>
                {clickable() ? <CardIcon name="chevron-right" size={16} /> : null}
              </div>
              {item().props.body ? (
                <div class="oui-visual-card__bottom">
                  <RenderNode value={item().props.body} />
                </div>
              ) : null}
            </div>
          );
        }}
      </CardBlockLayout>
    );
  },
});
