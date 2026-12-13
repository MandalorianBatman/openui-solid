// initialState: restoring a saved state into a message, and a host that gives it back on every
// render. Mirrors vue-lang's streamingDefaults / runtimeGlue tests and svelte-lang's messages tests.
import { describe, expect, it } from "vitest";
import { settle } from "./fixtures/render.js";
import { mountHost } from "./fixtures/runtimeHarness.js";

const FORM = 'root = Stack([Form("f", [Field("q")])])';
const saved = () => ({ f: { q: { value: "saved", componentType: "Field" } } });

describe("restoring a state", () => {
  it("treats $-keys as bindings and the other keys as form state", async () => {
    const host = mountHost(
      '$name = "Ada"\nroot = Stack([Field("n", $name), Form("contact", [Field("email")])])',
      { initialState: { $name: "Saved", contact: { email: { value: "a@b.c" } } } },
    );
    await settle();
    expect(host.input("n").value).toBe("Saved");
    expect(host.input("email").value).toBe("a@b.c");
    expect(host.onStateUpdate).not.toHaveBeenCalled();
  });

  it("restores a state given while the answer streams, and keeps it when the answer ends", async () => {
    const host = mountHost(FORM, { isStreaming: true, initialState: saved() });
    await settle();
    expect(host.input("q").value).toBe("saved");
    await host.set({ isStreaming: false });
    expect(host.input("q").value).toBe("saved");
  });

  it("shows the same state given again after an empty step", async () => {
    const host = mountHost(FORM, { initialState: saved() });
    await settle();
    expect(host.input("q").value).toBe("saved");
    await host.set({ response: null, initialState: undefined });
    await host.set({ response: FORM, initialState: saved() });
    expect(host.input("q").value).toBe("saved");
  });
});

describe("a host that gives the state back", () => {
  it("keeps typed state when each state update is echoed back as initialState", async () => {
    const host = mountHost('root = Stack([Field("d")])');
    await settle();
    await host.type("d", "typed");
    const parsed = host.onParseResult.mock.calls.length;
    await host.set({ initialState: { ...host.onStateUpdate.mock.lastCall?.[0] } });
    expect(host.input("d").value).toBe("typed");
    expect(host.onParseResult.mock.calls.length).toBe(parsed);
  });

  it("keeps what the user types when initialState={saved ?? {}} is a new object on every render", async () => {
    const host = mountHost(FORM, { initialState: {} });
    await settle();
    await host.type("q", "abc");
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({
      f: { q: { value: "abc", componentType: undefined } },
    });
    host.onStateUpdate.mockClear();

    await host.set({ initialState: {} });
    await host.set({ isStreaming: true, initialState: {} });
    await host.set({ isStreaming: false, initialState: {} });
    await host.set({ response: FORM + '\nextra = Text("e")', initialState: {} });
    expect(host.input("q").value).toBe("abc");
    expect(host.onStateUpdate).not.toHaveBeenCalled();
  });

  it("does not reset what the user types when an equal state arrives as a new object", async () => {
    const host = mountHost(FORM, { initialState: saved() });
    await settle();
    await host.type("q", "edited");
    await host.set({ initialState: saved() });
    await host.set({ initialState: saved() });
    expect(host.input("q").value).toBe("edited");
  });
});

describe("re-applying a state", () => {
  const before = '$mode = "a"\nroot = Stack([Field("free")])';

  it("restores form fields again when the declarations change, and only then", async () => {
    const host = mountHost(before, { initialState: { free: { value: "restored" } } });
    await settle();
    expect(host.input("free").value).toBe("restored");
    expect(host.onStateUpdate).not.toHaveBeenCalled();

    await host.type("free", "edited");
    await host.set({ response: before + "\n" });
    expect(host.input("free").value).toBe("edited");

    await host.set({ response: before.replace('"a"', '"b"') });
    expect(host.input("free").value).toBe("restored");
  });

  it("applies a state whose content changed, over what the user typed", async () => {
    const host = mountHost(before, { initialState: { free: { value: "first" } } });
    await settle();
    await host.type("free", "edited");
    await host.set({ initialState: { free: { value: "second" } } });
    expect(host.input("free").value).toBe("second");
  });
});
