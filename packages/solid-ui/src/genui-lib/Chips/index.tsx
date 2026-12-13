import { defineComponent, RenderNode } from "openui-solid";
import { For, Show } from "solid-js";
import { useSelectionField } from "../useSelectionField.js";
import { ChipsSchema, type ChipItemProps } from "./schema.js";

export * from "./schema.js";

export const Chips = defineComponent({
  name: "Chips",
  props: ChipsSchema,
  description:
    "A form field of compact selectable chips for choosing one or many short options; the selection is stored under `name`.",
  component: (p) => {
    const { items, selection, toggle, aria, isStreaming } = useSelectionField<ChipItemProps>(
      "Chips",
      "multiple",
      p,
    );

    return (
      <div
        id={aria.id}
        class="oui-chips"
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
                "oui-chip",
                { "oui-chip--selected": selection().includes(item().props.value!) },
              ]}
              aria-pressed={selection().includes(item().props.value!) ? "true" : "false"}
              disabled={isStreaming() || !!item().props.disabled}
              onClick={() => toggle(item().props.value!)}
            >
              <Show when={item().props.icon}>
                <span class="oui-chip__icon">
                  <RenderNode value={item().props.icon} />
                </span>
              </Show>
              {item().props.label}
            </button>
          )}
        </For>
      </div>
    );
  },
});
