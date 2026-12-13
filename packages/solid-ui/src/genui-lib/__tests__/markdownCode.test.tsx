import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Markdown } from "../../components/_shared/Markdown.js";
import { highlight } from "../../components/_shared/highlight.js";
import { onCleanup } from "./fixtures/render.js";

vi.mock("../../components/_shared/highlight.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../components/_shared/highlight.js")>();
  return { ...actual, highlight: vi.fn(actual.highlight) };
});

function mount(initial: string, citations: { title?: string; url?: string }[] = []) {
  const [text, setText] = createSignal(initial);
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(() => <Markdown text={text()} citations={() => citations} />, container);
  onCleanup(() => {
    dispose();
    container.remove();
  });
  flush();
  const set = (value: string) => {
    setText(value);
    flush();
  };
  return { container, set };
}

const htmlOf = (text: string) => mount(text).container.innerHTML;
const fence = (language: string, code: string) => `\`\`\`${language}\n${code}\n\`\`\``;
const tokens = (root: ParentNode) => [...root.querySelectorAll("pre code .oui-code__tok")];
const SOURCE = 'const answer = 42; // done\nconst text = "a < b";';

/** Every class and attribute left in `root` is one this library writes, whatever the input was. */
function expectOnlyOwnMarkup(root: Element) {
  const classes = /^(oui-md|oui-md__block|language-[\w+-]+|oui-code__tok( oui-code__tok--\w+)?)$/;
  for (const element of root.querySelectorAll("*")) {
    expect(["PRE", "CODE", "SPAN", "DIV", "P", "SUP", "A", "H1"]).toContain(element.tagName);
    for (const { name, value } of element.attributes) {
      expect(["class", "href", "target", "rel", "title", "aria-label"]).toContain(name);
      if (name === "class" && element.tagName !== "SUP") expect(value).toMatch(classes);
    }
  }
  expect(root.querySelector("script, img, iframe, style")).toBeNull();
}

describe("Markdown fenced code: highlighting", () => {
  it("draws a known language with the token classes of CodeBlock", () => {
    const { container } = mount(fence("ts", SOURCE));
    const drawn = tokens(container).map((el) => [el.className, el.textContent]);
    expect(drawn).toEqual(
      highlight(`${SOURCE}\n`, "ts").map(({ type, text }) => [
        `oui-code__tok oui-code__tok--${type}`,
        text,
      ]),
    );
    expect(container.querySelector("pre code")?.textContent).toBe(`${SOURCE}\n`);
    expect(container.querySelector("code")?.className).toBe("language-ts");
    expect(tokens(container).some((el) => el.matches(".oui-code__tok--keyword"))).toBe(true);
  });

  it("draws an unknown or missing language as plain text, as before", () => {
    expect(htmlOf(fence("nosuchlang", "a < b"))).toBe(
      '<div class="oui-md"><div class="oui-md__block"><pre><code class="language-nosuchlang">a &lt; b\n</code></pre>\n</div></div>',
    );
    expect(htmlOf(fence("", "a < b"))).toBe(
      '<div class="oui-md"><div class="oui-md__block"><pre><code>a &lt; b\n</code></pre>\n</div></div>',
    );
  });

  it("matches the language name case-insensitively, as CodeBlock does", () => {
    expect(tokens(mount(fence("TS", SOURCE)).container).length).toBeGreaterThan(0);
  });

  it("highlights a fence inside a quote or a list", () => {
    const quote = "> ```js\n> let x = 1;\n> ```";
    const list = "- item\n\n  ```py\n  def f(): pass\n  ```";
    const { container } = mount(`${quote}\n\n${list}`);
    expect(container.querySelectorAll("blockquote .oui-code__tok--keyword")).toHaveLength(1);
    expect(container.querySelectorAll("li .oui-code__tok--keyword")).toHaveLength(2);
  });

  it("leaves everything outside fences as it was", () => {
    const { container } = mount("# T\n\nSome `inline` and **bold**.\n\n    indented code\n");
    expect(tokens(container)).toHaveLength(0);
    expect(container.querySelector("pre code")?.getAttribute("class")).toBeNull();
  });
});

describe("Markdown fenced code: the language string", () => {
  const LANGUAGES = [
    'js"><img src=x onerror=alert(1)>',
    'js" onmouseover="alert(1)',
    "js class=oui-code__tok--keyword",
    "js'><script>alert(1)</script>",
    "js<b>x</b>",
    "ts onload=alert(1) extra words",
    "__proto__",
    "constructor",
    "toString",
    "hasOwnProperty",
    "j&#115;",
    "language-js",
  ];

  for (const language of LANGUAGES) {
    it(`never reaches the markup: ${language}`, () => {
      const { container } = mount(fence(language, "const a = 1;"));
      expectOnlyOwnMarkup(container);
      expect(container.querySelector("pre code")?.textContent).toBe("const a = 1;\n");
    });
  }

  it("selects a grammar by exact name only", () => {
    expect(tokens(mount(fence("constructor", "const a = 1;")).container)).toHaveLength(0);
    expect(tokens(mount(fence("js x=y", "const a = 1;")).container).length).toBeGreaterThan(0);
  });
});

