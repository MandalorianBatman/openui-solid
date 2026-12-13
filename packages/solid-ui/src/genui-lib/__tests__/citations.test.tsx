// Inline `[n]` citations: TextContent resolves them against the `sources` of its enclosing Card.
import { render } from "@solidjs/web";
import { Parser } from "marked";
import { Renderer } from "openui-solid";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Markdown } from "../../components/_shared/Markdown.js";
import { openuiChatExamples, openuiChatLibrary } from "../../index.js";
import { onCleanup } from "./fixtures/render.js";

const SOURCES = `
s1 = { title: "Paris Guide", sourceName: "Travel World", url: "https://example.org/paris" }
s2 = { title: "Things to Do", sourceName: "Time Out", url: "http://example.org/todo" }`;

/** A chat answer with one TextContent, optionally inside a Card with sources. */
const answer = (text: string, sources = "[s1, s2]") =>
  `root = Card([TextContent(${JSON.stringify(text)})]${sources ? `, ${sources}` : ""})\n${SOURCES}`;

function mount(response: string, isStreaming = false) {
  const [text, setText] = createSignal(response);
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => <Renderer response={text()} isStreaming={isStreaming} library={openuiChatLibrary} />,
    container,
  );
  onCleanup(() => {
    dispose();
    container.remove();
  });
  flush();
  return {
    container,
    set: (value: string) => {
      setText(value);
      flush();
    },
  };
}

const cites = (root: ParentNode) => [...root.querySelectorAll(".oui-cite")];
const paragraph = (root: ParentNode) => root.querySelector(".oui-md p")?.textContent;

