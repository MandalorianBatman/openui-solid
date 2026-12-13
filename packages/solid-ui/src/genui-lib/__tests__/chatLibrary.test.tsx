// The chat library, end to end: it defines every component OpenUI's chat library defines, the
// official examples stream into it without a render error, its two chat-only components,
// FollowUpBlock and SectionBlock, behave, and a subset built from the exported chat definitions
// keeps what makes them chat flavoured.
import { render } from "@solidjs/web";
import type { Library, OpenUIError } from "openui-solid";
import { createLibrary, Renderer } from "openui-solid";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import {
  ChatCard,
  FollowUpBlock,
  FollowUpItem,
  openuiChatExamples,
  openuiChatLibrary,
  TextContent,
} from "../../index.js";
import { runtimeErrors, settle } from "./fixtures/render.js";

// The names in `components` of OpenUI's openuiChatLibrary.tsx.
const UPSTREAM_COMPONENTS = [
  ..."Card CardHeader TextContent MarkDownRenderer Callout TextCallout Image ImageBlock ImageGallery CodeBlock Separator".split(
    " ",
  ),
  ..."Table Col BarChart LineChart AreaChart RadarChart HorizontalBarChart Series PieChart RadialChart".split(
    " ",
  ),
  ..."SingleStackedBarChart Slice ScatterChart ScatterSeries Point Form FormControl Label Input TextArea".split(
    " ",
  ),
  ..."Select SelectItem DatePicker Slider CheckBoxGroup CheckBoxItem RadioGroup RadioItem SwitchGroup SwitchItem".split(
    " ",
  ),
  ..."Button Buttons ListBlock ListItem FollowUpBlock FollowUpItem SectionBlock SectionItem Tabs TabItem".split(
    " ",
  ),
  ..."Accordion AccordionItem Steps StepsItem Carousel TagBlock Tag EntityList InlineHeader Icon IconButton".split(
    " ",
  ),
  ..."EditableTable ChipItem Chips OptionCard OptionCards Text BoldText IconText ImageText ImageTextLarge".split(
    " ",
  ),
  ..."MetricIndicatorInline MetricIndicatorWithStrikethrough SnippetCardItem SnippetCardBlock".split(
    " ",
  ),
  ..."OverviewCardItem OverviewCardBlock ContextCardItem ContextCardBlock CompositeCardItem".split(
    " ",
  ),
  ..."CompositeCardBlock VisualCardItem VisualCardBlock".split(" "),
];

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(response: string, isStreaming = false, library: Library = openuiChatLibrary) {
  const [text, setText] = createSignal(response);
  const [streaming, setStreaming] = createSignal(isStreaming);
  const errors: OpenUIError[] = [];
  const actions: {
    type: string;
    params?: Record<string, unknown>;
    humanFriendlyMessage?: string;
  }[] = [];
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => (
      <Renderer
        response={text()}
        isStreaming={streaming()}
        library={library}
        onAction={(event) => actions.push(event)}
        onError={(e) => errors.splice(0, errors.length, ...e)}
      />
    ),
    container,
  );
  cleanups.push(() => {
    dispose();
    container.remove();
  });
  flush();
  return { container, errors, actions, setText, setStreaming };
}

/** Streams `answer` in `chunk`-character steps, checking every prefix for render errors. */
function stream(answer: string, chunk: number) {
  const s = mount("", true);
  for (let i = chunk; i < answer.length + chunk; i += chunk) {
    s.setText(answer.slice(0, i));
    flush();
    // Checked per prefix: an error that clears once the prop completes would vanish by the end.
    expect(runtimeErrors(s.errors), answer.slice(0, i)).toEqual([]);
  }
  s.setStreaming(false);
  flush();
  return s;
}

const answers = openuiChatExamples.map((e) => e.replace(/^Example \d+ — [^\n]*\n\n/, "").trim());
// The shortest example streams a few characters at a time; the long ones take larger steps, as each
// step parses the whole prefix again.
const shortest = answers.reduce((min, a, n) => (a.length < answers[min]!.length ? n : min), 0);

const SECTIONS = [
  `root = Card([sections])`,
  `sections = SectionBlock([a, b, c])`,
  `a = SectionItem("a", "Alpha", [TextContent("first body")])`,
  `b = SectionItem("b", "Beta", [TextContent("second body")])`,
  `c = SectionItem("c", "Gamma", [TextContent("third body")])`,
];

const triggers = (el: HTMLElement) =>
  Array.from(el.querySelectorAll<HTMLButtonElement>(".oui-section__trigger"));
const expanded = (el: HTMLElement) => triggers(el).map((t) => t.getAttribute("aria-expanded"));

describe("openuiChatLibrary", () => {
  it("defines every component of OpenUI's chat library", () => {
    expect(Object.keys(openuiChatLibrary.components).sort()).toEqual(
      [...UPSTREAM_COMPONENTS].sort(),
    );
    for (const [name, c] of Object.entries(openuiChatLibrary.components)) {
      expect(typeof c.component, name).toBe("function");
    }
  });

  answers.forEach((answer, n) => {
    it(`streams official example ${n + 1} without render errors`, { timeout: 60_000 }, async () => {
      const s = stream(answer, n === shortest ? 5 : 20);
      await settle(1);
      expect(runtimeErrors(s.errors)).toEqual([]);
      expect(s.container.textContent?.length ?? 0).toBeGreaterThan(10);

      const once = mount(answer);
      await settle(1);
      expect(s.container.textContent).toBe(once.container.textContent);
    });
  });
});

