// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  parseStructuredRules,
  useFormName,
  useFormValidation,
  useIsStreaming,
  useSetDefaultValue,
  useStateField,
} from "openui-solid";
import { createEffect, createMemo, For, Show } from "solid-js";
import { CheckBoxItemSchema, createCheckBoxGroupSchema } from "./schema";

export { CheckBoxItemSchema } from "./schema";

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

    // Aggregate: map of item name -> checked, falling back to each item's defaultChecked.
    const aggregate = createMemo(() => {
      const stored = field.value as Record<string, boolean> | undefined;
      const result: Record<string, boolean> = {};
      for (const item of items()) {
        const name = item.props.name as string;
        result[name] = stored?.[name] ?? item.props.defaultChecked ?? false;
      }
      return result;
    });

    useSetDefaultValue({
      formName: useFormName(),
      componentType: "CheckBoxGroup",
      name: () => p.props.name,
      defaultValue: () => (items().some((item) => item.props.defaultChecked) ? aggregate() : undefined),
    });

    createEffect(
      () => ({ streaming: isStreaming(), name: field.name, rules: rules() }),
      ({ streaming, name, rules }) => {
        if (streaming || rules.length === 0 || !validation) return;
        validation.registerField(name, rules, () => field.value ?? aggregate());
        return () => validation.unregisterField(name);
      },
    );

    const toggle = (itemName: string, checked: boolean) => {
      const next = { ...aggregate(), [itemName]: checked };
      field.setValue(next);
      if (rules().length) validation?.validateField(field.name, next, rules());
    };

    return (
      <Show when={items().length > 0}>
        <div class="oui-choice-group" role="group" aria-label={field.name}>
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
