// What the host's callbacks receive and when: mirrors vue-lang's Renderer tests and svelte-lang's
// runtime tests. onError and onParseResult are delivered after the flush that drew the render
// (see commitTiming.test.tsx for their order against the DOM).
import { createSignal, Errored } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Renderer } from "../Renderer.js";
import { mount, settle } from "./fixtures/render.js";
import { library, mountHost, probed } from "./fixtures/runtimeHarness.js";

const FORM = 'root = Stack([Field("d")])';

describe("onStateUpdate", () => {
  it("is not called on mount, and receives the state map after a user edit", async () => {
    const host = mountHost('$q = ""\nroot = Stack([Field("q", $q), Field("free")])');
    await settle();
    expect(host.onStateUpdate).not.toHaveBeenCalled();

    await host.type("q", "abc");
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({ $q: "abc" });
    await host.type("free", "x");
    expect(host.onStateUpdate).toHaveBeenLastCalledWith({
      $q: "abc",
      free: { value: "x" },
    });
  });

  it("is called twice per user edit with the same state, as in vue-lang and svelte-lang", async () => {
    // lang-core's setFieldValue calls it, then its store listener calls it again for the same
    // write (spec/CONFORMANCE.md, known inherited behaviour).
    const host = mountHost(FORM);
    await settle();
    await host.type("d", "x");
    expect(host.onStateUpdate.mock.calls).toEqual([
      [{ d: { value: "x" } }],
      [{ d: { value: "x" } }],
    ]);
  });

  it("is not called by a new response or by the host re-rendering", async () => {
    const host = mountHost(FORM);
    await settle();
    await host.set({ response: FORM + '\nextra = Text("e")' });
    await host.set({ isStreaming: true });
    await host.set({ isStreaming: false });
    expect(host.onStateUpdate).not.toHaveBeenCalled();
  });
});

describe("onParseResult", () => {
  it("receives null for no response, then the result with its root component", async () => {
    const host = mountHost(null);
    await settle();
    expect(host.onParseResult).toHaveBeenCalledTimes(1);
    expect(host.onParseResult).toHaveBeenLastCalledWith(null);

    await host.set({ response: 'root = Stack([Text("a")])' });
    const result = host.onParseResult.mock.lastCall?.[0];
    expect(result?.root?.typeName).toBe("Stack");
  });

  it("is delivered once per result, not again when other props change", async () => {
    const host = mountHost('root = Stack([Text("a")])');
    await settle();
    expect(host.onParseResult).toHaveBeenCalledTimes(1);

    await host.set({ onAction: vi.fn() });
    expect(host.onParseResult).toHaveBeenCalledTimes(1);

    await host.set({ response: 'root = Stack([Text("b")])' });
    expect(host.onParseResult).toHaveBeenCalledTimes(2);
  });

  it("follows the answer as it streams, with the partial result of each chunk", async () => {
    const host = mountHost('root = Stack([Text("a")', { isStreaming: true });
    await settle();
    const seen = () => host.onParseResult.mock.calls.length;
    const first = seen();
    await host.set({ response: 'root = Stack([Text("a"), Text("b")])' });
    expect(seen()).toBe(first + 1);
    expect(host.onParseResult.mock.lastCall?.[0]?.root?.typeName).toBe("Stack");
  });
});

describe("onError", () => {
  it("receives the errors of an answer, then [] once a new answer has none", async () => {
    const host = mountHost('root = Stack([Nope("x")])');
    await settle();
    expect(host.lastErrors()?.map((e) => e.code)).toEqual(["unknown-component"]);

    await host.set({ response: 'root = Stack([Text("fixed")])' });
    expect(host.lastErrors()).toEqual([]);
  });

  it("reports a failed query, and [] when it is retried and succeeds", async () => {
    let fail = true;
    const tools = {
      load: vi.fn(async () => {
        if (fail) throw new Error("offline");
        return { v: "ok" };
      }),
    };
    const host = mountHost('root = Stack([Text(q.v)])\nq = Query("load", {}, {v: "none"})', {
      toolProvider: tools,
    });
    await settle();
    expect(host.lastErrors()).toEqual([
      expect.objectContaining({ code: "tool-error", message: expect.stringContaining("offline") }),
    ]);

    fail = false;
    await host.click("Retry");
    expect(host.texts()).toEqual(["ok"]);
    expect(host.lastErrors()).toEqual([]);
  });
});

