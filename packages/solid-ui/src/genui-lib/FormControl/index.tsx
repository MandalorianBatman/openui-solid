import { defineComponent, isElementNode, RenderNode, useFormValidation } from "openui-solid";
import { createMemo, createUniqueId, Show } from "solid-js";
import { FieldContext } from "../fieldContext.js";
import { FormControlSchema } from "./schema.js";

export { FormControlSchema } from "./schema.js";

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
      const raw = inputProps(p.props.input)?.["name"] as unknown;
      // A bound name arrives as a state field ({ name, value }); a plain one as a string.
      return typeof raw === "object" && raw !== null && "name" in raw
        ? String((raw as { name: unknown }).name)
        : (raw as string | undefined);
    });
    const required = () =>
      (inputProps(p.props.input)?.["rules"] as { required?: boolean } | undefined)?.required ===
      true;
    const error = () => {
      const name = fieldName();
      return name ? validation?.errors[name] : undefined;
    };
    const controlId = createUniqueId();
    const labelId = createUniqueId();
    const hintId = createUniqueId();
    const describedBy = () => (error() || p.props.hint ? hintId : undefined);

    return (
      <div class="oui-field">
        <label class="oui-field__label" id={labelId} for={controlId}>
          {p.props.label}
          <Show when={required()}>
            <span class="oui-field__required" aria-hidden="true">
              *
            </span>
          </Show>
        </label>
        <FieldContext value={{ controlId, labelId, describedBy }}>
          <RenderNode value={p.props.input} />
        </FieldContext>
        <Show
          when={error()}
          fallback={
            <Show when={p.props.hint}>
              <p class="oui-field__hint" id={hintId}>
                {p.props.hint}
              </p>
            </Show>
          }
        >
          {(message) => (
            <p class="oui-field__hint oui-field__hint--error" id={hintId} role="alert">
              {message()}
            </p>
          )}
        </Show>
      </div>
    );
  },
});
