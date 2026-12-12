import {
  defineComponent,
  parseStructuredRules,
  useFormName,
  useFormValidation,
  useIsStreaming,
  useSetDefaultValue,
  useStateField,
} from "openui-solid";
import { createMemo, For, Show } from "solid-js";
import { useFieldAria } from "../fieldContext.js";
import { checkedByName } from "../selectionFieldUtils.js";
import { useFieldRules } from "../useFieldRules.js";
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
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const rules = createMemo(() => parseStructuredRules(p.props.rules));
    const items = createMemo(() =>
      ((p.props.items ?? []) as CheckBoxItemNode[]).filter((item) => item?.props?.name),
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

    const aria = useFieldAria(() => field.name, rules);

    useFieldRules(
      () => field.name,
      rules,
      () => field.value ?? aggregate(),
    );

    const toggle = (itemName: string, checked: boolean) => {
      const next = { ...aggregate(), [itemName]: checked };
      field.setValue(next);
      if (rules().length) validation?.validateField(field.name, next, rules());
    };

    return (
      <Show when={items().length > 0}>
        <div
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
