import { isServer } from "@solidjs/web";
import DOMPurify from "dompurify";
import {
  Lexer,
  Marked,
  Parser,
  type Links,
  type Token,
  type TokenizerAndRendererExtension,
} from "marked";
import {
  createMemo,
  createSignal,
  For,
  isHydrating,
  onSettled,
  Show,
  type Accessor,
} from "solid-js";
import { highlight, isKnownLanguage, type Token as CodeToken } from "./highlight.js";
import { httpUrl, safeUrl, type UrlKind } from "./utils/safeUrl.js";

/** A source a `[n]` in the text can point at: `n` is its 1-based position. */
export type CitationSource = { title?: string; url?: string };
type Citation = { label: string; href?: string };

// `[n]` as the extension below finds it, and the element it writes. The sanitiser lets through
// just the bare number in that element; `completeCitations` then makes it what the reader sees.
const CITATION = /^\[([1-9]\d{0,2})\](?!\(|\[\])/;
const MENTIONS_CITATION = /\[[1-9]\d{0,2}\]/;
const CITE_MARKER = /<oui-cite>([1-9]\d{0,2})?<\/oui-cite>/g;
const CITE_NUMBER = /^[1-9]\d{0,2}$/;

/**
 * `[n]` as a citation marker, unless it is a link or reference (`[1](url)`, `[1][]`, a defined
 * `[1]`) or sits inside a link. Whether source n exists is only known once the sources are, so
 * the marker reads `[n]` again when it has none.
 */
const citationExtension: TokenizerAndRendererExtension = {
  name: "citation",
  level: "inline",
  tokenizer(src) {
    const match = CITATION.exec(src);
    const { state, tokens } = this.lexer;
    if (!match || state.inLink || match[1]! in tokens.links) return undefined;
    return { type: "citation", raw: match[0], text: match[1] };
  },
  renderer: (token) => `<oui-cite>${String(token.text)}</oui-cite>`,
};

// A private instance, so an app calling `marked.use()` cannot change what this library renders.
const markdown = new Marked({ async: false, gfm: true, extensions: [citationExtension] });
const BLOCK_OPTIONS = { ...markdown.defaults, breaks: true };

// What markdown and its common inline HTML produce. No style, forms, media or embeds. The only
// form control is the disabled checkbox of a GFM task list. `oui-cite` is the citation marker.
const ALLOWED_TAGS = [
  ...["h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "blockquote", "pre", "code", "span"],
  ...["strong", "b", "em", "i", "del", "s", "mark", "kbd", "sub", "sup", "details", "summary"],
  ...["ul", "ol", "li", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "a", "img", "input"],
  "oui-cite",
];
// Attributes the hook below sets itself (`target`, `rel`, `loading`, ...) are left out on purpose,
// so nothing the model writes for them survives.
const ALLOWED_ATTR = [
  ...["href", "src", "alt", "title", "class", "type", "checked", "start", "align"],
  ...["colspan", "rowspan", "open"],
];
const LANGUAGE_CLASS = /^language-[\w+-]+$/;
const LINK_URL = /^(?:https?:|mailto:|#)/i;
const HTTP_URL = /^https?:/i;

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!);

/** `url` when safeUrl accepts it and it is absolute (or `#`) as well; markdown has no relative URLs. */
function absoluteUrl(url: string | null, kind: UrlKind, allowed: RegExp): string | undefined {
  const safe = safeUrl(url, kind);
  return safe && allowed.test(safe.replace(/[\t\n\r]/g, "")) ? safe : undefined;
}

/** Enforces what a tag list cannot: link targets, image sources, citations and the one input. */
function restrictElement(node: Node) {
  if (!(node instanceof Element)) return;
  const className = node.getAttribute("class");
  if (className && !(node.tagName === "CODE" && LANGUAGE_CLASS.test(className))) {
    node.removeAttribute("class");
  }
  // The citation step runs on the sanitised HTML, so no value may hold what it looks for.
  for (const { name, value } of [...node.attributes]) {
    if (value.includes("<oui-cite")) node.removeAttribute(name);
  }
  switch (node.tagName) {
    case "A": {
      const href = absoluteUrl(node.getAttribute("href"), "link", LINK_URL);
      if (href) {
        node.setAttribute("href", href);
      } else {
        node.removeAttribute("href");
      }
      // A `#fragment` link stays on this page; any other leaves it.
      if (!href?.startsWith("#")) {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener noreferrer");
      }
      break;
    }
    case "IMG": {
      const src = absoluteUrl(node.getAttribute("src"), "image", HTTP_URL);
      // An image that may not load leaves its alt text behind.
      if (!src) return node.replaceWith(node.getAttribute("alt") ?? "");
      node.setAttribute("src", src);
      node.setAttribute("loading", "lazy");
      node.setAttribute("referrerpolicy", "no-referrer");
      node.setAttribute("decoding", "async");
      break;
    }
    case "INPUT":
      if (node.getAttribute("type") !== "checkbox") return node.remove();
      node.setAttribute("disabled", "");
      break;
    case "OUI-CITE": {
      // Only a bare number is kept, whatever the model wrote inside the element.
      const number = node.textContent ?? "";
      const valid = CITE_NUMBER.test(number);
      // A link cannot hold another link, so inside one the marker stays as written.
      if (valid && node.closest("a")) return node.replaceWith(`[${number}]`);
      node.textContent = valid ? number : "";
      break;
    }
  }
}

let purifier: ReturnType<typeof DOMPurify> | undefined;

/** A DOMPurify instance of our own, so the hook and config do not leak to other users of it. */
function sanitize(html: string): string {
  if (!purifier) {
    purifier = DOMPurify(window);
    purifier.setConfig({
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    });
    purifier.addHook("afterSanitizeAttributes", restrictElement);
  }
  return purifier.sanitize(html);
}

/** A source's superscript number: a link when it has a safe address, otherwise plain. */
function citationHtml(number: string, { label, href }: Citation): string {
  return href
    ? `<sup class="oui-cite"><a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(label)}">${number}</a></sup>`
    : `<sup class="oui-cite" title="${escapeHtml(label)}">${number}</sup>`;
}

/** Sanitised HTML with each citation marker made into its source's number, or back into `[n]`. */
function completeCitations(html: string, citations: readonly Citation[]): string {
  return html.replace(CITE_MARKER, (_marker, number: string | undefined) => {
    if (!number) return "";
    const citation = citations[Number(number) - 1];
    return citation ? citationHtml(number, citation) : `[${number}]`;
  });
}

// A fenced block as the sanitiser writes it: the class is checked by `restrictElement`, and the text
// holds no `<`, so nothing but the code itself sits between the tags.
const FENCED_CODE = /<pre><code class="language-([\w+-]+)">([^<]*)<\/code><\/pre>/g;
const TEXT_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&nbsp;": "\u00a0",
};
// Highlighting a block again on every chunk costs its length, so a longer one is drawn plain.
const MAX_HIGHLIGHT_LENGTH = 20_000;

const codeTokenHtml = ({ type, text }: CodeToken) =>
  `<span class="oui-code__tok oui-code__tok--${type}">${escapeHtml(text)}</span>`;

/**
 * Sanitised HTML with the code of each fenced block of a known language drawn in token spans.
 * The spans are written here, after sanitising, from the tokenizer's fixed types and escaped text.
 */
function highlightFences(html: string): string {
  return html.replace(FENCED_CODE, (block, language: string, escaped: string) => {
    if (escaped.length > MAX_HIGHLIGHT_LENGTH || !isKnownLanguage(language)) return block;
    const code = escaped.replace(/&(?:amp|lt|gt|nbsp);/g, (entity) => TEXT_ENTITIES[entity]!);
    const tokens = highlight(code, language).map(codeTokenHtml).join("");
    return `<pre><code class="language-${language}">${tokens}</code></pre>`;
  });
}

/** One top-level block to HTML. Reference links resolve against the whole document's table. */
function renderBlock(raw: string, links: Links, citations: readonly Citation[]): string {
  // The server has no DOM to sanitise with, so it sends no model HTML at all: the text, escaped.
  // The client draws the markdown.
  if (isServer) return escapeHtml(raw);
  const lexer = new Lexer(BLOCK_OPTIONS);
  // The lexer adds the definitions it finds, so it gets a copy of the shared table.
  lexer.tokens.links = { ...links };
  const html = highlightFences(sanitize(Parser.parse(lexer.lex(raw), BLOCK_OPTIONS)));
  return completeCitations(html, citations);
}

function renderInline(text: string): string {
  if (isServer) return escapeHtml(text);
  // Inline text keeps marked's own defaults: no hard line breaks.
  return completeCitations(
    sanitize(markdown.parseInline(text, { async: false, breaks: false })),
    [],
  );
}

// The container elements that can hold blank lines, which end a markdown HTML block: the
// element goes on until it is closed, and so does the block it is drawn in. A tag cut off by the
// end of the text counts as a tag, which at worst merges one block too many.
const CONTAINER_TAG = /<(\/?)(details|table|blockquote|ul|ol)\b[^>]*(?:>|$)/gi;
const HTML_COMMENT = /<!--[\s\S]*?(?:-->|$)/g;
// Unclosed containers would otherwise merge the rest of the answer into one block that the HTML
// parser and the sanitiser must take in at once, however deep or long it grows.
const MAX_OPEN_CONTAINERS = 32;
const MAX_MERGED_LENGTH = 131_072;

/**
 * Counts the containers `html` opens and closes, per tag name, and returns how many more are open
 * than before. A closer for a tag that is not open is ignored, as a browser does.
 */
function track(html: string, open: Map<string, number>): number {
  let change = 0;
  for (const [, closing, tag] of html.replace(HTML_COMMENT, "").matchAll(CONTAINER_TAG)) {
    const name = tag!.toLowerCase();
    const count = open.get(name) ?? 0;
    if (!closing) {
      open.set(name, count + 1);
      change++;
    } else if (count > 0) {
      open.set(name, count - 1);
      change--;
    }
  }
  return change;
}

/** The raw text of each block that is drawn in an element of its own. */
function blocksOf(tokens: Iterable<Token>): string[] {
  const raws: string[] = [];
  const open = new Map<string, number>();
  let openCount = 0;
  for (const token of tokens) {
    if (openCount > 0) raws[raws.length - 1] += token.raw;
    // Blank lines and link definitions draw nothing.
    else if (token.type === "space" || token.type === "def") continue;
    else raws.push(token.raw);
    // Only an HTML block can open an element; code and text that mention one do not.
    if (token.type === "html") openCount += track(token.raw, open);
    if (openCount > MAX_OPEN_CONTAINERS || raws[raws.length - 1]!.length > MAX_MERGED_LENGTH) {
      // Give up on closing them: the next token starts a block of its own.
      open.clear();
      openCount = 0;
    }
  }
  return raws;
}

/**
 * The top-level blocks of `text` and the reference definitions it holds. The blocks are not
 * lexed inline: each is lexed in full by `renderBlock` when its own text changes.
 */
function lexBlocks(text: string) {
  const lexer = new Lexer(BLOCK_OPTIONS);
  const blocks = lexer.blockTokens(text.replace(/\r\n?/g, "\n"));
  return { blocks, links: lexer.tokens.links };
}

/** The same table: what a reference link resolves to, not which object holds it. */
function sameLinks(a: Links, b: Links): boolean {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => a[key]?.href === b[key]?.href && a[key]?.title === b[key]?.title)
  );
}

