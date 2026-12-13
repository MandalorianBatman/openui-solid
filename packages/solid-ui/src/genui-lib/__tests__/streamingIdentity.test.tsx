// While a string streams in, the element holding it must be updated in place, not rebuilt: a
// `cond ? <el/> : null` in JSX creates a new element on every chunk, a `<Show>` does not.
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer } from "./fixtures/render.js";

const ICON_TEXT =
  'IconText(Icon("users"), "neutral", "m", "Visitors", "Last year", false, "vertical")';

/** `template` holds `<T>` where the streamed text goes; `selectors` are the elements that must survive. */
const CASES: { name: string; template: string; selectors: string[] }[] = [
  {
    name: "MetricIndicatorInline subtext",
    template: 'root = Stack([MetricIndicatorInline("48.7M", "<T>")])',
    selectors: [".oui-metric__subtext"],
  },
  {
    name: "MetricIndicatorWithStrikethrough subtext",
    template: 'root = Stack([MetricIndicatorWithStrikethrough("$48", "<T>")])',
    selectors: [".oui-metric__subtext"],
  },
  {
    name: "MetricIndicatorWithStrikethrough previous value",
    template: 'root = Stack([MetricIndicatorWithStrikethrough("$48", "now", "<T>")])',
    selectors: [".oui-metric__previous"],
  },
  {
    name: "OverviewCardBlock metric",
    template: `root = Stack([OverviewCardBlock([o1])])\no1 = OverviewCardItem("a", ${ICON_TEXT}, MetricIndicatorInline("48.7M", "<T>"))`,
    selectors: [".oui-overview-card__metric", ".oui-metric__subtext"],
  },
  {
    name: "SnippetCardBlock value",
    template: `root = Stack([SnippetCardBlock([s1])])\ns1 = SnippetCardItem("a", ${ICON_TEXT}, BoldText("text", "<T>"))`,
    selectors: [".oui-value-card__rhs > *", ".oui-text-block__primary"],
  },
  {
    name: "ContextCardBlock title",
    template: 'root = Stack([ContextCardBlock([c1])])\nc1 = ContextCardItem("a", "<T>")',
    selectors: [".oui-context-card__title"],
  },
  {
    name: "ContextCardBlock body",
    template: 'root = Stack([ContextCardBlock([c1])])\nc1 = ContextCardItem("a", "Art", "<T>")',
    selectors: [".oui-context-card__body"],
  },
  {
    name: "VisualCardBlock body",
    template: 'root = Stack([VisualCardBlock([v1])])\nv1 = VisualCardItem(BoldText("text", "<T>"))',
    selectors: [".oui-visual-card__bottom", ".oui-text-block__primary"],
  },
  {
    name: "CompositeCardBlock header",
    template:
      'root = Stack([CompositeCardBlock([p1])])\np1 = CompositeCardItem("a", Text("text", "<T>"))',
    selectors: [".oui-composite-card__header"],
  },
  {
    name: "CompositeCardBlock body",
    template:
      'root = Stack([CompositeCardBlock([p1])])\np1 = CompositeCardItem("a", null, [Text("text", "<T>")])',
    selectors: [".oui-composite-card__body"],
  },
  {
    name: "CompositeCardBlock footer",
    template:
      'root = Stack([CompositeCardBlock([p1])])\np1 = CompositeCardItem("a", null, [], { price: BoldText("text", "<T>") })',
    selectors: [".oui-composite-card__footer", ".oui-text-block__primary"],
  },
  {
    name: "Steps details",
    template: 'root = Stack([Steps([StepsItem("Install", "<T>")])])',
    selectors: [".oui-steps__details", ".oui-steps__details > *"],
  },
  {
    name: "TextBlock secondary line",
    template: 'root = Stack([BoldText("number", "$48,200", "<T>", "metric")])',
    selectors: [".oui-text-block__secondary"],
  },
];

const STREAMED_TEXT = "Up 12% on last month";

describe.each(CASES)("$name", ({ template, selectors }) => {
  it("is the same DOM node while its text grows one character at a time", () => {
    const [head, tail] = template.split("<T>") as [string, string];
    const { container, setResponse } = renderAnswer("", { isStreaming: true });
    const first = new Map<string, Element>();

    for (let i = 1; i <= STREAMED_TEXT.length; i++) {
      setResponse(head + STREAMED_TEXT.slice(0, i));
      flush();
      for (const selector of selectors) {
        const el = container.querySelector(selector);
        if (!first.has(selector)) {
          if (el) first.set(selector, el);
          continue;
        }
        expect(el, `${selector} after ${i} characters`).toBe(first.get(selector));
      }
    }

    setResponse(head + STREAMED_TEXT + tail);
    flush();
    for (const selector of selectors) {
      expect(first.has(selector), `${selector} was drawn`).toBe(true);
      expect(container.querySelector(selector), `${selector} at the end`).toBe(first.get(selector));
    }
    expect(container.textContent).toContain(STREAMED_TEXT);
  });
});
