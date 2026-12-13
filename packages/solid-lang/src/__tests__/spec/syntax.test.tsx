// OpenUI Lang 1.0, language.md sections 1.2 to 1.5 (source text, lexical rules, statements and
// expressions): the rules the upstream fixtures do not cover, through the Solid <Renderer>.
import { describe, expect, it } from "vitest";
import { dataOf, evaluated, show, text } from "./helpers.js";

describe("1.2 Source text", () => {
  it("takes the program from a fence and ignores the prose around it", async () => {
    const m = await show(
      'Here you go:\n```openui\nroot = Stack([Text("in")])\n```\nHope it helps "quote".',
    );
    expect(text(m)).toBe("in");
  });

  it("accepts code on the opening fence line", async () => {
    const m = await show('```openui root = Stack([Text("x")])\n```');
    expect(text(m)).toBe("x");
  });

  it("skips a fence tagged openui-js", async () => {
    const m = await show(
      '```openui\nroot = Stack([Text("a")])\n```\n```openui-js\nroot = Stack([Text("js")])\n```',
    );
    expect(text(m)).toBe("a");
  });

  it("does not take inline triple backticks for a fence", async () => {
    const m = await show('Use ```x``` here\n```\nroot = Stack([Text("z")])\n```');
    expect(text(m)).toBe("z");
  });

  it("runs an unterminated fence to the end of the text", async () => {
    const m = await show('```openui\nroot = Stack([Text("u")])');
    expect(text(m)).toBe("u");
  });

  it("keeps a fence line inside a string as string content", async () => {
    expect(await dataOf(["s"], 's = "a\n```\nb"')).toEqual(["a\n```\nb"]);
  });

  it("reads text after the program, such as a stray fence or a js helper, as outside text", async () => {
    const m = await show('root = Stack([Text("o")])\n```\n```js\nconsole.log(1)\n```');
    expect(text(m)).toBe("o");
  });
});

describe("1.3 Lexical rules", () => {
  it("reads decimals, exponents and negative numbers", async () => {
    expect(await dataOf(["1.5", "1e3", "2E-1", "-4"])).toEqual([1.5, 1000, 0.2, -4]);
  });

  it("reads a single & as && and a single | as ||", async () => {
    expect(await dataOf(["true & false", "false | 7"])).toEqual([false, 7]);
  });

  it("reads true, false and null as keywords", async () => {
    expect(await dataOf(["true", "false", "null"])).toEqual([true, false, null]);
  });
});

describe("1.4 Statements", () => {
  it("continues a statement across newlines inside brackets and strings", async () => {
    expect(await dataOf(['"line1\nline2"', "[\n1,\n2\n]"])).toEqual(["line1\nline2", [1, 2]]);
  });

  it("skips lines that are not statements without reporting an error", async () => {
    const result = await evaluated(["1"], "this is prose\n= nothing");
    expect(result.data).toEqual([1]);
    expect(result.errors).toEqual([]);
  });
});

describe("1.5 Expressions", () => {
  it("makes commas optional and allows a trailing comma", async () => {
    expect(await dataOf(["[1 2 3]", "[4, 5,]", "{a: 1 b: 2,}"])).toEqual([
      [1, 2, 3],
      [4, 5],
      { a: 1, b: 2 },
    ]);
  });

  it("indexes an object with the value of another expression", async () => {
    expect(await dataOf(["o[k]"], 'o = {z: 5}\nk = "z"')).toEqual([5]);
  });

  it("stacks unary operators", async () => {
    expect(await dataOf(["!!1", "- -2", "!-0"])).toEqual([true, 2, true]);
  });

  it("continues a ternary on lines that start with ? and :", async () => {
    expect(await dataOf(["s"], 's = 1 > 0\n  ? "yes"\n  : "no"')).toEqual(["yes"]);
  });

  it("associates a ternary to the right", async () => {
    expect(await dataOf(["false ? 1 : true ? 2 : 3"])).toEqual([2]);
  });

  it("reads a built-in name in lowercase as a different, unknown function", async () => {
    const result = await evaluated(["@count([1, 2, 3])", "1"]);
    expect(result.errors.map((e) => e.code)).toEqual(["unknown-function"]);
    expect(result.data).toEqual([1]);
  });

  // lang-core 1.3.0 keeps the arguments of `Count(...)` as an extra element of the list.
  it.fails(
    "known deviation (lang-core 1.3.0): a function name without @ is an unresolved reference",
    async () => {
      const result = await evaluated(["Count([1, 2])", "9"]);
      expect(result.data).toEqual([9]);
      expect(result.unresolved).toContain("Count");
    },
  );
});
