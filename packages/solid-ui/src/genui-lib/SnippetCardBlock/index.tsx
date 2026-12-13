import { defineComponent, RenderNode } from "openui-solid";
import { Show } from "solid-js";
import {
  CardBlockLayout,
  clickableCardProps,
} from "../../components/_shared/cards/CardBlockLayout.js";
import { CardIcon } from "../../components/_shared/cards/CardIcon.js";
import { getStringProp, useCardItemAction } from "../cardActionUtils.js";
import { SnippetCardBlockSchema, type SnippetCardItemNode } from "./schema.js";

export * from "./schema.js";

/** The value slot is drawn at the compact "xs" size, whatever size the model gave it. */
function compact(node: unknown): unknown {
  if (typeof node !== "object" || node === null || !("props" in node)) return node;
  const element = node as { props: Record<string, unknown> };
  return { ...element, props: { ...element.props, size: "xs" } };
}

const tooltip = (heading: string | undefined, content: string | undefined) =>
  [heading, content].filter(Boolean).join(" - ") || undefined;

export const SnippetCardBlock = defineComponent({
  name: "SnippetCardBlock",
  props: SnippetCardBlockSchema,
  description:
    "A responsive grid of compact label/value cards (2 per row) for showing several short facts side by side; optionally clickable with a shared action.",
  component: (p) => {
    const items = () => p.props.items as SnippetCardItemNode[] | undefined;
    const { clickable, onItemClick } = useCardItemAction(
      items,
      () => p.props.action,
      (item, index) => {
        const { id, lhs, rhs } = item.props;
        return {
          label: getStringProp(lhs, "title") ?? id ?? `Snippet card ${index + 1}`,
          context: {
            itemIndex: index,
            itemId: id,
            itemTitle: getStringProp(lhs, "title"),
            itemSubtitle: getStringProp(lhs, "subtitle"),
            itemValue: getStringProp(rhs, "value"),
          },
        };
      },
    );

    return (
      <CardBlockLayout
        cardType="snippet"
        items={items()}
        responsive={p.props.responsive}
        maxPerRow={2}
        gap={p.props.gap}
      >
        {(item, index) => (
          <div
            class={[
              "oui-value-card",
              clickable() ? "oui-value-card--clickable" : "oui-value-card--static",
            ]}
            {...clickableCardProps(clickable, () => onItemClick(index))}
          >
            <div
              class="oui-value-card__lhs"
              title={tooltip(
                getStringProp(item().props.lhs, "title"),
                getStringProp(item().props.lhs, "subtitle"),
              )}
            >
              <RenderNode value={item().props.lhs} />
            </div>
            <div
              class="oui-value-card__rhs"
              title={tooltip(
                getStringProp(item().props.rhs, "value"),
                getStringProp(item().props.rhs, "subtext"),
              )}
            >
              <Show
                when={item().props.rhs}
                fallback={
                  <Show when={clickable()}>
                    <CardIcon name="chevron-right" size={14} />
                  </Show>
                }
              >
                {(rhs) => <RenderNode value={compact(rhs())} />}
              </Show>
            </div>
          </div>
        )}
      </CardBlockLayout>
    );
  },
});
