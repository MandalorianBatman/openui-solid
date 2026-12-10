// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import type { SubComponentOf } from "openui-solid";
import { defineComponent, RenderNode, useFormName, useIsStreaming, useTriggerAction } from "openui-solid";
import { For } from "solid-js";
import { CardBlockLayout, cardKeyDown, isInnerControl } from "../../shared/CardBlockLayout";
import { CardIcon } from "../../shared/CardIcon";
import { BoldText } from "../BoldText";
import { Button } from "../Button";
import { withItemContext } from "../cardActionUtils";
import { AreaChartCondensed, BarChartCondensed, LineChartCondensed } from "../Charts";
import { EntityList } from "../EntityList";
import { ListBlock } from "../ListBlock";
import { MetricIndicatorInline, MetricIndicatorWithStrikethrough } from "../MetricIndicator";
import { TagBlock } from "../TagBlock";
import { Text } from "../Text";
import { CompositeCardBlockSchema, type CompositeCardItemProps } from "./schema";

export * from "./schema";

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
  if (isElementOf(node, [AreaChartCondensed.name, BarChartCondensed.name, LineChartCondensed.name])) {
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
  const headerProps = item.props.header?.props as Record<string, unknown> | undefined;
  if (!headerProps) return {};
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = headerProps[key];
      if (typeof value === "string") return value;
    }
    return undefined;
  };
  return {
    title: pick("title", "value"),
    subtitle: pick("subtitle", "subtext"),
    imageAlt: pick("alt"),
  };
}

export const CompositeCardBlock = defineComponent({
  name: "CompositeCardBlock",
  props: CompositeCardBlockSchema,
  description:
    "A two-per-row grid or carousel of rich cards, each with an optional header, stacked body content (text, metrics, charts, lists, tags) and a price/button footer; an optional action makes every card clickable.",
  component: (p) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const clickable = () => Boolean(p.props.action) && !isStreaming();

    const onItemClick = (index: number) => {
      const item = (p.props.items as CompositeCardItemElement[] | undefined)?.[index];
      if (!item || !p.props.action || isStreaming()) return;
      const { title, subtitle, imageAlt } = getCompositeHeaderText(item);
      const { id, body, footer } = item.props;
      const priceProps = footer?.price?.props as Record<string, unknown> | undefined;
      triggerAction(
        title || imageAlt || id || `Composite card ${index + 1}`,
        formName(),
        withItemContext(p.props.action, {
          itemIndex: index,
          itemId: id,
          itemHeaderTitle: title,
          itemHeaderSubtitle: subtitle,
          itemHeaderAlt: imageAlt,
          itemBodyCount: Array.isArray(body) ? body.length : 0,
          itemFooterPrice: priceProps && "value" in priceProps ? priceProps["value"] : undefined,
          itemFooterButtonLabel: footer?.button?.props.label,
        }),
      );
    };

    return (
      <CardBlockLayout
        cardType="composite"
        items={p.props.items as CompositeCardItemElement[] | undefined}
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
              role={clickable() ? "button" : undefined}
              tabindex={clickable() ? 0 : undefined}
              onClick={(e) => {
                if (clickable() && !isInnerControl(e)) onItemClick(index);
              }}
              onKeyDown={(e) => clickable() && cardKeyDown(() => onItemClick(index))(e)}
            >
              {item().props.header ? (
                <div class="oui-composite-card__header">
                  <RenderNode value={item().props.header} />
                </div>
              ) : null}
              {body().length > 0 ? (
                <div class="oui-composite-card__body">
                  <For each={body()} keyed={false}>
                    {(node) => <RenderNode value={sized(node(), "body")} />}
                  </For>
                </div>
              ) : null}
              {footer()?.price || footer()?.button ? (
                <div class="oui-composite-card__footer">
                  {footer()?.price ? <RenderNode value={sized(footer()?.price, "footer")} /> : null}
                  {footer()?.button ? <RenderNode value={sized(footer()?.button, "footer")} /> : null}
                </div>
              ) : null}
              {clickable() ? (
                <span class="oui-composite-card__chevron">
                  <CardIcon name="chevron-right" size={16} />
                </span>
              ) : null}
            </div>
          );
        }}
      </CardBlockLayout>
    );
  },
});
