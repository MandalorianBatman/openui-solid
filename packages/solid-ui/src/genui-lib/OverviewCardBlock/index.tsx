// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent, RenderNode, useFormName, useIsStreaming, useTriggerAction } from "openui-solid";
import { CardBlockLayout, cardKeyDown } from "../../shared/CardBlockLayout";
import { CardIcon } from "../../shared/CardIcon";
import { getStringProp, withItemContext } from "../cardActionUtils";
import { OverviewCardBlockSchema, type OverviewCardItemNode } from "./schema";

export * from "./schema";

function getOverviewTitle(item: OverviewCardItemNode): string | undefined {
  return getStringProp(item.props.top, "title") ?? getStringProp(item.props.top, "value");
}

export const OverviewCardBlock = defineComponent({
  name: "OverviewCardBlock",
  props: OverviewCardBlockSchema,
  description:
    "A grid or horizontal carousel of compact overview cards, each with a heading (icon/image/text) on top and an inline metric below; optionally clickable with a shared action.",
  component: (p) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const clickable = () => Boolean(p.props.action) && !isStreaming();

    const onItemClick = (index: number) => {
      const item = (p.props.items as OverviewCardItemNode[] | undefined)?.[index];
      if (!item || !p.props.action || isStreaming()) return;
      const { id, top, bottom } = item.props;
      const title = getOverviewTitle(item);
      triggerAction(
        title ?? id ?? `Overview card ${index + 1}`,
        formName(),
        withItemContext(p.props.action, {
          itemIndex: index,
          itemId: id,
          itemTitle: title,
          itemSubtitle: getStringProp(top, "subtitle") ?? getStringProp(top, "subtext"),
          itemMetricValue: bottom?.props.value,
        }),
      );
    };

    return (
      <CardBlockLayout
        cardType="overview"
        items={p.props.items as OverviewCardItemNode[] | undefined}
        layout={p.props.layout}
        responsive={p.props.responsive}
        maxPerRow={3}
        gap={p.props.gap}
      >
        {(item, index) => (
          <div
            class={["oui-overview-card", { "oui-overview-card--clickable": clickable() }]}
            role={clickable() ? "button" : undefined}
            tabindex={clickable() ? 0 : undefined}
            onClick={() => clickable() && onItemClick(index)}
            onKeyDown={(e) => clickable() && cardKeyDown(() => onItemClick(index))(e)}
          >
            <div class="oui-overview-card__top">
              <div class="oui-overview-card__heading">
                <RenderNode value={item().props.top} />
              </div>
              {clickable() ? <CardIcon name="chevron-right" size={14} /> : null}
            </div>
            {item().props.bottom ? (
              <div class="oui-overview-card__metric">
                <RenderNode value={item().props.bottom} />
              </div>
            ) : null}
          </div>
        )}
      </CardBlockLayout>
    );
  },
});
