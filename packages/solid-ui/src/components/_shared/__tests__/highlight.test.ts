import { describe, expect, it } from "vitest";
import { highlight, highlightLines, isKnownLanguage, type TokenType } from "../highlight.js";

/** The text of the tokens of `type`, in order. */
const of = (code: string, language: string | undefined, type: TokenType) =>
  highlight(code, language)
    .filter((t) => t.type === type)
    .map((t) => t.text);

describe("highlight: language families", () => {
  it("highlights JavaScript and TypeScript", () => {
    const code = "const n = 42; // answer\nlet s = `a\nb`; /* x */ interface I {}";
    for (const language of ["js", "jsx"]) {
      expect(of(code, language, "keyword")).toEqual(["const", "let"]);
    }
    expect(of(code, "ts", "keyword")).toEqual(["const", "let", "interface"]);
    expect(of(code, "tsx", "number")).toEqual(["42"]);
    expect(of(code, "js", "comment")).toEqual(["// answer", "/* x */"]);
    expect(of(code, "js", "string")).toEqual(["`a\nb`"]);
  });

  it("highlights JSON", () => {
    const code = '{"a": [1, -2.5e3, true, null]}';
    expect(of(code, "json", "string")).toEqual(['"a"']);
    expect(of(code, "json", "number")).toEqual(["1", "2.5e3"]);
    expect(of(code, "json", "keyword")).toEqual(["true", "null"]);
  });

  it("highlights Python with # comments and triple-quoted strings", () => {
    const code = 'def f(x):\n    """doc\n    more"""  # note\n    return None';
    expect(of(code, "python", "keyword")).toEqual(["def", "return", "None"]);
    expect(of(code, "python", "string")).toEqual(['"""doc\n    more"""']);
    expect(of(code, "py", "comment")).toEqual(["# note"]);
  });

  it("highlights shell scripts", () => {
    const code = 'if [ -f "$F" ]; then echo hi # done\nfi';
    expect(of(code, "bash", "keyword")).toEqual(["if", "then", "echo", "fi"]);
    expect(of(code, "sh", "string")).toEqual(['"$F"']);
    expect(of(code, "shell", "comment")).toEqual(["# done"]);
  });

  it("highlights markup: tags, attributes, comments, and leaves text plain", () => {
    const code = '<!-- c --><a href="x">it\'s 5</a>';
    expect(of(code, "html", "comment")).toEqual(["<!-- c -->"]);
    expect(of(code, "html", "keyword")).toEqual(["a", "a"]);
    expect(of(code, "xml", "string")).toEqual(['"x"']);
    // The apostrophe and the digit in the text are not a string and a number.
    expect(of(code, "html", "number")).toEqual([]);
  });

  it("highlights CSS", () => {
    const code = "@media (x) { a { color: #fff; margin: 10px /* c */; } }";
    expect(of(code, "css", "keyword")).toEqual(["@media"]);
    expect(of(code, "css", "number")).toEqual(["#fff", "10px"]);
    expect(of(code, "css", "comment")).toEqual(["/* c */"]);
  });

  it("highlights SQL keywords in any case, with -- comments", () => {
    const code = "Select id FROM t -- all\nwhere x = 'a'";
    expect(of(code, "sql", "keyword")).toEqual(["Select", "FROM", "where"]);
    expect(of(code, "sql", "comment")).toEqual(["-- all"]);
    expect(of(code, "sql", "string")).toEqual(["'a'"]);
  });

  it("highlights Go, Rust and Java", () => {
    expect(of('func main() { x := "s" } // end', "go", "keyword")).toEqual(["func"]);
    expect(of("raw := `a\nb`", "go", "string")).toEqual(["`a\nb`"]);
    // A lifetime is not a character literal.
    expect(of("fn f<'a>(c: char) { let x = 'z'; }", "rust", "string")).toEqual(["'z'"]);
    expect(of("fn f<'a>() {}", "rust", "keyword")).toEqual(["fn"]);
    expect(of('public class A { String s = "x"; }', "java", "keyword")).toEqual([
      "public",
      "class",
      "String",
    ]);
  });

  it("highlights YAML", () => {
    const code = "name: 'x' # c\nok: true\nn: 3";
    expect(of(code, "yaml", "string")).toEqual(["'x'"]);
    expect(of(code, "yml", "comment")).toEqual(["# c"]);
    expect(of(code, "yaml", "keyword")).toEqual(["true"]);
    expect(of(code, "yaml", "number")).toEqual(["3"]);
  });

  it("falls back to a generic grammar for an unknown or missing language", () => {
    const code = 'if x: return "s" // c\n# d\n/* e */ 7';
    for (const language of ["brainfuck", undefined, ""]) {
      expect(of(code, language, "keyword")).toEqual(["if", "return"]);
      expect(of(code, language, "comment")).toEqual(["// c", "# d", "/* e */"]);
      expect(of(code, language, "string")).toEqual(['"s"']);
      expect(of(code, language, "number")).toEqual(["7"]);
    }
  });

  it("matches the language name without regard to case or spacing", () => {
    expect(of("const a", " TypeScript ", "keyword")).toEqual(["const"]);
  });
});

