// useStateField: a bound $variable reads and writes the store, an unbound name is a form field.
import { reactive } from "@openuidev/lang-core/runtime";
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { useStateField } from "../useStateField.js";
import { Stack, Text } from "./fixtures/components.js";
import { mount as mountUi, settle } from "./fixtures/render.js";

const Field = defineComponent({
  name: "Field",
  props: z.object({ name: z.string(), value: reactive(z.string().optional()) }),
  description: "Text field",
  component: (p) => {
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    return (
      <input
        name={field.name}
        data-reactive={String(field.isReactive)}
        value={(field.value as string | undefined) ?? ""}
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
