// What a keystroke costs in a long form: mirrors vue-lang's and svelte-lang's typingCost tests.
//
// Field reads are tracked per field (the state is mirrored into a Solid store), so a keystroke
// re-runs the readers of the field that changed and no other. Beyond that, components run once,
// no node is re-created, and focus and caret stay.
import { createRenderEffect, flush, untrack } from "solid-js";
import { beforeEach, describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { useFormName, useGetFieldValue } from "../context.js";
import { createLibrary, defineComponent } from "../library.js";
import { useStateField } from "../useStateField.js";
import { Stack, Text } from "./fixtures/components.js";
import { settle } from "./fixtures/render.js";
import { Form, mountHost } from "./fixtures/runtimeHarness.js";

const FIELDS = 20;
const names = Array.from({ length: FIELDS }, (_, i) => `f${i}`);

/** How often each field's component body and value readers ran, by field name. */
const bodies = new Map<string, number>();
const reads = new Map<string, number>();
const bump = (counts: Map<string, number>, name: string) =>
  counts.set(name, (counts.get(name) ?? 0) + 1);
const total = (counts: Map<string, number>) => [...counts.values()].reduce((a, b) => a + b, 0);

/** A text input through `useStateField`; its `value` reader is counted. */
const Metered = defineComponent({
  name: "Metered",
  props: z.object({ name: z.string() }),
  description: "Counted input",
  component: (p) => {
    const name = untrack(() => p.props.name);
    bump(bodies, name);
    const field = useStateField(() => name);
    return (
      <input
        name={name}
        value={(bump(reads, name), (field.value as string | undefined) ?? "")}
        onInput={(e) => field.setValue(e.currentTarget.value)}
      />
    );
  },
});

/** A reader through `useGetFieldValue`, counted in a tracked scope. */
const Echo = defineComponent({
  name: "Echo",
  props: z.object({ name: z.string() }),
  description: "Counted reader",
  component: (p) => {
    const name = untrack(() => p.props.name);
    bump(bodies, `echo-${name}`);
    const getFieldValue = useGetFieldValue();
    const formName = useFormName();
    createRenderEffect(
      () => (bump(reads, `echo-${name}`), getFieldValue(formName(), name)),
      () => {},
    );
    return <output data-name={name} />;
  },
});

const library = createLibrary({
  root: "Stack",
  components: [Stack, Text, Form, Metered, Echo],
});

const program = (rows: string[]) =>
  `root = Stack([Form("f", [${names.map((n) => `Metered("${n}")`).join(", ")}]), ${rows.join(", ")}])`;

beforeEach(() => {
  bodies.clear();
  reads.clear();
});

describe("typing in one field of a 20-field form", () => {
  it("does not run a component body again, re-create a node, or lose focus and caret", async () => {
    const host = mountHost(program([]), { library });
    await settle();
    expect(total(bodies)).toBe(FIELDS);

    const inputs = [...host.container.querySelectorAll("input")];
    expect(inputs).toHaveLength(FIELDS);
    const nodes = [...host.container.querySelectorAll("*")];
    const target = host.input("f3");
    target.focus();

    for (const text of ["h", "he", "hel"]) {
      target.value = text;
      target.setSelectionRange(text.length, text.length);
      target.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
    }

    expect(total(bodies)).toBe(FIELDS);
    expect([...host.container.querySelectorAll("*")]).toEqual(nodes);
    expect([...host.container.querySelectorAll("input")]).toEqual(inputs);
    expect(document.activeElement).toBe(target);
    expect(target.value).toBe("hel");
    expect(target.selectionStart).toBe(3);
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({
      f: { f3: { value: "hel", componentType: undefined } },
    });
  });

  it("leaves the other fields as they were", async () => {
    const host = mountHost(program([]), { library });
    await settle();
    await host.type("f0", "a");
    await host.type("f7", "b");
    expect(names.map((n) => host.input(n).value)).toEqual(
      names.map((n) => ({ f0: "a", f7: "b" })[n] ?? ""),
    );
  });

  it("re-runs the value reader of the typed field only, once per keystroke", async () => {
    const host = mountHost(program([]), { library });
    await settle();
    const rerun = async (text: string) => {
      const before = new Map(reads);
      await host.type("f3", text);
      return names.map((n) => (reads.get(n) ?? 0) - (before.get(n) ?? 0));
    };

    // The first value typed into the form creates its entry in the state, which every field of
    // the form read as missing: each re-runs once.
    expect(await rerun("a")).toEqual(names.map(() => 1));
    for (const text of ["ab", "abc"]) {
      expect(await rerun(text)).toEqual(names.map((n) => (n === "f3" ? 1 : 0)));
    }
  });

  it("re-runs the useGetFieldValue readers of the typed field only", async () => {
    const echoes = names.map((n) => `Echo("${n}")`);
    const host = mountHost(
      `root = Stack([Form("f", [${echoes.join(", ")}, Metered("f3")]), Metered("typed")])`,
      { library },
    );
    await settle();
    const rerun = async (field: string) => {
      const before = new Map(reads);
      await host.type(field, "x");
      return [...reads].flatMap(([key, count]) =>
        count > (before.get(key) ?? 0) ? [[key, count - (before.get(key) ?? 0)]] : [],
      );
    };

    // In the form, the echo of the typed field re-runs with it (the first value created the form).
    await host.type("f3", "first");
    expect(await rerun("f3")).toEqual([
      ["echo-f3", 1],
      ["f3", 1],
    ]);
    // At page level, outside the form, no echo re-runs.
    expect(await rerun("typed")).toEqual([["typed", 1]]);
  });
});

describe("streaming a chunk that does not touch a field", () => {
  it("does not reset the field, its node, its focus or the component body", async () => {
    const answer = program(['Text("a")']);
    const host = mountHost(answer, { library, isStreaming: true });
    await settle();
    const target = host.input("f5");
    target.focus();
    target.value = "keep";
    target.setSelectionRange(2, 2);
    target.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    const bodiesBefore = total(bodies);

    await host.set({ response: answer.replace(/\]\)$/, ', Text("b")])') });
    flush();
    await settle();

    expect(host.texts()).toEqual(["a", "b"]);
    expect(host.input("f5")).toBe(target);
    expect(target.value).toBe("keep");
    expect(document.activeElement).toBe(target);
    expect(target.selectionStart).toBe(2);
    expect(total(bodies)).toBe(bodiesBefore);
  });
});
