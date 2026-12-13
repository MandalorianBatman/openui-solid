import { defineComponent } from "openui-solid";
import { createEffect, createMemo, For } from "solid-js";
import { itemsWith } from "../selectionFieldUtils.js";
import { useFormField } from "../useFormField.js";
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
    const { field, aria, isStreaming, validate, clearError } = useFormField(p);
    // Options stream in one by one; skip any whose value has not arrived yet.
    const items = createMemo(() =>
      itemsWith<SelectItemNode>(p.props.items, (props) => props.value),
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

    return (
      <select
        ref={(el) => (select = el)}
        id={aria.id}
        aria-required={aria.required()}
        aria-invalid={aria.invalid()}
        aria-describedby={aria.describedBy()}
        name={field.name}
        class={["oui-input", "oui-select", `oui-select--${p.props.size ?? "medium"}`]}
        disabled={isStreaming()}
        onFocus={clearError}
        onChange={(e) => {
          const next = e.currentTarget.value;
          field.setValue(next);
          validate(next);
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
