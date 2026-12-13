import {
  createFieldValidator,
  type FieldErrors,
  type FieldValidator,
} from "@openuidev/lang-core/runtime";
import { createContext, createSignal, createStore, useContext } from "solid-js";

// ─── Form validation context ───

export interface FormValidationContextValue extends FieldValidator {
  /** The current field errors by name. Reading a key in JSX tracks that key alone. */
  readonly errors: FieldErrors;
}

/**
 * lang-core's field validator with its errors in a Solid store. Create one in a Form component
 * and provide it to the fields:
 *
 * ```tsx
 * const validation = createFormValidation();
 * <FormValidationContext value={validation}>...</FormValidationContext>
 * ```
 */
export function createFormValidation(): FormValidationContextValue {
  // Fields validate from event handlers, but also from effects (a form re-validating after a
  // default lands), so the signal may be written from owned scope.
  const [record, setRecord] = createSignal<FieldErrors>({}, { ownedWrite: true });
  // The validator reads the latest written record, which Solid only shows after its flush.
  let latest: FieldErrors = {};

  const validator = createFieldValidator({
    get: () => latest,
    update: (next) => {
      const value = typeof next === "function" ? next(latest) : next;
      if (value === latest) return;
      latest = value;
      setRecord(value);
    },
  });

  // Reconciled from each record: one field's error changing re-runs only that field's readers.
  const [errors] = createStore(() => record());

  return { ...validator, getFieldError: (name) => errors[name], errors };
}

/** Provided by a Form component; `null` outside one. */
export const FormValidationContext = createContext<FormValidationContextValue | null>(null);

/** The nearest Form's validation, or `null` outside a Form. */
export function useFormValidation(): FormValidationContextValue | null {
  return useContext(FormValidationContext);
}
