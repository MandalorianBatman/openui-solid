import {
  defineComponent,
  parseStructuredRules,
  useFormValidation,
  useIsStreaming,
  useStateField,
} from "openui-solid";
import { createMemo } from "solid-js";
import { useFieldAria } from "../fieldContext.js";
import { useFieldRules } from "../useFieldRules.js";
import { InputSchema } from "./schema.js";

export { InputSchema } from "./schema.js";

export const Input = defineComponent({
  name: "Input",
  props: InputSchema,
  description: "",
  component: (p) => {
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
      () => field.value,
    );

    return (
      <input
        id={field.name}
        aria-required={aria.required()}
        aria-invalid={aria.invalid()}
        aria-describedby={aria.describedBy()}
        name={field.name}
        class="oui-input"
        type={p.props.type ?? "text"}
        placeholder={p.props.placeholder ?? ""}
        value={(field.value as string | undefined) ?? ""}
        disabled={isStreaming()}
        onFocus={() => validation?.clearFieldError(field.name)}
        onInput={(e) => {
          field.setValue(e.currentTarget.value);
          if (rules().length) validation?.clearFieldError(field.name);
        }}
        onBlur={(e) => {
          if (rules().length) validation?.validateField(field.name, e.currentTarget.value, rules());
        }}
      />
    );
  },
});
