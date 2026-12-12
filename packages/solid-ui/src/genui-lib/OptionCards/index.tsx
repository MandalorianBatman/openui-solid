import { defineComponent, RenderNode } from "openui-solid";
import { For, Show } from "solid-js";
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
    const { items, selection, toggle, aria, isStreaming } = useSelectionField<OptionCardProps>(
      "OptionCards",
      "single",
      p,
    );

    return (
      <div
        class="oui-option-cards"
        role="group"
        aria-labelledby={aria.labelledBy}
        aria-label={aria.groupLabel()}
        aria-describedby={aria.describedBy()}
        aria-invalid={aria.invalid()}
      >
        <For each={items()} keyed={false}>
          {(item) => (
            <button
              type="button"
              class={[
                "oui-option-card",
                { "oui-option-card--selected": selection().includes(item().props.value!) },
              ]}
              aria-pressed={selection().includes(item().props.value!) ? "true" : "false"}
              disabled={isStreaming() || !!item().props.disabled}
              onClick={() => toggle(item().props.value!)}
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
              <span class="oui-option-card__title">{item().props.title}</span>
              <Show when={item().props.subtitle}>
                <span class="oui-option-card__subtitle">{item().props.subtitle}</span>
              </Show>
            </button>
          )}
        </For>
      </div>
    );
  },
});
