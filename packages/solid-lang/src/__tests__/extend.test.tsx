// library.extend() with Solid renderers: add, override, add into a parent's slot, remove, and the
// base left untouched. Mirrors vue-lang's and svelte-lang's extend tests; the prompt-only part is
// in library.test.tsx.
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent, type Library } from "../library.js";
import { Renderer } from "../Renderer.js";
import { RenderNode } from "../RenderNode.js";
import { mount, settle } from "./fixtures/render.js";

/** A Text drawn as `tag`. */
const textAs = (tag: "p" | "h2") =>
  defineComponent({
    name: "Text",
    props: z.object({ text: z.string() }),
    description: "Text",
    component: (p) => (tag === "p" ? <p>{p.props.text}</p> : <h2>{p.props.text}</h2>),
  });
const Text = textAs("p");
const Panel = defineComponent({
  name: "Panel",
  props: z.object({ children: z.array(z.union([Text.ref])) }),
  description: "Panel",
  component: (p) => (
    <section>
      <RenderNode value={p.props.children} />
    </section>
  ),
});
const Badge = defineComponent({
  name: "Badge",
  props: z.object({ label: z.string() }),
  description: "Badge",
  component: (p) => <mark>{p.props.label}</mark>,
});
const base = createLibrary({ root: "Panel", components: [Panel, Text] });

async function html(library: Library, response: string) {
  const container = mount(() => (
    <Renderer library={library} response={response} isStreaming={false} />
  ));
  await settle();
  return container.innerHTML;
}

describe("library.extend", () => {
  it("adds a component and draws a program that uses it", async () => {
    const lib = base.extend({ components: { add: [Badge] } });
    expect(Object.keys(lib.components)).toEqual(["Panel", "Text", "Badge"]);
    expect(await html(lib, 'root = Badge("new")')).toContain("<mark>new</mark>");
  });

  it("overrides a component: the new renderer is used everywhere, inside other components too", async () => {
    const lib = base.extend({ components: { override: [textAs("h2")] } });
    const out = await html(lib, 'root = Panel([Text("a"), Text("b")])');
    expect(out).toContain("<h2>a</h2>");
    expect(out).toContain("<h2>b</h2>");
    expect(out).not.toContain("<p>");
  });

  it('adds a component into a parent\'s slot ("Parent.prop"), in the prompt and when drawn', async () => {
    const lib = base.extend({
      components: { add: [{ component: Badge, slots: ["Panel.children"] }] },
    });
    expect(lib.prompt()).toMatch(/\nPanel\(children: \(Text \| Badge\)\[\]\)/);
    const out = await html(lib, 'root = Panel([Text("a"), Badge("b")])');
    expect(out).toContain("<p>a</p>");
    expect(out).toContain("<mark>b</mark>");
  });

  it("draws a removed component as an unknown one, and keeps drawing the rest", async () => {
    const lib = base.extend({ components: { add: [Badge] } }).extend({
      components: { remove: ["Badge"] },
    });
    expect(Object.keys(lib.components)).toEqual(["Panel", "Text"]);
    const out = await html(lib, 'root = Panel([Text("a"), Badge("b")])');
    expect(out).toContain("<p>a</p>");
    expect(out).not.toContain("<mark>");
  });

  it("leaves the base library untouched", async () => {
    const prompt = base.prompt();
    const schema = JSON.stringify(base.toJSONSchema());
    base.extend({ components: { add: [{ component: Badge, slots: ["Panel.children"] }] } });
    base.extend({ components: { override: [textAs("h2")] } });
    expect(Object.keys(base.components)).toEqual(["Panel", "Text"]);
    expect(base.components["Text"]).toBe(Text);
    expect(base.prompt()).toBe(prompt);
    expect(JSON.stringify(base.toJSONSchema())).toBe(schema);
    expect(await html(base, 'root = Panel([Text("a")])')).toContain("<p>a</p>");
  });
});
