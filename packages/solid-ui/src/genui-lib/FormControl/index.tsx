// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent, isElementNode, RenderNode, useFormValidation } from "openui-solid";
import { createMemo, Show } from "solid-js";
import { FormControlSchema } from "./schema";

export { FormControlSchema } from "./schema";

/** The input element's props, when the input has arrived. */
function inputProps(input: unknown): Record<string, unknown> | undefined {
  return isElementNode(input) ? input.props : undefined;
}

export const FormControl = defineComponent({
  name: "FormControl",
  props: FormControlSchema,
  description: "Field with label, input component, and optional hint text",
  component: (p) => {
    const validation = useFormValidation();
    const fieldName = createMemo(() => {
      const raw = inputProps(p.props.input)?.name as unknown;
      // A bound name arrives as a state field ({ name, value }); a plain one as a string.
      return typeof raw === "object" && raw !== null && "name" in raw
        ? String((raw as { name: unknown }).name)
        : (raw as string | undefined);
    });
    const required = () =>
      (inputProps(p.props.input)?.rules as { required?: boolean } | undefined)?.required === true;
    const error = () => {
      const name = fieldName();
      return name ? validation?.errors[name] : undefined;
    };

    return (
      <div class="oui-field">
        <label class="oui-field__label" for={fieldName()}>
          {p.props.label}
          <Show when={required()}>
            <span class="oui-field__required" aria-hidden="true">
              *
            </span>
          </Show>
        </label>
        <RenderNode value={p.props.input} />
        <Show
          when={error()}
          fallback={
            <Show when={p.props.hint}>
              <p class="oui-field__hint">{p.props.hint}</p>
            </Show>
          }
        >
          {(message) => (
            <p class="oui-field__hint oui-field__hint--error" role="alert">
              {message()}
            </p>
          )}
        </Show>
      </div>
    );
  },
});
