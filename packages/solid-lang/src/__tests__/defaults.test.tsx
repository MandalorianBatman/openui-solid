// Declared defaults and component defaults (useSetDefaultValue): mirrors vue-lang's
// setDefaultValue / streamingDefaults tests and svelte-lang's defaults / runtime tests.
import type { DefaultValueRequest } from "@openuidev/lang-core/runtime";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import {
  FormNameContext,
  OpenUIContext,
  useFormName,
  useSetDefaultValue,
  type OpenUIContextValue,
} from "../context.js";
import { mount, settle } from "./fixtures/render.js";
import { mountHost, probed } from "./fixtures/runtimeHarness.js";

const DECLARED = '$name = "Ada Lovelace"\nroot = Stack([Text($name), Field("n", $name)])';

describe("component defaults", () => {
  const program = 'root = Stack([Defaulted("size", "large"), Field("other")])';

  it("persists the latest default once streaming ends, and not again on other writes", async () => {
    const host = mountHost(program.replace("large", "lar"), { isStreaming: true });
    await settle();
    await host.set({ response: program });
    expect(host.output("size")).toBe("unset");

    await host.set({ isStreaming: false });
    expect(host.output("size")).toBe("large");

    await host.type("other", "x");
    expect(host.output("size")).toBe("large");
  });

  it("gives an emptied field its default again", async () => {
    const host = mountHost(program, { isStreaming: false });
    await settle();
    expect(host.output("size")).toBe("large");
    await host.click("Empty");
    // The field's value is an input of the default effect, as in react-lang.
    expect(host.output("size")).toBe("large");
  });

  it("shows a default written when a finished message mounts", async () => {
    const host = mountHost(program, { isStreaming: false });
    await settle();
    expect(host.output("size")).toBe("large");
  });

  it("treats a missing isStreaming as a finished message", async () => {
    const host = mountHost(program);
    await settle();
    expect(host.output("size")).toBe("large");
  });

  it("never replaces a stored value with a default", async () => {
    const host = mountHost('root = Stack([Defaulted("d", "x"), Field("d")])');
    await settle();
    await host.type("d", "typed");
    await host.set({ response: 'root = Stack([Defaulted("d", "y"), Field("d")])' });
    expect(host.output("d")).toBe("typed");
  });

  it("does not report a default written before the message mounts", async () => {
    const host = mountHost('root = Stack([Defaulted("d", "x")])');
    await settle();
    expect(host.output("d")).toBe("x");
    expect(host.onStateUpdate).not.toHaveBeenCalled();
  });

  it("reports a default written once streaming ends like any store change, once", async () => {
    const host = mountHost('root = Stack([Defaulted("d", "x")])', { isStreaming: true });
    await settle();
    await host.set({ isStreaming: false });
    expect(host.onStateUpdate).toHaveBeenCalledTimes(1);
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({
      d: { value: "x", componentType: "Defaulted" },
    });
  });

  it("reports the state when a default asks to be saved (shouldTriggerSaveCallback)", async () => {
    const host = mountHost('root = Stack([Defaulted("d", "x", true)])');
    await settle();
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({
      d: { value: "x", componentType: "Defaulted" },
    });
  });

  it("stores the default in its form when it sits in one", async () => {
    const host = mountHost('root = Stack([Form("f", [Defaulted("d", "x", true)])])');
    await settle();
    expect(host.output("d")).toBe("x");
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({
      f: { d: { value: "x", componentType: "Defaulted" } },
    });
  });

  it("calls onStateUpdate for a default before onError and onParseResult", async () => {
    const order: string[] = [];
    const host = mountHost('root = Stack([Defaulted("d", "x")])', {
      isStreaming: true,
      onStateUpdate: () => order.push("onStateUpdate"),
      onError: () => order.push("onError"),
      onParseResult: () => order.push("onParseResult"),
    });
    await settle();
    order.length = 0;
    await host.set({ isStreaming: false });
    expect(order).toEqual(["onStateUpdate", "onError", "onParseResult"]);
  });
});

