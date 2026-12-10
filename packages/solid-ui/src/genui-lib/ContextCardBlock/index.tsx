// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import type { SubComponentOf } from "openui-solid";
import { defineComponent, useFormName, useIsStreaming, useTriggerAction } from "openui-solid";
import { CardBlockLayout, cardKeyDown, toCssUrl } from "../../shared/CardBlockLayout";
import { CardIcon } from "../../shared/CardIcon";
import { Markdown } from "../../shared/Markdown";
import { withItemContext } from "../cardActionUtils";
import { CardTag } from "../cardTagUtils";
import { ContextCardBlockSchema, type ContextCardItemProps } from "./schema";

export * from "./schema";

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
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const clickable = () => Boolean(p.props.action) && !isStreaming();

    const onItemClick = (index: number) => {
      const item = (p.props.items as ContextCardItemElement[] | undefined)?.[index];
      if (!item || !p.props.action || isStreaming()) return;
      const { id, body, bgColor, bgImageSrc, bgImageAlt } = item.props;
      triggerAction(
        getContextTitleText(item) || id || `Context card ${index + 1}`,
        formName(),
        withItemContext(p.props.action, {
          itemIndex: index,
          itemId: id,
          itemTitle: getContextTitleText(item),
          itemBody: body,
          itemBgColor: bgColor,
          itemBgImageSrc: bgImageSrc,
          itemBgImageAlt: bgImageAlt,
        }),
      );
    };

    return (
      <CardBlockLayout
        cardType="context"
        items={p.props.items as ContextCardItemElement[] | undefined}
        layout={p.props.layout}
        responsive={p.props.responsive}
        maxPerRow={3}
        gap={p.props.gap}
      >
        {(item, index) => {
          const image = () => toCssUrl(item().props.bgImageSrc);
          const tint = () => (image() ? "image" : item().props.bgColor);
          const title = () => item().props.title;
          return (
            <div
              class={[
                "oui-context-card",
                clickable() ? "oui-context-card--clickable" : "oui-context-card--static",
                { [`oui-context-card--${tint()}`]: !!tint() },
              ]}
              style={{ "background-image": image() }}
              aria-label={image() ? item().props.bgImageAlt : undefined}
              role={clickable() ? "button" : undefined}
              tabindex={clickable() ? 0 : undefined}
              onClick={() => clickable() && onItemClick(index)}
              onKeyDown={(e) => clickable() && cardKeyDown(() => onItemClick(index))(e)}
            >
              <div class="oui-context-card__top">
                {typeof title() === "string" ? (
                  title() ? (
                    <span class="oui-context-card__title">{title() as string}</span>
                  ) : null
                ) : (
                  <CardTag tag={title() as never} />
                )}
                {clickable() ? <CardIcon name="chevron-right" size={16} /> : null}
              </div>
              {item().props.body ? (
                <Markdown inline class="oui-context-card__body" text={item().props.body} />
              ) : null}
            </div>
          );
        }}
      </CardBlockLayout>
    );
  },
});
