import { useFormValidation, type ParsedRule } from "openui-solid";
import { createContext, useContext, type Accessor } from "solid-js";

/** What a FormControl tells the input it wraps, so the input can point at its label and hint. */
export interface FieldContextValue {
  /** The id of the FormControl's visible label. */
  labelId: string;
  /** The id of the hint or error text, while one is shown. */
  describedBy: Accessor<string | undefined>;
}

/** Set by FormControl; `null` when a field renders outside one. */
export const FieldContext = createContext<FieldContextValue | null>(null);

/**
 * ARIA attributes for a form field: its required and invalid state, the hint or error that
 * describes it, and (for a group of inputs) the label that names it. Outside a FormControl a
 * group falls back to its field name as the accessible name.
 */
export function useFieldAria(name: Accessor<string | undefined>, rules: Accessor<ParsedRule[]>) {
  const control = useContext(FieldContext);
  const validation = useFormValidation();
  return {
    required: () =>
      rules().some((rule) => rule.type === "required") ? ("true" as const) : undefined,
    invalid: () => {
      const field = name();
      return field && validation?.errors[field] ? ("true" as const) : undefined;
    },
    describedBy: () => control?.describedBy(),
    labelledBy: control?.labelId,
    groupLabel: () => (control ? undefined : name()),
  };
}
