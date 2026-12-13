import { defineComponent, RenderNode } from "openui-solid";
import { Show } from "solid-js";
import {
  CardBlockLayout,
  clickableCardProps,
} from "../../components/_shared/cards/CardBlockLayout.js";
import { CardIcon } from "../../components/_shared/cards/CardIcon.js";
import { getHeadingText, useCardItemAction } from "../cardActionUtils.js";
import { OverviewCardBlockSchema, type OverviewCardItemNode } from "./schema.js";

export * from "./schema.js";

export const OverviewCardBlock = defineComponent({
  name: "OverviewCardBlock",
  props: OverviewCardBlockSchema,
  description:
    "A grid or horizontal carousel of compact overview cards, each with a heading (icon/image/text) on top and an inline metric below; optionally clickable with a shared action.",
  component: (p) => {
    const items = () => p.props.items as OverviewCardItemNode[] | undefined;
    const { clickable, onItemClick } = useCardItemAction(
      items,
      () => p.props.action,
      (item, index) => {
        const { id, top, bottom } = item.props;
        const { title, subtitle } = getHeadingText(top);
        return {
          label: title ?? id ?? `Overview card ${index + 1}`,
          context: {
            itemIndex: index,
            itemId: id,
            itemTitle: title,
            itemSubtitle: subtitle,
            itemMetricValue: bottom?.props.value,
          },
        };
      },
    );

    return (
      <CardBlockLayout
        cardType="overview"
        items={items()}
        layout={p.props.layout}
        responsive={p.props.responsive}
        maxPerRow={3}
        gap={p.props.gap}
      >
        {(item, index) => (
          <div
            class={["oui-overview-card", { "oui-overview-card--clickable": clickable() }]}
            {...clickableCardProps(clickable, () => onItemClick(index))}
          >
            <div class="oui-overview-card__top">
              <div class="oui-overview-card__heading">
                <RenderNode value={item().props.top} />
              </div>
              <Show when={clickable()}>
                <CardIcon name="chevron-right" size={14} />
              </Show>
            </div>
            <Show when={item().props.bottom}>
              {(bottom) => (
                <div class="oui-overview-card__metric">
                  <RenderNode value={bottom()} />
                </div>
              )}
            </Show>
          </div>
        )}
      </CardBlockLayout>
    );
  },
});
