import {
  createFormValidation,
  defineComponent,
  FormNameContext,
  FormValidationContext,
  RenderNode,
} from "openui-solid";
import { FormSchema } from "./schema.js";

export { FormSchema } from "./schema.js";

export const Form = defineComponent({
  name: "Form",
  props: FormSchema,
  description: "Form container with fields and explicit action buttons",
  component: (p) => {
    const validation = createFormValidation();
    return (
      <FormValidationContext value={validation}>
        <FormNameContext value={() => p.props.name}>
          <div role="form" class="oui-form">
            <RenderNode value={p.props.fields} />
            <RenderNode value={p.props.buttons} />
          </div>
        </FormNameContext>
      </FormValidationContext>
    );
  },
});
