// useStateField: a bound $variable reads and writes the store, an unbound name is a form field.
import { reactive } from "@openuidev/lang-core/runtime";
import { createRenderEffect, createRoot, flush } from "solid-js";
import { describe, expect, it, onTestFinished } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { useStateField } from "../useStateField.js";
import { Stack, Text } from "./fixtures/components.js";
import { mount as mountUi, settle } from "./fixtures/render.js";
import { mountHost, probed } from "./fixtures/runtimeHarness.js";

/** How often each field's value was read, by field name. */
const valueReads = new Map<string, number>();

const Field = defineComponent({
  name: "Field",
  props: z.object({ name: z.string(), value: reactive(z.string().optional()) }),
  description: "Text field",
  component: (p) => {
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const value = () => {
      valueReads.set(field.name, (valueReads.get(field.name) ?? 0) + 1);
      return field.value as string | undefined;
    };
    return (
      <input
        name={field.name}
        data-reactive={String(field.isReactive)}
        value={value() ?? ""}
        onInput={(e) => field.setValue(e.currentTarget.value)}
      />
    );
  },
});

/** Takes the name as a plain string, not an accessor. */
const PlainName = defineComponent({
  name: "PlainName",
  props: z.object({}),
  description: "Field with a fixed name",
  component: () => {
    const field = useStateField("fixed");
    return <input name={field.name} data-reactive={String(field.isReactive)} />;
  },
});

const library = createLibrary({ components: [Stack, Text, Field, PlainName], root: "Stack" });

function mount(response: string) {
  const states: Record<string, unknown>[] = [];
  const container = mountUi(() => (
    <Renderer
      response={response}
      library={library}
      isStreaming={false}
      onStateUpdate={(state) => states.push(state)}
    />
  ));
  const type = async (name: string, text: string) => {
    const input = container.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  };
  return { container, states, type };
}

describe("useStateField", () => {
  it("writes a bound $variable and updates its readers", async () => {
    const view = mount('$q = ""\nroot = Stack([Field("q", $q), Text("Query: " + $q)])');
    await settle();
    expect(view.container.querySelector("input")?.dataset["reactive"]).toBe("true");
    await view.type("q", "abc");
    expect(view.container.querySelector("p")?.textContent).toBe("Query: abc");
    expect(view.states.at(-1)).toEqual({ $q: "abc" });
  });

  it("re-reads a bound field only when its own $variable changes", async () => {
    const view = mount(
      '$a = ""\n$b = ""\nroot = Stack([Field("a", $a), Field("b", $b), Text("A: " + $a)])',
    );
    await settle();
    valueReads.clear();
    await view.type("a", "x");
    expect(Object.fromEntries(valueReads)).toEqual({ a: 1 });
    expect(view.container.querySelector("p")?.textContent).toBe("A: x");
  });

  it("writes an unbound name as a form field", async () => {
    const view = mount('root = Stack([Field("email")])');
    await settle();
    expect(view.container.querySelector("input")?.dataset["reactive"]).toBe("false");
    await view.type("email", "a@b.c");
    expect(view.states.at(-1)).toEqual({ email: { value: "a@b.c", componentType: undefined } });
  });

  it("accepts the name as a plain string", async () => {
    const view = mount("root = Stack([PlainName()])");
    await settle();
    const input = view.container.querySelector("input");
    expect(input?.name).toBe("fixed");
    expect(input?.dataset["reactive"]).toBe("false");
  });
});

describe("getFieldValue", () => {
  it("returns the runtime's values, and re-runs a reader only when its own field changes", async () => {
    mountHost('$b = 1\nroot = Stack([Probe(), Form("f", [Field("x")])])');
    await settle();
    const ctx = probed.ctx!;
    // The form exists before the readers start: a reader of a field in a form that does not exist
    // yet re-runs once when the form is created.
    ctx.setFieldValue("f", undefined, "x", "start");
    flush();
    const seen: Record<string, unknown[]> = { rows: [], b: [], x: [], missing: [] };
    createRoot((dispose) => {
      onTestFinished(dispose);
      const follow = (key: string, formName: string | undefined, name: string) =>
        createRenderEffect(
          () => seen[key]!.push(ctx.getFieldValue(formName, name)),
          () => {},
        );
      follow("rows", "f", "rows");
      follow("b", undefined, "$b");
      follow("x", "f", "x");
      follow("missing", "g", "z");
    });
    flush();

    const first = [{ id: 1, label: "a" }];
    const second = [{ id: 1, label: "b" }];
    ctx.setFieldValue("f", "Table", "rows", first);
    flush();
    // Only a nested value differs: the reader still re-runs.
    ctx.setFieldValue("f", "Table", "rows", second);
    flush();
    ctx.store.set("$b", 2);
    flush();
    ctx.setFieldValue("g", undefined, "z", "late");
    flush();

    expect(seen).toEqual({
      rows: [undefined, first, second],
      b: [1, 2],
      x: ["start"],
      missing: [undefined, "late"],
    });
    // The very objects that were stored, not copies or store proxies.
    expect(seen["rows"]![1]).toBe(first);
    expect(seen["rows"]![2]).toBe(second);
  });

  it("leaves the snapshots and the deprecated epoch following every change", async () => {
    mountHost("root = Stack([Probe()])");
    await settle();
    const ctx = probed.ctx!;
    const before = {
      epoch: ctx.epoch(),
      store: ctx.storeSnapshot(),
      queries: ctx.querySnapshot(),
    };
    ctx.setFieldValue(undefined, undefined, "a", 1);
    flush();
    expect(ctx.epoch()).toBeGreaterThan(before.epoch);
    expect(ctx.storeSnapshot()).not.toBe(before.store);
    expect(ctx.storeSnapshot()).toEqual({ a: { value: 1, componentType: undefined } });
    expect(ctx.querySnapshot()).toBe(before.queries);
  });
});
