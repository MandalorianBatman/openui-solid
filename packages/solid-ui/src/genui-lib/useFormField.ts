import {
  parseStructuredRules,
  useFormValidation,
  useIsStreaming,
  useStateField,
} from "openui-solid";
import { createMemo } from "solid-js";
import { useFieldAria } from "./fieldContext.js";
import { useFieldRules } from "./useFieldRules.js";

interface FormFieldProps {
  name: string;
  value?: unknown;
  rules?: Parameters<typeof parseStructuredRules>[0];
}

/**
 * The state every form input shares: its value (`field`), parsed `rules`, ARIA attributes, and
 * validation helpers. The rules are registered with the enclosing Form once the answer is
 * complete. `valueWhenUnset` is the value to validate while the field holds none (a default).
 *
 * ```tsx
 * component: (p) => {
 *   const { field, aria, isStreaming, clearError, validate } = useFormField(p);
 *   return (
 *     <input id={aria.id} name={field.name} disabled={isStreaming()} onFocus={clearError}
 *       value={String(field.value ?? "")} onBlur={(e) => validate(e.currentTarget.value)}
 *       onInput={(e) => field.setValue(e.currentTarget.value)} />
 *   );
 * }
 * ```
 */
export function useFormField(p: { props: FormFieldProps }, valueWhenUnset?: () => unknown) {
  const isStreaming = useIsStreaming();
  const validation = useFormValidation();
  const field = useStateField(
    () => p.props.name,
    () => p.props.value,
  );
  const rules = createMemo(() => parseStructuredRules(p.props.rules));
  const aria = useFieldAria(() => field.name, rules);

  useFieldRules(
    () => field.name,
    rules,
    () => field.value ?? valueWhenUnset?.(),
  );

  return {
    field,
    rules,
    aria,
    isStreaming,
    /** Validates `value` against the field's rules, if it has any. */
    validate: (value: unknown) => {
      if (rules().length) validation?.validateField(field.name, value, rules());
    },
    /** Drops the field's validation error, e.g. when the user comes back to fix it. */
    clearError: () => validation?.clearFieldError(field.name),
  };
}
