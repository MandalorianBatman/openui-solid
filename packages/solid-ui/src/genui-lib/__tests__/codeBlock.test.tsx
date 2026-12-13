import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { renderAnswer, renderAnswerNow } from "./fixtures/render.js";

const tokens = (c: HTMLElement, type: string) =>
  [...c.querySelectorAll(`.oui-code__tok--${type}`)].map((t) => t.textContent);

describe("CodeBlock", () => {
  it("draws tokens as classed spans and keeps the code text intact", () => {
    const code = 'const n = 1; // hi\\nlet s = \\"x\\"';
    const { container: c } = renderAnswerNow(`root = CodeBlock("ts", "${code}")`);
    expect(tokens(c, "keyword")).toEqual(["const", "let"]);
    expect(tokens(c, "number")).toEqual(["1"]);
    expect(tokens(c, "comment")).toEqual(["// hi"]);
    expect(tokens(c, "string")).toEqual(['"x"']);
    expect(c.querySelector("code")!.textContent).toBe('const n = 1; // hi\nlet s = "x"');
    expect(c.querySelectorAll(".oui-code__line")).toHaveLength(2);
  });

  it("highlights an unknown language with the generic grammar", () => {
    const { container: c } = renderAnswerNow('root = CodeBlock("zig", "if x return 3")');
    expect(tokens(c, "keyword")).toEqual(["if", "return"]);
  });

  it("keeps earlier lines' elements while the code streams in", () => {
    const first = 'root = CodeBlock("js", "const a = 1;\\nlet b';
    const { container: c, setResponse, setStreaming } = renderAnswer(first, { isStreaming: true });
    flush();
    const line = c.querySelector(".oui-code__line")!;
    const keyword = line.querySelector(".oui-code__tok--keyword")!;
    expect(keyword.textContent).toBe("const");

    setResponse(`${first} = 2;\\nreturn \\"unfinished`);
    flush();
    expect(c.querySelectorAll(".oui-code__line")).toHaveLength(3);
    expect(c.querySelector(".oui-code__line")).toBe(line);
    expect(line.querySelector(".oui-code__tok--keyword")).toBe(keyword);
    // The half-written string is already coloured.
    expect(tokens(c, "string")).toEqual(['"unfinished']);

    setResponse(`${first} = 2;\\nreturn \\"done\\"")`);
    setStreaming(false);
    flush();
    expect(c.querySelector(".oui-code__line")).toBe(line);
    expect(tokens(c, "string")).toEqual(['"done"']);
  });

  it("draws tokens as elements, not from markup", () => {
    const markup = vi.spyOn(Element.prototype, "innerHTML", "set");
    const { container: c } = renderAnswerNow('root = CodeBlock("js", "<b>const</b> x")');
    expect(c.querySelector("code b")).toBeNull();
    expect(c.querySelector("code")!.textContent).toBe("<b>const</b> x");
    expect(markup).not.toHaveBeenCalled();
    markup.mockRestore();
  });
});