describe("Card sources", () => {
  it("draws the sources as a strip and links only safe URLs", () => {
    const { container } = mount(
      `root = Card([TextContent("Hello [1]")], [{ title: "A page", sourceName: "Example", url: "https://example.com/a" }, { title: "Bad", sourceName: "Evil", url: "javascript:alert(1)" }])`,
    );
    const links = container.querySelectorAll<HTMLAnchorElement>(".oui-sources a");
    expect(links).toHaveLength(1);
    expect(links[0]!.href).toBe("https://example.com/a");
    expect(container.querySelectorAll(".oui-sources__item")).toHaveLength(2);
  });

  it("draws no strip without sources", () => {
    const { container } = mount(`root = Card([TextContent("Hello")])`);
    expect(container.querySelector(".oui-sources")).toBeNull();
  });
});

describe("a subset of the chat definitions", () => {
  it("keeps the sources of the chat Card", () => {
    const subset = createLibrary({
      components: [ChatCard, TextContent, FollowUpBlock, FollowUpItem],
      root: "Card",
    });
    const { container } = mount(
      `root = Card([TextContent("Hello"), FollowUpBlock([FollowUpItem("More")])], [{ title: "A page", sourceName: "Example", url: "https://example.com/a" }])`,
      false,
      subset,
    );
    expect(container.querySelectorAll(".oui-sources__item")).toHaveLength(1);
    expect(container.querySelector("button.oui-follow-up__item")!.textContent).toBe("More");
  });
});

describe("FollowUpBlock", () => {
  const ANSWER = [
    `root = Card([FollowUpBlock([FollowUpItem("What about Rome?"), FollowUpItem("Plan a trip")])])`,
  ].join("\n");

  it("sends the clicked suggestion as a user message", () => {
    const { container, actions } = mount(ANSWER);
    const buttons = container.querySelectorAll<HTMLButtonElement>("button.oui-follow-up__item");
    expect(Array.from(buttons, (b) => b.textContent)).toEqual(["What about Rome?", "Plan a trip"]);
    buttons[1]!.click();
    flush();
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      type: "continue_conversation",
      humanFriendlyMessage: "Plan a trip",
    });
  });

  it("is inert while the answer streams and live once it is done", () => {
    const { container, actions, setStreaming } = mount(ANSWER, true);
    const buttons = container.querySelectorAll<HTMLButtonElement>("button.oui-follow-up__item");
    expect(buttons[0]!.disabled).toBe(true);
    buttons[0]!.click();
    flush();
    expect(actions).toEqual([]);

    setStreaming(false);
    flush();
    expect(buttons[0]!.disabled).toBe(false);
  });

  it("labels the group", () => {
    const { container } = mount(ANSWER);
    const group = container.querySelector<HTMLElement>(".oui-follow-up")!;
    expect(group.getAttribute("role")).toBe("group");
    expect(document.getElementById(group.getAttribute("aria-labelledby")!)?.textContent).toBe(
      "Related Queries",
    );
  });
});

describe("SectionBlock", () => {
  it("opens each section as it arrives and ends on the first", () => {
    const s = mount("", true);
    for (let i = 1; i <= SECTIONS.length; i++) {
      s.setText(SECTIONS.slice(0, i).join("\n"));
      flush();
    }
    expect(expanded(s.container)).toEqual(["true", "true", "true"]);

    s.setStreaming(false);
    flush();
    expect(expanded(s.container)).toEqual(["true", "false", "false"]);
  });

  it("keeps the panels of closed sections inert", () => {
    const { container } = mount(SECTIONS.join("\n"));
    const panels = Array.from(
      container.querySelectorAll<HTMLElement>(".oui-section__content-wrapper"),
    );
    expect(panels.map((p) => p.hasAttribute("inert"))).toEqual([false, true, true]);
    const [first] = triggers(container);
    expect(first!.getAttribute("aria-controls")).toBe(panels[0]!.id);
  });

  it("never overrides a user toggle", () => {
    const s = mount(SECTIONS.slice(0, 3).join("\n"), true);
    s.setText(SECTIONS.slice(0, 4).join("\n"));
    flush();
    triggers(s.container)[0]!.click();
    flush();
    expect(expanded(s.container)).toEqual(["false", "true"]);

    s.setText(SECTIONS.join("\n"));
    flush();
    s.setStreaming(false);
    flush();
    expect(expanded(s.container)).toEqual(["false", "true", "false"]);
  });

  it("toggles a section on click once the answer is complete", () => {
    const { container } = mount(SECTIONS.join("\n"));
    triggers(container)[2]!.click();
    flush();
    expect(expanded(container)).toEqual(["true", "false", "true"]);
    triggers(container)[0]!.click();
    flush();
    expect(expanded(container)).toEqual(["false", "false", "true"]);
  });

  it("draws plain titled sections when isFoldable is false", () => {
    const { container } = mount(
      SECTIONS.join("\n").replace("SectionBlock([a, b, c])", "SectionBlock([a, b, c], false)"),
    );
    expect(container.querySelector("button.oui-section__trigger")).toBeNull();
    const titles = Array.from(
      container.querySelectorAll("h3.oui-section__title"),
      (t) => t.textContent,
    );
    expect(titles).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(container.textContent).toContain("third body");
  });
});
