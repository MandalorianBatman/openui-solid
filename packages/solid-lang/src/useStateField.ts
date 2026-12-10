import {
  resolveStateField,
  type InferStateFieldValue,
  type StateField,
} from "@openuidev/lang-core";
import { createMemo, type Accessor } from "solid-js";
import { useFormName, useOpenUI } from "./context.js";

/**
 * A component's field. When `value` is a reactive binding (a prop whose schema is wrapped in
 * `reactive()` and the model wrote `$name`), the field reads and writes that `$variable`;
 * otherwise it is a form field under the enclosing Form.
 *
 * ```tsx
 * const field = useStateField(() => p.props.name, () => p.props.value);
 * <input value={field.value ?? ""} onInput={(e) => field.setValue(e.currentTarget.value)} />
 * ```
 *
 * The returned object's members are live: reading them in JSX, a memo or an effect tracks the
 * store, query results and the arguments.
 */
export function useStateField<T = unknown>(
  name: string | Accessor<string>,
  value?: Accessor<T>,
): StateField<InferStateFieldValue<T>> {
  const ctx = useOpenUI();
  const formName = useFormName();

  const field = createMemo(() => {
    // A bound field reads the store, and its expression may read query results: follow both.
    ctx.epoch();
    const form = formName();
    return resolveStateField<InferStateFieldValue<T>>(
      typeof name === "function" ? name() : name,
      value?.(),
      ctx.store,
      ctx.evaluationContext,
      (fieldName) => ctx.getFieldValue(form, fieldName),
      (fieldName, next) => ctx.setFieldValue(form, undefined, fieldName, next),
    );
  });

  return {
    get name() {
      return field().name;
    },
    get value() {
      return field().value;
    },
    get isReactive() {
      return field().isReactive;
    },
    setValue: (next) => field().setValue(next),
  };
}
