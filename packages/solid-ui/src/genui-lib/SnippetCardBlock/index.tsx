// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent, RenderNode, useFormName, useIsStreaming, useTriggerAction } from "openui-solid";
import { CardBlockLayout, cardKeyDown } from "../../shared/CardBlockLayout";
import { CardIcon } from "../../shared/CardIcon";
import { getStringProp, withItemContext } from "../cardActionUtils";
import { SnippetCardBlockSchema, type SnippetCardItemNode } from "./schema";

export * from "./schema";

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
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const clickable = () => Boolean(p.props.action) && !isStreaming();

    const onItemClick = (index: number) => {
      const item = (p.props.items as SnippetCardItemNode[] | undefined)?.[index];
      if (!item || !p.props.action || isStreaming()) return;
      const { id, lhs, rhs } = item.props;
      triggerAction(
        getStringProp(lhs, "title") ?? id ?? `Snippet card ${index + 1}`,
        formName(),
        withItemContext(p.props.action, {
          itemIndex: index,
          itemId: id,
          itemTitle: getStringProp(lhs, "title"),
          itemSubtitle: getStringProp(lhs, "subtitle"),
          itemValue: getStringProp(rhs, "value"),
        }),
      );
    };

    return (
      <CardBlockLayout
        cardType="snippet"
        items={p.props.items as SnippetCardItemNode[] | undefined}
        responsive={p.props.responsive}
        maxPerRow={2}
        gap={p.props.gap}
      >
        {(item, index) => (
          <div
            class={["oui-value-card", clickable() ? "oui-value-card--clickable" : "oui-value-card--static"]}
            role={clickable() ? "button" : undefined}
            tabindex={clickable() ? 0 : undefined}
            onClick={() => clickable() && onItemClick(index)}
            onKeyDown={(e) => clickable() && cardKeyDown(() => onItemClick(index))(e)}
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
              {item().props.rhs ? (
                <RenderNode value={compact(item().props.rhs)} />
              ) : clickable() ? (
                <CardIcon name="chevron-right" size={14} />
              ) : null}
            </div>
          </div>
        )}
      </CardBlockLayout>
    );
  },
});
