// OpenUI Lang 1.0, language.md section 6 (queries, mutations, actions and tools), through the
// Solid <Renderer>: dependencies between queries, cycles, stale results, refresh, the mutation
// lifecycle and tool providers.
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { json } from "../conformance/summary.js";
import type { Dict } from "../fixtures/conformance.js";
import {
  canonical,
  click,
  codes,
  settle,
  show,
  stored,
  text,
  type,
  type Mounted,
} from "./helpers.js";

/** The text drawn by the program, without the notice the Renderer shows for a failed query. */
function answerText(mounted: Mounted) {
  const copy = mounted.container.cloneNode(true) as HTMLElement;
  copy.querySelector('[role="alert"]')?.remove();
  return copy.textContent ?? "";
}

/** The query-error notice of the default Renderer, if it is showing. */
const queryNotice = (mounted: Mounted) => mounted.container.querySelector('[role="alert"]');

describe("6.1 Queries", () => {
  it("fetches a query referenced twice once", async () => {
    let calls = 0;
    const m = await show('root = Stack([Text(q.a), Text(q.a)])\nq = Query("t", {}, {a: "d"})', {
      tools: { t: async () => (calls++, { a: "R" }) },
    });
    expect(calls).toBe(1);
    expect(text(m)).toBe("RR");
  });

  it("runs the query again when a $variable reached through another statement changes", async () => {
    const calls: unknown[] = [];
    const m = await show(
      'root = Stack([inp, Text(q.a)])\ninp = Input("s", "p", $s)\n$s = "x"\nargs = {s: $s}\nq = Query("t", args, {a: "d"})',
      { tools: { t: async (args: Dict) => (calls.push(args), { a: "R:" + args["s"] }) } },
    );
    await type(m, "inp", "y");
    expect(json(calls)).toEqual([{ s: "x" }, { s: "y" }]);
    expect(text(m)).toContain("R:y");
  });

  it("holds a query that reads another query's result until that result arrives, then runs it", async () => {
    const calls: string[] = [];
    const m = await show(
      'root = Stack([Text(b.v)])\na = Query("ta", {}, {id: null})\nb = Query("tb", {id: a.id}, {v: "d"})',
      {
        tools: {
          ta: async () => (calls.push("ta"), { id: 7 }),
          tb: async (args: Dict) => (calls.push("tb:" + args["id"]), { v: "B" + args["id"] }),
        },
      },
    );
    await settle(15);
    expect(calls[0]).toBe("ta");
    expect(calls).not.toContain("tb:null");
    expect(text(m)).toBe("B7");
  });

  it("reports query-cycle and runs neither query; the defaults show", async () => {
    let calls = 0;
    const m = await show(
      'root = Stack([Text(a.v)])\na = Query("t", {x: b.v}, {v: "da"})\nb = Query("t", {x: a.v}, {v: "db"})',
      { tools: { t: async () => (calls++, { v: "R" }) } },
    );
    expect(codes(m)).toContain("query-cycle");
    expect(calls).toBe(0);
    expect(text(m)).toBe("da");
  });

  it("discards the result of a request whose arguments are out of date", async () => {
    const resolvers: Record<string, (value: unknown) => void> = {};
    const m = await show(
      'root = Stack([inp, Text(q.a)])\ninp = Input("s", "p", $s)\n$s = "one"\nq = Query("t", {s: $s}, {a: "d"})',
      {
        tools: {
          t: (args: Dict) => new Promise((resolve) => (resolvers[args["s"] as string] = resolve)),
        },
      },
    );
    await type(m, "inp", "two");
    resolvers["two"]!({ a: "TWO" });
    await settle();
    resolvers["one"]!({ a: "ONE" });
    await settle();
    expect(text(m)).toContain("TWO");
    expect(text(m)).not.toContain("ONE");
  });

  it("does not let an expression read the reserved __openui_loading key", async () => {
    const m = await show(
      'root = Stack([Table([Col("c", [q.__openui_loading, q.a])])])\nq = Query("t", {}, {a: "d"})',
      { tools: { t: () => new Promise(() => {}) } },
    );
    expect(JSON.stringify(canonical(m).root)).toContain('"data":[null,"d"]');
  });

  it("runs the query again on its refresh interval", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    let calls = 0;
    const m = await show('root = Stack([Text("n" + q.n)])\nq = Query("t", {}, {n: 0}, 1)', {
      tools: { t: async () => ({ n: ++calls }) },
    });
    expect(calls).toBe(1);
    vi.advanceTimersByTime(1000);
    await settle();
    expect(calls).toBe(2);
    expect(text(m)).toBe("n2");
  });

  it("runs the query again for @Run(query)", async () => {
    let calls = 0;
    const m = await show('root = Stack([b])\nb = Button("r", @Run(q))\nq = Query("t", {}, {})', {
      tools: { t: async () => ({ n: ++calls }) },
    });
    await click(m, "b");
    expect(calls).toBe(2);
  });
});

