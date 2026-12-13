import type { SubComponentOf } from "openui-solid";
import { defineComponent, RenderNode } from "openui-solid";
import { For, Show } from "solid-js";
import {
  CardBlockLayout,
  clickableCardProps,
} from "../../components/_shared/cards/CardBlockLayout.js";
import { CardIcon } from "../../components/_shared/cards/CardIcon.js";
import { BoldText } from "../BoldText/index.js";
import { Button } from "../Button/index.js";
import { getHeadingText, getStringProp, useCardItemAction } from "../cardActionUtils.js";
import { AreaChartCondensed, BarChartCondensed, LineChartCondensed } from "../Charts/index.js";
import { EntityList } from "../EntityList/index.js";
import { ListBlock } from "../ListBlock/index.js";
import { TagBlock } from "../TagBlock/index.js";
import { Text } from "../Text/index.js";
import { CompositeCardBlockSchema, type CompositeCardItemProps } from "./schema.js";

export * from "./schema.js";

type CompositeCardItemElement = SubComponentOf<CompositeCardItemProps>;
type ElementNode = SubComponentOf<Record<string, unknown>>;

const COMPOSITE_CARD_CHART_HEIGHT = 180;

function isElementOf(node: unknown, typeNames: string[]): node is ElementNode {
  return (
    typeof node === "object" &&
    node !== null &&
    (node as { type?: string }).type === "element" &&
    typeNames.includes((node as { typeName?: string }).typeName ?? "")
  );
}

function withProps(node: ElementNode, overrides: Record<string, unknown>): ElementNode {
  return { ...node, props: { ...node.props, ...overrides } };
}

/** Composite cards keep text size, button size and chart height visually consistent. */
function sized(node: unknown, location: "body" | "footer"): unknown {
  if (location === "body" && isElementOf(node, [Text.name, BoldText.name])) {
    return withProps(node, { size: "xs" });
  }
  if (
    isElementOf(node, [AreaChartCondensed.name, BarChartCondensed.name, LineChartCondensed.name])
  ) {
    return withProps(node, { height: COMPOSITE_CARD_CHART_HEIGHT });
  }
  if (isElementOf(node, [ListBlock.name])) return withProps(node, { size: "small" });
  if (isElementOf(node, [EntityList.name])) {
    return withProps(node, { size: "small", header: undefined, footer: undefined });
  }
  if (isElementOf(node, [TagBlock.name])) return withProps(node, { size: "sm" });
  if (isElementOf(node, [Button.name])) return withProps(node, { size: "small" });
  return node;
}

function getCompositeHeaderText(item: CompositeCardItemElement) {
  const header = item.props.header;
  return {
    ...getHeadingText(header),
    imageAlt: getStringProp(header, "alt"),
  };
}

export const CompositeCardBlock = defineComponent({
  name: "CompositeCardBlock",
  props: CompositeCardBlockSchema,
  description:
    "A two-per-row grid or carousel of rich cards, each with an optional header, stacked body content (text, metrics, charts, lists, tags) and a price/button footer; an optional action makes every card clickable.",
  component: (p) => {
    const items = () => p.props.items as CompositeCardItemElement[] | undefined;
    const { clickable, onItemClick } = useCardItemAction(
      items,
      () => p.props.action,
      (item, index) => {
        const { title, subtitle, imageAlt } = getCompositeHeaderText(item);
        const { id, body, footer } = item.props;
        const priceProps = footer?.price?.props as Record<string, unknown> | undefined;
        return {
          label: title || imageAlt || id || `Composite card ${index + 1}`,
          context: {
            itemIndex: index,
            itemId: id,
            itemHeaderTitle: title,
            itemHeaderSubtitle: subtitle,
            itemHeaderAlt: imageAlt,
            itemBodyCount: Array.isArray(body) ? body.length : 0,
            itemFooterPrice: priceProps?.["value"],
            itemFooterButtonLabel: footer?.button?.props.label,
          },
        };
      },
    );

    return (
      <CardBlockLayout
        cardType="composite"
        items={items()}
        layout={p.props.layout}
        responsive={p.props.responsive}
        maxPerRow={2}
        gap={p.props.gap}
      >
        {(item, index) => {
          const body = () => (Array.isArray(item().props.body) ? item().props.body : []);
          const footer = () => item().props.footer;
          return (
            <div
              class={[
                "oui-composite-card",
                clickable() ? "oui-composite-card--clickable" : "oui-composite-card--static",
              ]}
              {...clickableCardProps(clickable, () => onItemClick(index), {
                ignoreInnerControls: true,
              })}
            >
              <Show when={item().props.header}>
                {(header) => (
                  <div class="oui-composite-card__header">
                    <RenderNode value={header()} />
                  </div>
                )}
              </Show>
              <Show when={body().length > 0}>
                <div class="oui-composite-card__body">
                  <For each={body()} keyed={false}>
                    {(node) => <RenderNode value={sized(node(), "body")} />}
                  </For>
                </div>
              </Show>
              <Show when={footer()?.price || footer()?.button}>
                <div class="oui-composite-card__footer">
                  <Show when={footer()?.price}>
                    {(price) => <RenderNode value={sized(price(), "footer")} />}
                  </Show>
                  <Show when={footer()?.button}>
                    {(button) => <RenderNode value={sized(button(), "footer")} />}
                  </Show>
                </div>
              </Show>
              <Show when={clickable()}>
                <span class="oui-composite-card__chevron">
                  <CardIcon name="chevron-right" size={16} />
                </span>
              </Show>
            </div>
          );
        }}
      </CardBlockLayout>
    );
  },
});