describe("callback props", () => {
  it("are picked up when they change, without starting the message again", async () => {
    const host = mountHost(FORM);
    await settle();
    const first = host.onParseResult.mock.calls.length;
    await host.type("d", "typed");

    const onStateUpdate = vi.fn();
    const onParseResult = vi.fn();
    await host.set({ onStateUpdate, onParseResult });
    await host.type("d", "typed more");
    await host.set({ response: 'root = Stack([Field("d"), Text("x")])' });

    expect(onStateUpdate).toHaveBeenLastCalledWith({ d: { value: "typed more" } });
    expect(onParseResult).toHaveBeenCalledTimes(1);
    // The old callbacks are not called any more, and the typed text is still there.
    expect(host.onParseResult.mock.calls.length).toBe(first);
    expect(host.input("d").value).toBe("typed more");
  });

  it("use the latest onAction for a click", async () => {
    const host = mountHost('root = Stack([Btn("Go")])');
    await settle();
    const later = vi.fn();
    await host.set({ onAction: later });
    await host.click("Go");
    expect(host.onAction).not.toHaveBeenCalled();
    expect(later).toHaveBeenCalledTimes(1);
  });

  it("are not called after unmount while a query is still in flight", async () => {
    let resolve!: (value: unknown) => void;
    let reject!: (error: unknown) => void;
    const host = mountHost(
      'root = Stack([Text(a.v), Text(b.v)])\na = Query("ok", {}, {v: ""})\nb = Query("fail", {}, {v: ""})',
      {
        toolProvider: {
          ok: () => new Promise((r) => (resolve = r)),
          fail: () => new Promise((_, r) => (reject = r)),
        },
      },
    );
    await settle();
    expect(resolve).toBeDefined();
    expect(reject).toBeDefined();
    const calls = () =>
      [host.onAction, host.onStateUpdate, host.onError, host.onParseResult].map(
        (spy) => spy.mock.calls.length,
      );
    const before = calls();

    host.unmount();
    resolve({ v: "late" });
    reject(new Error("late failure"));
    await settle();
    expect(calls()).toEqual(before);
  });
});

describe("a callback that throws on an update", () => {
  // The update is delivered after the flush that drew it; what it throws still reaches the
  // app's error boundary around the Renderer, as an error in the first delivery does.
  it.each([
    ["onParseResult", 'root = Stack([Field("d"), Text("b")])'],
    ["onError", 'root = Stack([Field("d"), Nope("x")])'],
  ] as const)(
    "%s reaches the app's <Errored>, and the message works after a reset",
    async (name, next) => {
      let broken = false;
      const callback = () => {
        if (broken) throw new Error(`${name} failed`);
      };
      const [response, setResponse] = createSignal<string>(FORM);
      let retry!: () => void;
      const container = mount(() => (
        <Errored
          fallback={(error, reset) => {
            retry = reset;
            return <p role="alert">{String(error())}</p>;
          }}
        >
          <Renderer response={response()} library={library} {...{ [name]: callback }} />
        </Errored>
      ));
      await settle();
      expect(container.querySelector("input")).not.toBeNull();

      broken = true;
      setResponse(next);
      await settle();
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(`Error: ${name} failed`);

      broken = false;
      retry();
      await settle();
      expect(container.querySelector('[role="alert"]')).toBeNull();
      const input = container.querySelector("input")!;
      input.value = "typed";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
      expect(container.querySelector("input")?.value).toBe("typed");
    },
  );
});

describe("isStreaming", () => {
  it("defaults to false: components see a finished message and actions run", async () => {
    const host = mountHost('root = Stack([Probe(), Btn("Go")])');
    await settle();
    expect(probed.ctx?.isStreaming()).toBe(false);
    await host.click("Go");
    expect(host.onAction).toHaveBeenCalledTimes(1);
  });

  it("reaches components as an accessor that follows the prop", async () => {
    const host = mountHost("root = Stack([Probe()])", { isStreaming: true });
    await settle();
    expect(probed.ctx?.isStreaming()).toBe(true);
    await host.set({ isStreaming: false });
    expect(probed.ctx?.isStreaming()).toBe(false);
  });
});