describe("inline citations in a Card", () => {
  it("resolves [n] against the card's sources", () => {
    const { container } = mount(answer("Paris is big [1], and busy [2]."));
    expect(paragraph(container)).toBe("Paris is big 1, and busy 2.");
    const [first, second] = cites(container);
    expect(first!.tagName).toBe("SUP");
    const link = first!.querySelector("a")!;
    expect(link.getAttribute("href")).toBe("https://example.org/paris");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("aria-label")).toBe("Source 1: Paris Guide");
    expect(second!.querySelector("a")?.getAttribute("href")).toBe("http://example.org/todo");
  });

  it("supports adjacent citations such as [1][2]", () => {
    const { container } = mount(answer("Both agree [1][2]."));
    expect(cites(container)).toHaveLength(2);
    expect(paragraph(container)).toBe("Both agree 12.");
  });

  it("leaves [n] as written when the card has no sources", () => {
    const { container } = mount(answer("See [1].", ""));
    expect(cites(container)).toHaveLength(0);
    expect(paragraph(container)).toBe("See [1].");
  });

  it("leaves [n] as written when the number has no source", () => {
    const { container } = mount(answer("Known [1], unknown [3], zero [0], long [1234]."));
    expect(cites(container)).toHaveLength(1);
    expect(paragraph(container)).toBe("Known 1, unknown [3], zero [0], long [1234].");
  });

  it("leaves [n] inside code as written", () => {
    const { container } = mount(answer("Inline `[1]` code.\n\n```\nlist[1] = [2]\n```"));
    expect(cites(container)).toHaveLength(0);
    expect(container.querySelector("code")?.textContent).toBe("[1]");
    expect(container.querySelector("pre")?.textContent).toContain("list[1] = [2]");
  });

  it("does not touch a real markdown link or reference", () => {
    const { container } = mount(
      answer(
        "A [1](https://example.org/x) link, a [text][1] reference and [2][].\n\n[1]: https://example.org/ref",
      ),
    );
    expect(cites(container)).toHaveLength(0);
    const hrefs = [...container.querySelectorAll(".oui-md a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["https://example.org/x", "https://example.org/ref"]);
  });

  it("does not nest a citation in a link's text", () => {
    const { container } = mount(answer("[see [1]](https://example.org/x)"));
    expect(cites(container)).toHaveLength(0);
    expect(container.querySelectorAll(".oui-md a")).toHaveLength(1);
  });

  it("shows a source without a safe address as a plain number", () => {
    const sources = `[{ title: "Local", sourceName: "A", url: "javascript:alert(1)" }, { title: "Same-host trick", sourceName: "B", url: "//evil.example/x" }, { title: "None", sourceName: "C" }]`;
    const { container } = mount(answer("One [1], two [2], three [3].", sources));
    expect(cites(container)).toHaveLength(3);
    expect(container.querySelector(".oui-cite a")).toBeNull();
    expect(cites(container)[0]!.getAttribute("title")).toBe("Source 1: Local");
    expect(paragraph(container)).toBe("One 1, two 2, three 3.");
  });

  it("shows a citation when its source arrives after the text, leaving other blocks alone", () => {
    const text = "Plain first block.\n\nCited here [1].";
    const { container, set } = mount(answer(text, ""), true);
    expect(cites(container)).toHaveLength(0);
    expect(container.textContent).toContain("Cited here [1].");
    const firstBlock = container.querySelector(".oui-md__block p");
    const parse = vi.spyOn(Parser, "parse");
    set(answer(text));
    expect(cites(container)).toHaveLength(1);
    expect(container.querySelector(".oui-md__block p")).toBe(firstBlock);
    // Only the block that holds the citation is parsed again.
    expect(parse).toHaveBeenCalledTimes(1);
    parse.mockRestore();
  });

  it("links a source in the strip only when it is an absolute http(s) address, as a citation does", () => {
    const sources = `[{ title: "A", sourceName: "A", url: "https://example.org/a" }, { title: "B", sourceName: "B", url: "/local" }, { title: "C", sourceName: "C", url: "mailto:me@example.org" }]`;
    const { container } = mount(answer("One [1], two [2], three [3].", sources));
    const cards = [...container.querySelectorAll(".oui-sources__card")];
    expect(cards.map((card) => card.tagName)).toEqual(["A", "SPAN", "SPAN"]);
    expect(cards[0]!.getAttribute("href")).toBe("https://example.org/a");
    expect(container.querySelectorAll(".oui-cite a")).toHaveLength(1);
  });

  it("numbers each source in the strip", () => {
    const { container } = mount(answer("Text [1]."));
    const numbers = [...container.querySelectorAll(".oui-sources__number")].map(
      (n) => n.textContent,
    );
    expect(numbers).toEqual(["1", "2"]);
    const items = [...container.querySelectorAll(".oui-sources__item > a")];
    expect(items.map((a) => a.getAttribute("href"))).toEqual([
      "https://example.org/paris",
      "http://example.org/todo",
    ]);
  });

  it("draws a source without a safe address as a box, not a link", () => {
    const { container } = mount(
      answer("Text.", `[{ title: "T", sourceName: "N", url: "javascript:alert(1)" }]`),
    );
    const card = container.querySelector(".oui-sources__item > *")!;
    expect(card.tagName).toBe("SPAN");
    expect(card.classList.contains("oui-sources__card")).toBe(true);
    expect(card.classList.contains("oui-sources__card--link")).toBe(false);
    expect(card.querySelector(".oui-sources__number")?.textContent).toBe("1");
  });
});

describe("inline citations elsewhere", () => {
  it("are not resolved without an enclosing Card", () => {
    const { container } = mount('root = TextContent("See [1].")');
    expect(cites(container)).toHaveLength(0);
    expect(paragraph(container)).toBe("See [1].");
  });

  it("show in every official example that cites its sources", () => {
    const cited = openuiChatExamples.filter((example) => /TextContent\([^)]*\[\d\]/.test(example));
    expect(cited.length).toBeGreaterThan(0);
    for (const example of cited) {
      const { container } = mount(example.replace(/^Example \d+ — [^\n]*\n\n/, "").trim());
      expect(cites(container).length).toBeGreaterThan(0);
      expect(container.querySelector(".oui-md")?.textContent).not.toMatch(/\[\d\]/);
      for (const link of container.querySelectorAll(".oui-cite a")) {
        expect(link.getAttribute("href")).toMatch(/^https?:\/\//);
      }
    }
  });
});

describe("what the citation step lets through", () => {
  const html = (text: string, citations = [{ title: "T", url: "https://example.org/t" }]) => {
    const container = document.createElement("div");
    document.body.append(container);
    const dispose = render(() => <Markdown text={text} citations={() => citations} />, container);
    onCleanup(() => {
      dispose();
      container.remove();
    });
    flush();
    return container;
  };

  it("builds a citation only from a bare number, whatever the model writes in the element", () => {
    const c = html(
      '<oui-cite onclick="alert(1)" class="x">1</oui-cite> <oui-cite>1<b>x</b></oui-cite> [1]',
    );
    expect(c.querySelector("[onclick], b")).toBeNull();
    expect(c.querySelector("oui-cite")).toBeNull();
    expect(cites(c)).toHaveLength(2);
    expect(c.textContent?.replace(/\s+/g, " ").trim()).toBe("1 1");
  });

  it("cannot place the marker inside an attribute", () => {
    const c = html('<span title="<oui-cite>1</oui-cite>">x</span>');
    expect(c.querySelector("span")?.hasAttribute("title")).toBe(false);
    expect(cites(c)).toHaveLength(0);
  });

  it("escapes a source's title", () => {
    const c = html("[1]", [
      { title: '"><img src=x onerror=alert(1)>', url: "https://example.org/t" },
    ]);
    expect(c.querySelector("img, [onerror]")).toBeNull();
    expect(c.querySelector(".oui-cite a")?.getAttribute("aria-label")).toBe(
      'Source 1: "><img src=x onerror=alert(1)>',
    );
  });

  it("leaves [n] as text inside a link instead of nesting a link in it", () => {
    for (const text of [
      '<a href="https://x.example"><oui-cite>1</oui-cite></a>',
      "[see [1]](https://x.example)",
    ]) {
      const c = html(text);
      expect(cites(c)).toHaveLength(0);
      expect(c.querySelectorAll("a")).toHaveLength(1);
      expect(c.querySelector("a")?.textContent).toMatch(/\[1\]$/);
    }
  });
});
