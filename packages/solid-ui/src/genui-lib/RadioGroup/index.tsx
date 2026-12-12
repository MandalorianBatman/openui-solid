import {
  defineComponent,
  parseStructuredRules,
  reactive,
  useFormName,
  useFormValidation,
  useIsStreaming,
  useSetDefaultValue,
  useStateField,
} from "openui-solid";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { z } from "zod/v4";
import { useFieldAria } from "../fieldContext.js";
import { rulesSchema } from "../rules.js";
import { useFieldRules } from "../useFieldRules.js";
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
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const rules = createMemo(() => parseStructuredRules(p.props.rules));
    const items = createMemo(() =>
      ((p.props.items ?? []) as RadioItemNode[]).filter((item) => item?.props?.value),
    );
    const selected = () => (field.value as string | undefined) ?? p.props.defaultValue ?? "";

    useSetDefaultValue({
      formName: useFormName(),
      componentType: "RadioGroup",
      name: () => p.props.name,
      defaultValue: () => p.props.defaultValue,
    });

    const aria = useFieldAria(() => field.name, rules);

    useFieldRules(
      () => field.name,
      rules,
      () => field.value ?? p.props.defaultValue,
    );

    const group = createUniqueId();

    return (
      <Show when={items().length > 0}>
        <div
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
                  name={group}
                  value={item().props.value}
                  checked={selected() === item().props.value}
                  disabled={isStreaming()}
                  onChange={() => {
                    const next = item().props.value as string;
                    field.setValue(next);
                    if (rules().length) validation?.validateField(field.name, next, rules());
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
