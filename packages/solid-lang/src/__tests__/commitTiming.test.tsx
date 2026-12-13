// When the runtime commits a render: after the DOM shows it and after its components' default
// values are persisted (vue-lang callbackTiming.test.ts).
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { useFormName, useGetFieldValue, useSetDefaultValue } from "../context.js";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { Stack, Text } from "./fixtures/components.js";
import { mount, settle } from "./fixtures/render.js";

/** Persists `value` as its field's default and shows the field's current value. */
const Field = defineComponent({
  name: "Field",
  props: z.object({ name: z.string(), value: z.string().optional() }),
  description: "Field with a default",
  component: (p) => {
    const getFieldValue = useGetFieldValue();
    const formName = useFormName();
    useSetDefaultValue({
      formName,
      componentType: "Field",
      name: () => p.props.name,
      defaultValue: () => p.props.value,
    });
    return (
      <output data-name={p.props.name}>{String(getFieldValue(formName(), p.props.name))}</output>
    );
  },
});

const library = createLibrary({ components: [Stack, Text, Field], root: "Stack" });

describe("commit timing", () => {
  it("calls onError and onParseResult after the DOM shows the render", async () => {
    const seen: string[] = [];
    const dom = () =>
      [...document.querySelectorAll('[data-kind="text"]')].map((t) => t.textContent).join(",");
    const [response, setResponse] = createSignal('root = Stack([Text("a")])');
    mount(() => (
      <Renderer
        response={response()}
        library={library}
        isStreaming={false}
        onError={(errors) => seen.push(`onError[${errors.length}] dom=${dom()}`)}
        onParseResult={() => seen.push(`onParseResult dom=${dom()}`)}
      />
    ));
    await settle();
    expect(seen).toEqual(["onError[0] dom=a", "onParseResult dom=a"]);

    seen.length = 0;
    setResponse('root = Stack([Text("b"), Nope("x")])');
    await settle();
    // The update's render shows "b" (not "a") when the callbacks run.
    expect(seen).toEqual(["onError[1] dom=b", "onParseResult dom=b"]);
  });

  it("persists a default once streaming ends, and a restored value wins over it", async () => {
    const answer = 'root = Stack([Field("city", "Paris"), Field("town", "Lyon")])';
    const [streaming, setStreaming] = createSignal(true);
    const container = mount(() => (
      <Renderer
        response={answer}
        isStreaming={streaming()}
        library={library}
        initialState={{ town: { value: "Nice", componentType: "Field" } }}
      />
    ));
    await settle();
    const value = (name: string) => container.querySelector(`[data-name="${name}"]`)?.textContent;
    expect(value("city")).toBe("undefined");

    setStreaming(false);
    flush();
    await settle();
    expect(value("city")).toBe("Paris");
    expect(value("town")).toBe("Nice");
  });
});
