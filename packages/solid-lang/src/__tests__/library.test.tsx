// defineComponent and createLibrary: the library's components, prompt, JSON Schema and extend.
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";

const Text = defineComponent({
  name: "Text",
  props: z.object({ text: z.string() }),
  description: "A line of text",
  component: (p) => <p>{p.props.text}</p>,
});

const Stack = defineComponent({
  name: "Stack",
  props: z.object({ children: z.array(Text.ref) }),
  description: "A vertical container",
  component: () => <div />,
});

const Badge = defineComponent({
  name: "Badge",
  props: z.object({ label: z.string() }),
  description: "A small label",
  component: (p) => <span>{p.props.label}</span>,
});

const library = createLibrary({ components: [Stack, Text], root: "Stack" });

describe("defineComponent", () => {
  it("keeps the name, description, schema and Solid component", () => {
    expect(Text.name).toBe("Text");
    expect(Text.description).toBe("A line of text");
    expect(Text.props.shape.text).toBeDefined();
    expect(typeof Text.component).toBe("function");
  });
});

describe("createLibrary", () => {
  it("indexes the components by name and keeps the root", () => {
    expect(Object.keys(library.components).sort()).toEqual(["Stack", "Text"]);
    expect(library.components["Text"]).toBe(Text);
    expect(library.root).toBe("Stack");
  });

  it("writes a prompt that names each component and its description", () => {
    const prompt = library.prompt();
    for (const text of ["Stack", "A vertical container", "Text", "A line of text"]) {
      expect(prompt).toContain(text);
    }
  });

  it("describes each component in its JSON Schema", () => {
    const schema = library.toJSONSchema();
    expect(Object.keys(schema.$defs ?? {})).toEqual(expect.arrayContaining(["Stack", "Text"]));
  });

  it("extend adds and removes components without changing the original", () => {
    const added = library.extend({ components: { add: [Badge] } });
    expect(Object.keys(added.components).sort()).toEqual(["Badge", "Stack", "Text"]);
    expect(added.prompt()).toContain("A small label");
    expect(added.root).toBe("Stack");

    const removed = added.extend({ components: { remove: ["Badge"] } });
    expect(Object.keys(removed.components).sort()).toEqual(["Stack", "Text"]);
    expect(Object.keys(library.components).sort()).toEqual(["Stack", "Text"]);
  });
});