const sameCitations = (a: Citation[], b: Citation[]) =>
  a.length === b.length && a.every((c, i) => c.label === b[i]?.label && c.href === b[i]?.href);

/** The server sends escaped text and hydration leaves it in place, so the HTML is drawn once the page has settled. */
function createDrawReady(): Accessor<boolean> {
  const [ready, setReady] = createSignal(!isHydrating());
  onSettled(() => {
    setReady(true);
  });
  return ready;
}

const NO_LINKS: Links = {};
const NO_CITATIONS: Citation[] = [];

/**
 * Markdown from the model, sanitized. A half-written `**bold` shows as text until its closing
 * marker arrives. Every chunk lexes the whole text again, which is linear in its length, but
 * each top-level block has its own element and is parsed, sanitized and written to the DOM only
 * when its own text changes: the rest of the DOM (and any selection) is left alone. A block
 * follows the reference-link table only when it contains a `[`, and the citation sources only
 * when it contains `[n]`.
 *
 * `citations` are the sources `[n]` can point at. An `[n]` with a source becomes a superscript
 * number, a link when the source has a safe address; any other `[n]` stays as written.
 */
export function Markdown(props: {
  text: string | null | undefined;
  inline?: boolean;
  class?: string;
  citations?: Accessor<readonly (CitationSource | undefined)[]>;
}) {
  const citations = createMemo(
    () =>
      (props.citations?.() ?? []).map((source, index): Citation => {
        const title = source?.title;
        return {
          label: `Source ${index + 1}${title ? `: ${title}` : ""}`,
          href: httpUrl(source?.url),
        };
      }),
    { equals: sameCitations },
  );
  const ready = createDrawReady();
  const inlineHtml = createMemo(() =>
    props.inline && ready() ? renderInline(props.text ?? "") : "",
  );
  const lexed = createMemo(() => lexBlocks(props.inline ? "" : (props.text ?? "")));
  const links = createMemo(() => lexed().links, { equals: sameLinks });
  const blocks = createMemo(() => blocksOf(lexed().blocks));

  return (
    <Show
      when={props.inline}
      fallback={
        <div class={["oui-md", props.class]}>
          <For each={blocks()} keyed={false}>
            {(raw) => {
              const mayHaveReference = createMemo(() => raw().includes("["));
              const mayHaveCitation = createMemo(() => MENTIONS_CITATION.test(raw()));
              const html = createMemo(() =>
                ready()
                  ? renderBlock(
                      raw(),
                      mayHaveReference() ? links() : NO_LINKS,
                      mayHaveCitation() ? citations() : NO_CITATIONS,
                    )
                  : "",
              );
              return <div class="oui-md__block" innerHTML={html()} />;
            }}
          </For>
        </div>
      }
    >
      <span class={["oui-md", props.class]} innerHTML={inlineHtml()} />
    </Show>
  );
}