describe("6.2 Mutations", () => {
  it("runs on @Run, not on load, with its arguments evaluated at that moment", async () => {
    const seen: unknown[] = [];
    const m = await show(
      'root = Stack([inp, b, Text(mu.status), Text("" + mu.data.ok)])\ninp = Input("s", "p", $s)\n$s = "a"\nb = Button("go", @Run(mu))\nmu = Mutation("save", {s: $s})',
      { tools: { save: async (args: Dict) => (seen.push(args), { ok: args["s"] }) } },
    );
    expect(seen).toHaveLength(0);
    expect(text(m)).toContain("idle");
    await type(m, "inp", "zz");
    await click(m, "b");
    expect(json(seen)).toEqual([{ s: "zz" }]);
    expect(text(m)).toContain("success");
    expect(text(m)).toContain("zz");
  });

  it("ends in status error when the tool fails, and a failed run stops the later actions", async () => {
    const m = await show(
      'root = Stack([b, Text(mu.status)])\nb = Button("go", Action([@Run(mu), @Set($after, true)]))\nmu = Mutation("bad", {})',
      {
        tools: {
          bad: async () => {
            throw new Error("boom");
          },
        },
      },
    );
    await click(m, "b");
    expect(text(m)).toContain("error");
    expect(stored(m, "$after") ?? null).toBeNull();
  });

  it("rejects a second run while the first is loading", async () => {
    let calls = 0;
    const m = await show(
      'root = Stack([b])\nb = Button("go", @Run(mu))\nmu = Mutation("slow", {})',
      {
        tools: { slow: () => (calls++, new Promise(() => {})) },
      },
    );
    await click(m, "b");
    await click(m, "b");
    expect(calls).toBe(1);
  });
});

describe("6.3 Actions", () => {
  it("@Reset restores the declared default and sets an undeclared variable to null", async () => {
    const m = await show(
      'root = Stack([inp, b, s])\ninp = Input("q", "p", $q)\n$q = "dflt"\ns = Button("set", @Set($u, 5))\nb = Button("reset", @Reset($q, $u))',
    );
    await type(m, "inp", "changed");
    await click(m, "s");
    expect(stored(m, "$u")).toBe(5);
    await click(m, "b");
    expect([stored(m, "$q"), stored(m, "$u") ?? null]).toEqual(["dflt", null]);
    expect(m.container.querySelector<HTMLInputElement>('[data-input="inp"]')!.value).toBe("dflt");
  });

  it("gives @OpenUrl outside a form an event without formName", async () => {
    const m = await show('root = Stack([b])\n$v = 1\nb = Button("o", @OpenUrl("https://x.y"))');
    await click(m, "b");
    const event = { ...m.events[0]! } as Dict;
    expect([
      event["type"],
      (event["params"] as Dict)["url"],
      event["humanFriendlyMessage"],
      event["formName"] ?? null,
    ]).toEqual(["open_url", "https://x.y", "", null]);
  });
});

describe("6.4 Tools", () => {
  it("matches tool names case-sensitively, reports tool-not-found with the known tools as the hint, and keeps drawing", async () => {
    const m = await show('root = Stack([Text(q.a)])\nq = Query("ListTickets", {}, {a: "d"})', {
      tools: { listTickets: async () => ({ a: "R" }) },
    });
    const error = m.errors().find((e) => e.code === "tool-not-found");
    expect(error).toBeTruthy();
    expect(String(error?.hint ?? "")).toContain("listTickets");
    expect(answerText(m)).toBe("d");
    expect(queryNotice(m)?.textContent).toContain("Some data could not be loaded.");
  });

  it("calls an MCP client given as the toolProvider", async () => {
    const mcp = {
      callTool: async ({ name }: { name: string }) => ({
        content: [{ type: "text", text: JSON.stringify({ a: `MCP:${name}` }) }],
      }),
    };
    const m = await show('root = Stack([Text(q.a)])\nq = Query("t", {}, {a: "d"})', { tools: mcp });
    expect(text(m)).toBe("MCP:t");
  });

  it("keeps the query defaults and reports tool-error when the tool throws", async () => {
    const m = await show('root = Stack([Text(q.a)])\nq = Query("t", {}, {a: "d"})', {
      tools: {
        t: async () => {
          throw new Error("x");
        },
      },
    });
    expect(codes(m).some((code) => code === "tool-error" || code === "mcp-error")).toBe(true);
    expect(answerText(m)).toBe("d");
    expect(queryNotice(m)?.textContent).toContain("Some data could not be loaded.");
  });
});
