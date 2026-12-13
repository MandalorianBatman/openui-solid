import { defineComponent, reactive, useFormName, useSetDefaultValue } from "openui-solid";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { z } from "zod/v4";
import { rulesSchema } from "../rules.js";
import { itemsWith } from "../selectionFieldUtils.js";
import { useFormField } from "../useFormField.js";
import { RadioItemSchema } from "./schema.js";

export { RadioItemSchema } from "./schema.js";

type RadioItemNode = { props: { value?: string; label?: string; description?: string } };

export const RadioItem = defineComponent({
  name: "RadioItem",
  props: RadioItemSchema,
  description: "",
  component: () => null,
});

export const RadioGroup = defineComponent({
  name: "RadioGroup",
  props: z.object({
    name: z.string(),
    items: z.array(RadioItem.ref),
    defaultValue: z.string().optional(),
    rules: rulesSchema,
    value: reactive(z.string().optional()),
  }),
  description: "",
  component: (p) => {
    const { field, aria, isStreaming, validate } = useFormField(p, () => p.props.defaultValue);
    const items = createMemo(() => itemsWith<RadioItemNode>(p.props.items, (props) => props.value));
    const selected = () => (field.value as string | undefined) ?? p.props.defaultValue ?? "";

    useSetDefaultValue({
      formName: useFormName(),
      componentType: "RadioGroup",
      name: () => p.props.name,
      defaultValue: () => p.props.defaultValue,
    });

    // Radios sharing a `name` form one native group; the field name is already taken by the state.
    const radioName = createUniqueId();

    return (
      <Show when={items().length > 0}>
        <div
          id={aria.id}
          class="oui-choice-group"
          role="radiogroup"
          aria-labelledby={aria.labelledBy}
          aria-label={aria.groupLabel()}
          aria-describedby={aria.describedBy()}
          aria-required={aria.required()}
          aria-invalid={aria.invalid()}
        >
          <For each={items()} keyed={false}>
            {(item) => (
              <label class="oui-choice">
                <input
                  type="radio"
                  class="oui-choice__radio"
                  name={radioName}
                  value={item().props.value}
                  checked={selected() === item().props.value}
                  disabled={isStreaming()}
                  onChange={() => {
                    const next = item().props.value as string;
                    field.setValue(next);
                    validate(next);
                  }}
                />
                <span class="oui-choice__text">
                  <span class="oui-choice__label">{item().props.label}</span>
                  <Show when={item().props.description}>
                    <span class="oui-choice__description">{item().props.description}</span>
                  </Show>
                </span>
              </label>
            )}
          </For>
        </div>
      </Show>
    );
  },
});
