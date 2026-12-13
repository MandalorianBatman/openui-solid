// Teardown: a component whose cleanup throws, and a message unmounted while it streams, refreshes
// or waits for a tool. Mirrors vue-lang's errorBoundary / skip tests and svelte-lang's runtime
// tests (unmount while a query is in flight).
import { onCleanup } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import { settle } from "./fixtures/render.js";
import { library, mountHost } from "./fixtures/runtimeHarness.js";

/** Throws when it is removed. */
const Fragile = defineComponent({
  name: "Fragile",
  props: z.object({ label: z.string() }),
  description: "Throws from its cleanup",
  component: (p) => {
    onCleanup(() => {
      throw new Error("cleanup failed");
    });
    return <b data-kind="fragile">{p.props.label}</b>;
  },
});

const fragile = createLibrary({
  root: "Stack",
  components: [...Object.values(library.components), Fragile],
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * Solid rethrows a cleanup's error from the flush that removed the component, after it has
 * finished updating. What the host must be able to rely on is the screen afterwards: the only
 * error allowed out is the cleanup's own.
 */
async function removing(change: Promise<void>) {
  await change.catch((error: unknown) => expect(error).toEqual(new Error("cleanup failed")));
}

describe("a component whose cleanup throws", () => {
  const withFragile = 'root = Stack([Text("before"), Fragile("x"), Text("after")])';

  it("does not break its siblings when it is removed", async () => {
    const host = mountHost(withFragile, { library: fragile });
    await settle();
    expect(host.container.querySelector('[data-kind="fragile"]')).not.toBeNull();

    await removing(host.set({ response: 'root = Stack([Text("before"), Text("after")])' }));
    expect(host.container.querySelector('[data-kind="fragile"]')).toBeNull();
    expect(host.texts()).toEqual(["before", "after"]);
  });

  it("does not break its siblings when it is replaced by another element", async () => {
    const host = mountHost(withFragile, { library: fragile });
    await settle();
    await removing(
      host.set({ response: 'root = Stack([Text("before"), Text("new"), Text("after")])' }),
    );
    expect(host.texts()).toEqual(["before", "new", "after"]);
  });

  it("leaves the message working: it still takes input and reports", async () => {
    const host = mountHost('root = Stack([Fragile("x"), Field("d")])', { library: fragile });
    await settle();
    await removing(host.set({ response: 'root = Stack([Field("d")])' }));
    await host.type("d", "typed");
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({ d: { value: "typed" } });
  });
});

describe("unmounting", () => {
  const refreshing = 'root = Stack([Text(q.n)])\nq = Query("tick", {}, {n: "0"}, 1)';

  it("mid-stream leaves no timers and never calls a tool", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const tick = vi.fn(async () => ({ n: "1" }));
    const host = mountHost(refreshing.slice(0, 30), {
      isStreaming: true,
      toolProvider: { tick },
    });
    await settle();
    host.unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(10_000);
    await settle();
    expect(tick).not.toHaveBeenCalled();
  });

  it("stops a query's refresh interval", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const tick = vi.fn(async () => ({ n: "1" }));
    const host = mountHost(refreshing, { toolProvider: { tick } });
    await settle();
    expect(tick).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    vi.advanceTimersByTime(1000);
    await settle();
    expect(tick).toHaveBeenCalledTimes(2);

    host.unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(10_000);
    await settle();
    expect(tick).toHaveBeenCalledTimes(2);
  });

  it("mid-query ignores the tool's late answer and calls it no more", async () => {
    let answer!: (value: unknown) => void;
    const load = vi.fn(() => new Promise((resolve) => (answer = resolve)));
    const host = mountHost('root = Stack([Text(q.v)])\nq = Query("load", {}, {v: "none"})', {
      toolProvider: { load },
    });
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
    const calls = () => host.onError.mock.calls.length + host.onParseResult.mock.calls.length;
    const before = calls();

    host.unmount();
    answer({ v: "late" });
    await settle();
    expect(load).toHaveBeenCalledTimes(1);
    expect(calls()).toBe(before);
    expect(document.body.textContent).not.toContain("late");
  });

  it("removes everything the message drew", async () => {
    const host = mountHost('root = Stack([Text("a"), Field("d")])');
    await settle();
    host.unmount();
    expect(host.container.isConnected).toBe(false);
    expect(host.container.childNodes).toHaveLength(0);
  });
});
