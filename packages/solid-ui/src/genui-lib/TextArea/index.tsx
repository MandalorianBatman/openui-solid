// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  parseStructuredRules,
  useFormValidation,
  useIsStreaming,
  useStateField,
} from "openui-solid";
import { createEffect, createMemo } from "solid-js";
import { TextAreaSchema } from "./schema";

export { TextAreaSchema } from "./schema";

export const TextArea = defineComponent({
  name: "TextArea",
  props: TextAreaSchema,
  description: "",
  component: (p) => {
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const rules = createMemo(() => parseStructuredRules(p.props.rules));

    // Register the field's rules with its Form once the answer is complete.
    createEffect(
      () => ({ streaming: isStreaming(), name: field.name, rules: rules() }),
      ({ streaming, name, rules }) => {
        if (streaming || rules.length === 0 || !validation) return;
        validation.registerField(name, rules, () => field.value);
        return () => validation.unregisterField(name);
      },
    );

    return (
      <textarea
        id={field.name}
        name={field.name}
        class="oui-input oui-textarea"
        placeholder={p.props.placeholder ?? ""}
        rows={p.props.rows || 3}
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