describe("declared defaults", () => {
  it("replaces a half-streamed default when the full declaration arrives", async () => {
    const host = mountHost(DECLARED.slice(0, 13), { isStreaming: true });
    await settle();
    await host.set({ response: DECLARED });
    await host.set({ isStreaming: false });
    expect(host.texts()).toEqual(["Ada Lovelace"]);
    expect(host.input("n").value).toBe("Ada Lovelace");
  });

  it("shows a default read from a half-written declaration, then the completed one", async () => {
    const half = 'root = Field("q", $q)\n$q = "hel';
    const host = mountHost(half, { isStreaming: true });
    await settle();
    expect(host.input("q").value).toBe("hel");
    await host.set({ response: 'root = Field("q", $q)\n$q = "hello"', isStreaming: false });
    expect(host.input("q").value).toBe("hello");
  });

  it("never overwrites a user edit, and defaults do not fire onStateUpdate", async () => {
    const host = mountHost(DECLARED);
    await settle();
    expect(host.onStateUpdate).not.toHaveBeenCalled();
    await host.type("n", "Grace");
    await host.set({ response: DECLARED.replace("Ada Lovelace", "Linus") });
    expect(host.texts()).toEqual(["Grace"]);
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({ $name: "Grace" });
  });

  it("does not fire onStateUpdate for hydration, and reports the whole state on the next edit", async () => {
    const host = mountHost('root = Field("q", $q)\n$q = "a"', {
      initialState: { $q: "saved", form: { f: { value: 1 } } },
    });
    await settle();
    expect(host.input("q").value).toBe("saved");
    expect(host.onStateUpdate).not.toHaveBeenCalled();
    await host.type("q", "x");
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({ $q: "x", form: { f: { value: 1 } } });
  });
});

describe("under a context built by hand", () => {
  /** The context of a mounted message, with the members a test replaces. */
  async function handBuilt(overrides: Partial<OpenUIContextValue>) {
    mountHost("root = Probe()");
    await settle();
    return { ...probed.ctx!, ...overrides };
  }

  function SetsDefault(props: { name?: string; value: () => string }) {
    useSetDefaultValue({
      formName: useFormName(),
      componentType: "Hand",
      name: props.name ?? "n",
      defaultValue: props.value,
    });
    return <i />;
  }

  it("hands the request to the context's applyDefault once streaming is over, and again when the default changes", async () => {
    const requests: DefaultValueRequest[] = [];
    const [streaming, setStreaming] = createSignal(true);
    const [value, setValue] = createSignal("a");
    const context = await handBuilt({
      isStreaming: streaming,
      applyDefault: (request) => void requests.push(request),
    });
    mount(() => (
      <OpenUIContext value={context}>
        <FormNameContext value={() => "f"}>
          <SetsDefault value={value} />
        </FormNameContext>
      </OpenUIContext>
    ));
    await settle();
    // The context decides whether streaming blocks the write: every request reaches it.
    expect(requests.at(-1)).toEqual({
      formName: "f",
      componentType: "Hand",
      name: "n",
      existingValue: undefined,
      defaultValue: "a",
      shouldTriggerSaveCallback: false,
    });

    const before = requests.length;
    setValue("b");
    flush();
    expect(requests.length).toBe(before + 1);
    expect(requests.at(-1)?.defaultValue).toBe("b");

    setStreaming(false);
    flush();
    expect(requests.length).toBe(before + 2);
  });

  it("follows the field's value, so a value written elsewhere reaches the request", async () => {
    const requests: DefaultValueRequest[] = [];
    const context = await handBuilt({ applyDefault: (request) => void requests.push(request) });
    const [stored, setStored] = createSignal<unknown>(undefined);
    mount(() => (
      <OpenUIContext value={{ ...context, getFieldValue: () => stored() }}>
        <SetsDefault value={() => "a"} />
      </OpenUIContext>
    ));
    await settle();
    expect(requests.at(-1)?.existingValue).toBeUndefined();
    setStored("typed");
    flush();
    expect(requests.at(-1)?.existingValue).toBe("typed");
  });
});
