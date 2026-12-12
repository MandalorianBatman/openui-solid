import {
  defineComponent,
  parseStructuredRules,
  useFormValidation,
  useIsStreaming,
  useStateField,
} from "openui-solid";
import { createEffect, createMemo, For } from "solid-js";
import { useFieldAria } from "../fieldContext.js";
import { useFieldRules } from "../useFieldRules.js";
import { createSelectSchema, SelectItemSchema } from "./schema.js";

export { SelectItemSchema } from "./schema.js";

type SelectItemNode = { props: { value?: string; label?: string } };

export const SelectItem = defineComponent({
  name: "SelectItem",
  props: SelectItemSchema,
  description: "Option for Select",
  component: () => null,
});

export const Select = defineComponent({
  name: "Select",
  props: createSelectSchema(SelectItem),
  description: "",
  component: (p) => {
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const rules = createMemo(() => parseStructuredRules(p.props.rules));
    // Options stream in one by one; skip any whose value has not arrived yet.
    const items = createMemo(() =>
      ((p.props.items ?? []) as SelectItemNode[]).filter((item) => item?.props?.value),
    );
    const value = () => (field.value as string | undefined) ?? "";
    let select: HTMLSelectElement | undefined;

    // The <select>'s value follows the field, applied after its options are in the DOM (a
    // streamed default may name an option that has only just arrived).
    createEffect(
      () => [value(), items()] as const,
      ([current]) => {
        if (select && select.value !== current) select.value = current;
      },
    );

    const aria = useFieldAria(() => field.name, rules);

    useFieldRules(
      () => field.name,
      rules,
      () => field.value,
    );

    return (
      <select
        ref={(el) => (select = el)}
        id={field.name}
        aria-required={aria.required()}
        aria-invalid={aria.invalid()}
        aria-describedby={aria.describedBy()}
        name={field.name}
        class={["oui-input", "oui-select", `oui-select--${p.props.size ?? "medium"}`]}
        disabled={isStreaming()}
        onFocus={() => validation?.clearFieldError(field.name)}
        onChange={(e) => {
          const next = e.currentTarget.value;
          field.setValue(next);
          if (rules().length) validation?.validateField(field.name, next, rules());
        }}
      >
        <option value="" disabled>
          {p.props.placeholder || "Select..."}
        </option>
        <For each={items()} keyed={false}>
          {(item) => (
            <option value={item().props.value}>{item().props.label || item().props.value}</option>
          )}
        </For>
      </select>
    );
  },
});
