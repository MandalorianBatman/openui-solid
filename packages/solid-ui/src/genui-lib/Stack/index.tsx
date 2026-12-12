import { defineComponent, RenderNode } from "openui-solid";
import { flexStyle } from "../../components/_shared/flex.js";
import { StackSchema } from "./schema.js";

export { StackSchema } from "./schema.js";

export const Stack = defineComponent({
  name: "Stack",
  props: StackSchema,
  description:
    'Flex container. direction: "row"|"column" (default "column"). gap: "none"|"xs"|"s"|"m"|"l"|"xl"|"2xl" (default "m"). align: "start"|"center"|"end"|"stretch"|"baseline". justify: "start"|"center"|"end"|"between"|"around"|"evenly".',
  component: (p) => (
    <div class="oui-stack" style={flexStyle(p.props)}>
      <RenderNode value={p.props.children} />
    </div>
  ),
});
