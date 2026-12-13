import { defineComponent } from "openui-solid";
import { useFormField } from "../useFormField.js";
import { TextAreaSchema } from "./schema.js";

export { TextAreaSchema } from "./schema.js";

export const TextArea = defineComponent({
  name: "TextArea",
  props: TextAreaSchema,
  description: "",
  component: (p) => {
    const { field, rules, aria, isStreaming, validate, clearError } = useFormField(p);

    return (
      <textarea
        id={aria.id}
        aria-required={aria.required()}
        aria-invalid={aria.invalid()}
        aria-describedby={aria.describedBy()}
        name={field.name}
        class="oui-input oui-textarea"
        placeholder={p.props.placeholder ?? ""}
        rows={p.props.rows || 3}
        value={(field.value as string | undefined) ?? ""}
        disabled={isStreaming()}
        onFocus={clearError}
        onInput={(e) => {
          field.setValue(e.currentTarget.value);
          if (rules().length) clearError();
        }}
        onBlur={(e) => validate(e.currentTarget.value)}
      />
    );
  },
});
