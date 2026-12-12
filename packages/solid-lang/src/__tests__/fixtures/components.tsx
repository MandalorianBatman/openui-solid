// Components shared by the renderer tests.
import * as z from "zod/v4";
import { defineComponent } from "../../library.js";
import { RenderNode } from "../../RenderNode.js";

/** A container that renders its children. */
export const Stack = defineComponent({
  name: "Stack",
  props: z.object({ children: z.array(z.any()) }),
  description: "Container",
  component: (p) => (
    <div data-kind="stack">
      <RenderNode value={p.props.children} />
    </div>
  ),
});

/** A paragraph of text. */
export const Text = defineComponent({
  name: "Text",
  props: z.object({ text: z.string() }),
  description: "Text",
  component: (p) => <p data-kind="text">{p.props.text}</p>,
});
