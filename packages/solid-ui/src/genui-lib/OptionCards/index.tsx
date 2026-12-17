import { defineComponent, RenderNode } from "openui-solid";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { Markdown } from "../../components/_shared/Markdown.js";
import { useSelectionField } from "../useSelectionField.js";
import { OptionCardsSchema, type OptionCardProps } from "./schema.js";

export * from "./schema.js";

/** An Image element carries a string `src`; anything else on top is treated as an icon. */
function isImageTopContent(topContent: unknown): boolean {
  const candidate = topContent as { type?: unknown; props?: { src?: unknown } } | null | undefined;
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    candidate.type === "element" &&
    typeof candidate.props?.src === "string"
  );
}

export const OptionCards = defineComponent({
  name: "OptionCards",
  props: OptionCardsSchema,
  description:
    "A form field of selectable cards (title, optional subtitle, optional icon or image) laid out in a responsive grid for choosing one or many options; the selection is stored under `name`.",
  component: (p) => {
    const { type, items, selection, toggle, aria, isStreaming } =
      useSelectionField<OptionCardProps>("OptionCards", "single", p);
    // A single choice is a radio group, a multiple one a set of toggle buttons.
    const single = () => type() === "single";
    const isSelected = (value: string) => selection().includes(value);
    // Roving tabindex: the selected card is the group's tab stop, else the first enabled card.
    const tabStop = createMemo(() => {
      const enabled = items().filter((item) => !item.props.disabled);
      return (enabled.find((item) => isSelected(item.props.value!)) ?? enabled[0])?.props.value;
    });

    // Arrow keys move to the next enabled card and choose it, as in a native radio group.
    const onKeyDown = (e: KeyboardEvent & { currentTarget: HTMLElement }) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!single() || !step) return;
      const cards = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:enabled')];
      const next =
        cards[
          (cards.indexOf(document.activeElement as HTMLElement) + step + cards.length) %
            cards.length
        ];
      if (!next) return;
      e.preventDefault();
      next.focus();
      next.click();
    };

    return (
      <div
        id={aria.id}
        class="oui-option-cards"
        role={single() ? "radiogroup" : "group"}
        aria-labelledby={aria.labelledBy}
        aria-label={aria.groupLabel()}
        aria-describedby={aria.describedBy()}
        aria-invalid={aria.invalid()}
        onKeyDown={onKeyDown}
      >
        <For each={items()} keyed={false}>
          {(item) => {
            const titleId = createUniqueId();
            const subtitleId = createUniqueId();
            const selected = () => isSelected(item().props.value!);
            const state = () => (selected() ? "true" : "false");
            return (
              <button
                type="button"
                class={["oui-option-card", { "oui-option-card--selected": selected() }]}
                role={single() ? "radio" : undefined}
                aria-checked={single() ? state() : undefined}
                aria-pressed={single() ? undefined : state()}
                aria-labelledby={titleId}
                aria-describedby={item().props.subtitle ? subtitleId : undefined}
                tabindex={single() ? (item().props.value === tabStop() ? 0 : -1) : undefined}
                disabled={isStreaming() || !!item().props.disabled}
                // Choosing the checked radio keeps it checked; only toggle buttons switch off.
                onClick={() => (single() && selected() ? undefined : toggle(item().props.value!))}
              >
                <Show when={item().props.topContent != null}>
                  <span
                    class={[
                      "oui-option-card__top",
                      isImageTopContent(item().props.topContent)
                        ? "oui-option-card__top--image"
                        : "oui-option-card__top--icon",
                    ]}
                  >
                    <RenderNode value={item().props.topContent} />
                  </span>
                </Show>
                <span class="oui-option-card__title" id={titleId}>
                  <Markdown inline text={item().props.title} />
                </span>
                <Show when={item().props.subtitle}>
                  <span class="oui-option-card__subtitle" id={subtitleId}>
                    <Markdown inline text={item().props.subtitle} />
                  </span>
                </Show>
              </button>
            );
          }}
        </For>
      </div>
    );
  },
});
