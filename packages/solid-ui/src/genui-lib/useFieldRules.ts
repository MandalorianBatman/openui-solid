import { useFormValidation, useIsStreaming, type ParsedRule } from "openui-solid";
import { createEffect, createMemo, type Accessor } from "solid-js";

/**
 * Registers a field's rules with its Form once the answer is complete, and unregisters them
 * when the field unmounts or its name or rules change. `getValue` reads the value to validate.
 */
export function useFieldRules(
  name: Accessor<string>,
  rules: Accessor<ParsedRule[]>,
  getValue: (name: string) => unknown,
): void {
  const isStreaming = useIsStreaming();
  const validation = useFormValidation();
  // Callers read the name from a state field that recomputes on every store write; the memo
  // keeps the effect below from re-registering unless the name itself changes.
  const fieldName = createMemo(name);
  createEffect(
    () => ({ streaming: isStreaming(), name: fieldName(), rules: rules() }),
    ({ streaming, name, rules }) => {
      if (streaming || rules.length === 0 || !validation) return;
      validation.registerField(name, rules, () => getValue(name));
      return () => validation.unregisterField(name);
    },
  );
}