describe("Markdown fenced code: the code text", () => {
  const CODE = [
    "</code></pre><script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "&lt;b&gt; &amp; &#60;script&#62; &nbsp;",
    "<oui-cite>1</oui-cite> <oui-cite>",
    '"><span class="oui-code__tok">x</span>',
    "<!-- c --> <style>*{}</style>",
  ];

  for (const code of CODE) {
    it(`stays text: ${code}`, () => {
      for (const language of ["js", "html", "css"]) {
        const { container } = mount(fence(language, code));
        expectOnlyOwnMarkup(container);
        expect(container.querySelector("pre code")?.textContent).toBe(`${code}\n`);
        expect(container.querySelectorAll("pre")).toHaveLength(1);
      }
    });
  }

  it("keeps a [1] marker in code as literal text, with sources present", () => {
    const { container } = mount(`See [1].\n\n${fence("js", "const a = list[1];\n[1]")}`, [
      { title: "T", url: "https://example.org" },
    ]);
    expect(container.querySelectorAll(".oui-cite")).toHaveLength(1);
    expect(container.querySelector("pre code")?.textContent).toBe("const a = list[1];\n[1]\n");
    expect(container.querySelector("pre .oui-cite")).toBeNull();
  });

  it("does not take a fence-like string out of an attribute", () => {
    const attack = '<a title=\'<pre><code class="language-js">x</code></pre>\' href="#">l</a>';
    const { container } = mount(attack);
    expectOnlyOwnMarkup(container);
    expect(container.querySelector("a")?.getAttribute("title")).toBe(
      '<pre><code class="language-js">x</code></pre>',
    );
    expect(container.querySelectorAll("pre")).toHaveLength(0);
  });
});

describe("Markdown fenced code: streaming", () => {
  const DOCUMENT = [
    "Intro with a [link][r].",
    fence("ts", SOURCE),
    "Between.",
    fence("py", 'def f():\n    return "x"  # note'),
    "[r]: https://example.org",
    '```json\n{ "a": [1, 2',
  ].join("\n\n");

  it("gives, after every chunk, what rendering the text so far at once gives", () => {
    const { container, set } = mount("");
    for (let end = 1; end <= DOCUMENT.length; end++) {
      set(DOCUMENT.slice(0, end));
      expect(container.innerHTML).toBe(htmlOf(DOCUMENT.slice(0, end)));
    }
  });

  it("splits cleanly in the opening fence, the language word and the closing fence", () => {
    const text = "```javascript\nlet a = 1;\n```\n\nafter";
    for (const cut of [
      1,
      2,
      3,
      4,
      8,
      13,
      14,
      text.indexOf("\n```") + 2,
      text.indexOf("\n```") + 4,
    ]) {
      const { container, set } = mount(text.slice(0, cut));
      set(text);
      expect(container.innerHTML).toBe(htmlOf(text));
    }
  });

  it("draws an unterminated fence as highlighted code as it grows", () => {
    const { container, set } = mount("```js\nconst a = 1");
    expect(container.querySelectorAll(".oui-code__tok--keyword")).toHaveLength(1);
    set("```js\nconst a = 1;\nreturn a");
    expect(container.querySelectorAll(".oui-code__tok--keyword")).toHaveLength(2);
    expect(container.querySelectorAll("pre")).toHaveLength(1);
  });
});

describe("Markdown fenced code: limits and cost", () => {
  it("draws a block over the size cap plain", () => {
    const line = "const a = 1;\n";
    const small = mount(fence("js", line.repeat(1000))).container;
    const large = mount(fence("js", line.repeat(2000))).container;
    expect(tokens(small).length).toBeGreaterThan(0);
    expect(tokens(large)).toHaveLength(0);
    expect(large.querySelector("pre code")?.textContent).toBe(`${line.repeat(2000)}\n`);
    expect(large.querySelector("code")?.className).toBe("language-js");
  });

  it("tokenizes only the block that changed while a fence streams", () => {
    const closed = Array.from({ length: 100 }, (_, i) => fence("js", `const n${i} = ${i};`));
    const { set } = mount(closed.join("\n\n"));
    expect(highlight).toHaveBeenCalled();
    const growing = "```js\n" + "const a = 1;\n".repeat(50);
    const chunks = 50;
    vi.mocked(highlight).mockClear();
    for (let i = 1; i <= chunks; i++) {
      set(
        `${closed.join("\n\n")}\n\n${growing.slice(0, Math.floor((growing.length * i) / chunks))}`,
      );
    }
    // One call per chunk for the growing block, none for the hundred finished ones.
    expect(vi.mocked(highlight).mock.calls.length).toBeLessThanOrEqual(chunks + 1);
  });
});