describe("highlight: robustness", () => {
  it("keeps every character: the tokens concatenate back to the input", () => {
    const code = 'const s = "a\\"b"; // c\n/* d */ <x> `e` 0xFF 1.5e3 $ ü';
    for (const language of ["js", "html", "python", "sql", "rust", undefined]) {
      expect(
        highlight(code, language)
          .map((t) => t.text)
          .join(""),
      ).toBe(code);
    }
  });

  it("highlights half-written code as far as it goes, without throwing", () => {
    expect(of('x = "abc', "js", "string")).toEqual(['"abc']);
    expect(of('x = "abc\ny = 1', "js", "string")).toEqual(['"abc']);
    expect(of("a /* open\nstill", "js", "comment")).toEqual(["/* open\nstill"]);
    expect(of("s = `open\nstill", "js", "string")).toEqual(["`open\nstill"]);
    expect(of('s = """open\nstill', "python", "string")).toEqual(['"""open\nstill']);
    expect(of("<!-- open", "html", "comment")).toEqual(["<!-- open"]);
    expect(highlight('<a href="x', "html").length).toBeGreaterThan(0);
    expect(of("x = 'a\\", "js", "string")).toEqual(["'a\\"]);
    expect(() => highlight("0x", "js")).not.toThrow();
    expect(() => highlight("", "js")).not.toThrow();
  });

  it("is linear: a megabyte of pathological input is tokenised quickly", () => {
    const inputs = [
      '"\\'.repeat(250_000),
      "/*".repeat(250_000),
      "1".repeat(500_000),
      "<a ".repeat(170_000),
    ];
    // Linear takes well under a second in all, so the budget only catches quadratic behaviour.
    const start = performance.now();
    for (const language of ["js", "python", "css", "rust", "html", "sql", "bash"]) {
      for (const input of inputs) highlight(input, language);
    }
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 30_000);
});

describe("highlightLines", () => {
  it("splits tokens (including multi-line ones) into lines", () => {
    const lines = highlightLines("a /* x\ny */ b\n", "js");
    expect(lines.map((l) => l.map((t) => t.text).join(""))).toEqual(["a /* x", "y */ b", ""]);
    expect(lines[0]!.map((t) => t.type)).toEqual(["plain", "comment"]);
    expect(lines[1]![0]).toEqual({ type: "comment", text: "y */" });
  });

  it("returns one empty line for no code", () => {
    expect(highlightLines("", "js")).toEqual([[]]);
  });
});

describe("isKnownLanguage", () => {
  it("is true for a language with a grammar, whatever its case or padding", () => {
    expect(isKnownLanguage("ts")).toBe(true);
    expect(isKnownLanguage(" Python ")).toBe(true);
  });

  it("is false for any other name, including names an object inherits", () => {
    for (const name of ["", "cobol", "constructor", "__proto__", "toString"]) {
      expect(isKnownLanguage(name)).toBe(false);
    }
  });

  it("highlights an inherited name with the generic grammar instead of failing", () => {
    expect(of("if x", "constructor", "keyword")).toEqual(["if"]);
  });
});
