import { defineComponent, useFormName, useSetDefaultValue } from "openui-solid";
import { createMemo, For, Show } from "solid-js";
import { checkedByName, itemsWith } from "../selectionFieldUtils.js";
import { useFormField } from "../useFormField.js";
import { CheckBoxItemSchema, createCheckBoxGroupSchema } from "./schema.js";

export { CheckBoxItemSchema } from "./schema.js";

type CheckBoxItemNode = {
  props: { name?: string; label?: string; description?: string; defaultChecked?: boolean };
};

export const CheckBoxItem = defineComponent({
  name: "CheckBoxItem",
  props: CheckBoxItemSchema,
  description: "",
  component: () => null,
});

export const CheckBoxGroup = defineComponent({
  name: "CheckBoxGroup",
  props: createCheckBoxGroupSchema(CheckBoxItem),
  description: "",
  component: (p) => {
    const items = createMemo(() =>
      itemsWith<CheckBoxItemNode>(p.props.items, (props) => props.name),
    );
    // Until a value is stored, the group's value is its items' `defaultChecked` flags.
    const { field, aria, isStreaming, validate } = useFormField(p, () =>
      checkedByName(items(), undefined),
    );

    const aggregate = createMemo(() =>
      checkedByName(items(), field.value as Record<string, boolean> | undefined),
    );

    useSetDefaultValue({
      formName: useFormName(),
      componentType: "CheckBoxGroup",
      name: () => p.props.name,
      defaultValue: () =>
        items().some((item) => item.props.defaultChecked) ? aggregate() : undefined,
    });

    const toggle = (itemName: string, checked: boolean) => {
      const next = { ...aggregate(), [itemName]: checked };
      field.setValue(next);
      validate(next);
    };

    return (
      <Show when={items().length > 0}>
        <div
          id={aria.id}
          class="oui-choice-group"
          role="group"
          aria-labelledby={aria.labelledBy}
          aria-label={aria.groupLabel()}
          aria-describedby={aria.describedBy()}
          aria-invalid={aria.invalid()}
        >
          <For each={items()} keyed={false}>
            {(item) => (
              <label class="oui-choice">
                <input
                  type="checkbox"
                  class="oui-choice__checkbox"
                  name={item().props.name}
                  checked={aggregate()[item().props.name as string] ?? false}
                  disabled={isStreaming()}
                  onChange={(e) => toggle(item().props.name as string, e.currentTarget.checked)}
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
