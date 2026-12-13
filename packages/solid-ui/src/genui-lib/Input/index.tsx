import { defineComponent } from "openui-solid";
import { useFormField } from "../useFormField.js";
import { InputSchema } from "./schema.js";

export { InputSchema } from "./schema.js";

export const Input = defineComponent({
  name: "Input",
  props: InputSchema,
  description: "",
  component: (p) => {
    const { field, aria, isStreaming, validate, clearError } = useFormField(p);

    return (
      <input
        id={aria.id}
        aria-required={aria.required()}
        aria-invalid={aria.invalid()}
        aria-describedby={aria.describedBy()}
        name={field.name}
        class="oui-input"
        type={p.props.type ?? "text"}
        placeholder={p.props.placeholder ?? ""}
        value={(field.value as string | undefined) ?? ""}
        disabled={isStreaming()}
        onFocus={clearError}
        onInput={(e) => {
          field.setValue(e.currentTarget.value);
          clearError();
        }}
        onBlur={(e) => validate(e.currentTarget.value)}
      />
    );
  },
});
