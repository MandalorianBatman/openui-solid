// OpenUI Lang 1.0, language.md sections 4 and 5 (streaming and state), through the Solid <Renderer>.
import { describe, expect, it } from "vitest";
import { dataOf, mountRenderer, settle, show, stored, text, type } from "./helpers.js";

describe("4 Streaming", () => {
  it("does not run a query while the answer streams, and runs it when the stream ends", async () => {
    let calls = 0;
    const m = mountRenderer({
      streaming: true,
      tools: { t: async () => (calls++, { a: "R" }) },
    });
    m.setResponse('root = Stack([Text(q.a)])\nq = Query("t", {}, {a: "d"})\n');
    await settle();
    expect(calls).toBe(0);
    m.setStreaming(false);
    await settle();
    expect(calls).toBe(1);
    expect(text(m)).toBe("R");
  });

  // lang-core 1.3.0 reads a query reference as null, not as its declared defaults, while streaming.
  it.fails(
    "known deviation (lang-core 1.3.0): a query reference reads its declared defaults while streaming",
    async () => {
      const m = mountRenderer({ streaming: true, tools: { t: async () => ({ a: "R" }) } });
      m.setResponse('root = Stack([Text(q.a)])\nq = Query("t", {}, {a: "d"})\n');
      await settle();
      expect(text(m)).toBe("d");
    },
  );

  it("keeps a completed statement while a later statement of the same name is still incomplete", async () => {
    const m = mountRenderer({ streaming: true });
    m.setResponse('root = Stack([t])\nt = Text("first")\nt = Text("sec');
    await settle();
    const midStream = text(m);
    m.setResponse('root = Stack([t])\nt = Text("first")\nt = Text("second")');
    m.setStreaming(false);
    await settle();
    expect([midStream, text(m)]).toEqual(["first", "second"]);
  });

  it("draws every prefix of a rich program without throwing and reports no error at the end", async () => {
    const program =
      'root = Stack([h, f, t])\nh = Text("Hi \\"you\\"", "heading")\n$n = 2\nf = Form("f", [Input("a", "A", $n, {required: true}), Button("Go", Action([@Set($n, $n + 1), @ToAssistant("go", {x: [1, 2]})]))])\nt = Table([Col("c", @Sort([3, 1, 2], "", "desc"))])\n';
    const m = mountRenderer({ streaming: true });
    for (let end = 1; end <= program.length; end++) m.setResponse(program.slice(0, end));
    m.setStreaming(false);
    await settle();
    expect(m.thrown).toEqual([]);
    expect(m.errors()).toEqual([]);
    expect(text(m)).toContain("Go");
  });
});

describe("5.1 State declarations", () => {
  it("evaluates a default once, in order: a later declaration reads as null", async () => {
    expect(
      await dataOf(
        ["$a", "$b", "$c", "$d"],
        '$a = 1 + 2\n$b = $a * 2\n$c = $late\n$late = 5\n$d = @Upper("x")',
      ),
    ).toEqual([3, 6, null, null]);
  });

  it("applies persisted host state over the declared defaults", async () => {
    const m = await show('root = Stack([Text($v)])\n$v = "default"', {
      initialState: { $v: "restored" },
    });
    expect(text(m)).toBe("restored");
  });

  it("replaces a truncated default when the whole statement arrives", async () => {
    const m = mountRenderer({ streaming: true });
    m.setResponse('root = Stack([Input("q", "p", $q)])\n$q = "hel');
    await settle();
    m.setResponse('root = Stack([Input("q", "p", $q)])\n$q = "hello"\n');
    m.setStreaming(false);
    await settle();
    expect(stored(m, "$q")).toBe("hello");
  });

  it("keeps a value the user changed when the program is parsed again", async () => {
    const program = (extra: string) =>
      `root = Stack([inp${extra}])\ninp = Input("q", "p", $q)\n$q = "dflt"\n`;
    const m = await show(program(""));
    await type(m, "inp", "typed");
    m.setResponse(program(', Text("more")'));
    await settle();
    expect(stored(m, "$q")).toBe("typed");
    expect(m.container.querySelector<HTMLInputElement>('[data-input="inp"]')!.value).toBe("typed");
  });

  it("never deletes a store key when a later answer no longer declares it", async () => {
    const m = await show('root = Stack([Text($v)])\n$v = "x"');
    m.setResponse('root = Stack([Text("gone")])');
    await settle();
    expect(stored(m, "$v")).toBe("x");
  });

  it("calls onStateUpdate for a change by the user, not for declared defaults", async () => {
    const m = await show('root = Stack([inp])\ninp = Input("q", "p", $q)\n$q = "d"');
    expect(m.states).toHaveLength(0);
    await type(m, "inp", "z");
    expect(m.states.at(-1)?.["$q"]).toBe("z");
  });
});

describe("5.2 Binding", () => {
  it("lets a $variable in a prop that is not bindable read the value and follow its changes", async () => {
    const m = await show(
      'root = Stack([inp, Text("v=" + $q)])\ninp = Input("q", "p", $q)\n$q = "a"',
    );
    await type(m, "inp", "b");
    expect(text(m)).toContain("v=b");
  });
});
