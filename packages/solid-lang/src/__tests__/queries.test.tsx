// Queries and mutations through the Renderer: loading, results, mutation status and refetching.
// Mirrors vue-lang's Renderer.query tests. Failures and the provider changing are in
// runtimeGlue.test.tsx; query dependencies and refresh are in spec/data-actions.test.tsx.
import { describe, expect, it, vi } from "vitest";
import { settle } from "./fixtures/render.js";
import { mountHost, probed } from "./fixtures/runtimeHarness.js";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}

describe("a query", () => {
  it("is loading until the tool answers, then draws its result", async () => {
    const answer = deferred<{ label: string }>();
    const host = mountHost(
      'root = Stack([Probe(), Text(tickets.label)])\ntickets = Query("list", {}, {label: "none"})',
      { toolProvider: { list: () => answer.promise } },
    );
    await settle();
    expect(probed.ctx?.isQueryLoading()).toBe(true);
    expect(host.texts()).toEqual(["none"]);

    answer.resolve({ label: "Original Ticket" });
    await settle();
    expect(probed.ctx?.isQueryLoading()).toBe(false);
    expect(host.texts()).toEqual(["Original Ticket"]);
  });

  it("is idle without a tool provider, and draws its declared default", async () => {
    const host = mountHost(
      'root = Stack([Probe(), Text(tickets.label)])\ntickets = Query("list", {}, {label: "none"})',
      { toolProvider: null },
    );
    await settle();
    expect(probed.ctx?.isQueryLoading()).toBe(false);
    expect(host.texts()).toEqual(["none"]);
  });
});

describe("a mutation", () => {
  const program = `tickets = Query("list", {}, {label: "none"})
created = Mutation("create", { title: "Created Ticket" })
root = Stack([Text(created.status), Text(tickets.label), Btn("Create", Action([@Run(created), @Run(tickets)]))])`;

  it("goes from idle to loading to success, and the query it runs next shows the new data", async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({ label: "Original Ticket" })
      .mockResolvedValueOnce({ label: "Created Ticket" });
    const created = deferred<{ id: string }>();
    const create = vi.fn(() => created.promise);
    const host = mountHost(program, { toolProvider: { list, create } });
    await settle();
    expect(host.texts()).toEqual(["idle", "Original Ticket"]);

    await host.click("Create");
    expect(host.texts()[0]).toBe("loading");

    created.resolve({ id: "2" });
    await settle();
    expect(host.texts()).toEqual(["success", "Created Ticket"]);
    expect(create).toHaveBeenCalledWith({ title: "Created Ticket" });
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("is not run on mount, only by its action", async () => {
    const create = vi.fn(async () => ({ id: "2" }));
    const host = mountHost(program, {
      toolProvider: { list: async () => ({ label: "x" }), create },
    });
    await settle();
    expect(create).not.toHaveBeenCalled();
    expect(host.texts()[0]).toBe("idle");
  });
});
