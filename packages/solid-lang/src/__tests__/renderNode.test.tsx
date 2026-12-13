// The three ways to draw a child slot, measured by how often a streamed answer mounts its leaves.
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { RenderNode } from "../RenderNode.js";
import { mount } from "./fixtures/render.js";

let leafMounts = 0;
const Leaf = defineComponent({
  name: "Leaf",
  props: z.object({ t: z.string() }),
  description: "Leaf",
  component: (p) => {
    leafMounts++;
    return <i>{p.props.t}</i>;
  },
});

// A schema object per component: the library tells components apart by their schema.
const children = () => z.object({ children: z.array(z.any()) });
const JsxStack = defineComponent({
  name: "JsxStack",
  props: children(),
  description: "Children through <RenderNode>",
  component: (p) => (
    <div>
      <RenderNode value={p.props.children} />
    </div>
  ),
});
const AccessorStack = defineComponent({
  name: "AccessorStack",
  props: children(),
  description: "Children through renderNode(accessor)",
  component: (p) => <div>{p.renderNode(() => p.props.children)}</div>,
});
const ValueStack = defineComponent({
  name: "ValueStack",
  props: children(),
  description: "Children through renderNode(value)",
  component: (p) => <div>{p.renderNode(p.props.children)}</div>,
});

const components = [Leaf, JsxStack, AccessorStack, ValueStack];
const ids = Array.from({ length: 10 }, (_, i) => `l${i}`);

/** Streams ten leaves under `root` one character at a time; returns the leaf mounts and text. */
function streamLeaves(root: string) {
  const library = createLibrary({ components, root });
  const answer =
    `root = ${root}([${ids.join(", ")}])\n` +
    ids.map((id) => `${id} = Leaf("text of ${id}")\n`).join("");
  const [response, setResponse] = createSignal("");
  const [streaming, setStreaming] = createSignal(true);
  leafMounts = 0;
  const container = mount(() => (
    <Renderer response={response()} isStreaming={streaming()} library={library} />
  ));
  flush();
  for (let i = 1; i <= answer.length; i++) {
    setResponse(answer.slice(0, i));
    flush();
  }
  setStreaming(false);
  flush();
  return { mounts: leafMounts, text: container.textContent };
}

describe("drawing a child slot while the answer streams", () => {
  const all = ids.map((id) => `text of ${id}`).join("");

  it("<RenderNode value> mounts each leaf once", () => {
    expect(streamLeaves("JsxStack")).toEqual({ mounts: 10, text: all });
  });

  it("renderNode(accessor) mounts each leaf once", () => {
    expect(streamLeaves("AccessorStack")).toEqual({ mounts: 10, text: all });
  });

  it("renderNode(value) draws the same, re-creating the leaves on every chunk", () => {
    const { mounts, text } = streamLeaves("ValueStack");
    expect(text).toBe(all);
    // 495 today: the documented cost of the plain-value form, kept for upstream parity.
    expect(mounts).toBeGreaterThan(100);
  });
});
