// The Solid glue over lang-core's renderer runtime: a new library, a changing tool provider,
// stored messages and failing tools. Mirrors vue-lang's runtimeGlue / Renderer.query tests and
// svelte-lang's runtime tests.
import { describe, expect, it, vi } from "vitest";
import { createLibrary } from "../library.js";
import { settle } from "./fixtures/render.js";
import { library, mountHost } from "./fixtures/runtimeHarness.js";

const FETCH = 'root = Stack([Text(data.v)])\ndata = Query("fetch", {}, {v: "none"})';

describe("a new library", () => {
  const program =
    'root = Stack([Field("d"), Text(data.v)])\ndata = Query("fetch", {}, {v: "none"})';

  it("starts a new message: typed state resets and the answer is parsed again", async () => {
    const host = mountHost(program, { toolProvider: { fetch: async () => ({ v: "x" }) } });
    await settle();
    await host.type("d", "typed");
    expect(host.onParseResult).toHaveBeenCalledTimes(1);

    const next = createLibrary({ root: "Stack", components: Object.values(library.components) });
    expect(next).not.toBe(library);
    await host.set({ library: next });
    expect(host.input("d").value).toBe("");
    expect(host.onParseResult).toHaveBeenCalledTimes(2);
  });

  it("runs its queries again", async () => {
    const fetch = vi.fn(async () => ({ v: "x" }));
    const host = mountHost(program, { toolProvider: { fetch } });
    await settle();
    expect(fetch).toHaveBeenCalledTimes(1);

    await host.set({ library: library.extend({}) });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(host.texts()).toEqual(["x"]);
  });

  it("is drawn with the new library's components", async () => {
    const host = mountHost('root = Stack([Text("a")])');
    await settle();
    const other = createLibrary({ root: "Stack", components: [library.components["Stack"]!] });
    await host.set({ library: other });
    expect(host.texts()).toEqual([]);
    expect(host.lastErrors()?.map((e) => e.code)).toEqual(["unknown-component"]);
  });
});

describe("the tool provider", () => {
  it("is the new one for the next fetch after it changes", async () => {
    const before = vi.fn(async () => ({ v: "before" }));
    const after = vi.fn(async () => ({ v: "after" }));
    const host = mountHost(
      'root = Stack([Text(data.v), Btn("Refetch", @Run(data))])\ndata = Query("fetch", {}, {v: ""})',
      { toolProvider: { fetch: before } },
    );
    await settle();
    expect(host.texts()).toEqual(["before"]);

    await host.set({ toolProvider: { fetch: after } });
    await host.click("Refetch");
    expect(after).toHaveBeenCalled();
    expect(host.texts()).toEqual(["after"]);
  });

  it("goes from none to a provider: the query is idle, then runs", async () => {
    const fetch = vi.fn(async () => ({ v: "fetched" }));
    const host = mountHost(FETCH, { toolProvider: null });
    await settle();
    expect(fetch).not.toHaveBeenCalled();
    expect(host.texts()).toEqual(["none"]);
    expect(host.container.querySelector('[aria-busy="true"]')).toBeNull();

    await host.set({ toolProvider: { fetch } });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(host.texts()).toEqual(["fetched"]);
  });

  it("switches to none and back without a toolProvider-is-null error", async () => {
    const fetch = vi.fn(async () => ({ v: "fetched" }));
    const host = mountHost(FETCH, { toolProvider: { fetch } });
    await settle();
    await host.set({ toolProvider: null });
    await host.set({ toolProvider: { fetch } });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(host.texts()).toEqual(["fetched"]);
    const messages = host.onError.mock.calls.flatMap(([errors]) => errors.map((e) => e.message));
    expect(messages.filter((m) => m.includes("toolProvider is null"))).toEqual([]);
  });
});

describe("a stored message", () => {
  it("draws its content and reports an invalid scripts bundle as parse-failed", async () => {
    const host = mountHost(
      ']]>openui:content\nroot = Stack([Text("kept")])\n]]>openui:scripts {"count":2}\n[]\n]]>openui:end\n',
    );
    await settle();
    expect(host.texts()).toEqual(["kept"]);
    expect(host.lastErrors()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "parse-failed",
          message: expect.stringContaining("Invalid scripts bundle"),
        }),
      ]),
    );
  });
});

describe("failing tools", () => {
  it("exposes a failed mutation as status error and reports the tool's error", async () => {
    const tools = {
      list: vi.fn(async () => []),
      create: vi.fn().mockRejectedValue(new Error("Unauthorized")),
    };
    const host = mountHost(
      'tickets = Query("list", {}, [])\ncreated = Mutation("create", { title: "t" })\nroot = Stack([Text(created.status), Btn("Create", @Run(created))])',
      { toolProvider: tools },
    );
    await settle();
    expect(host.texts()).toEqual(["idle"]);

    await host.click("Create");
    expect(host.texts()).toEqual(["error"]);
    expect(host.lastErrors()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "tool-error",
          message: expect.stringContaining("Unauthorized"),
        }),
      ]),
    );
  });

  it("passes a failed query to onError and keeps its declared default on screen", async () => {
    const host = mountHost(FETCH, {
      toolProvider: { fetch: vi.fn().mockRejectedValue(new Error("Database offline")) },
    });
    await settle();
    expect(host.texts()).toEqual(["none"]);
    const [error] = host.lastErrors() ?? [];
    expect(error?.code).toBe("tool-error");
    expect(error?.message).toContain("Database offline");
  });
});
