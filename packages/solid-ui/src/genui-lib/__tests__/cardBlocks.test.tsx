import { describe, expect, it } from "vitest";
import { renderAnswer, settle } from "./fixtures/render.js";

async function mount(response: string, isStreaming = false) {
  const { container, actions } = renderAnswer(response, { isStreaming });
  await settle();
  return { container, actions };
}

const ACTION = '@ToAssistant("Tell me more")';

const BLOCKS = {
  OverviewCardBlock: {
    card: ".oui-overview-card",
    program: [
      `root = Stack([OverviewCardBlock([ov1, ov2], "grid", true, ${ACTION})])`,
      'ov1 = OverviewCardItem("visitors", IconText(Icon("users"), "neutral", "m", "Visitors", "2024 arrivals", false, "vertical"), MetricIndicatorInline("48.7M", "tourists"))',
      'ov2 = OverviewCardItem("museums", IconText(Icon("landmark"), "neutral", "m", "Museums", "Cultural sites", false, "vertical"), MetricIndicatorInline("2,370+", "across the city"))',
    ],
  },
  SnippetCardBlock: {
    card: ".oui-value-card",
    program: [
      `root = Stack([SnippetCardBlock([s1, s2], "grid", true, ${ACTION})])`,
      's1 = SnippetCardItem("revenue", IconText(Icon("circle-dollar-sign"), "neutral", "m", "Revenue", "Month to date", false, "horizontal"), BoldText("number", "$48,200", "+8.1%", "metric"))',
      's2 = SnippetCardItem("users", IconText(Icon("users"), "neutral", "m", "Users", "This month", false, "horizontal"), BoldText("number", "1,204", "+3.4%", "metric"))',
    ],
  },
  VisualCardBlock: {
    card: ".oui-visual-card",
    program: [
      `root = Stack([VisualCardBlock([v1, v2], "grid", true, ${ACTION})])`,
      'v1 = VisualCardItem(BoldText("text", "Eiffel Tower", "Open daily"), "eiffel", "https://example.org/eiffel.jpg", Tag("Must-See", null, "sm", "info"), "The Eiffel Tower")',
      'v2 = VisualCardItem(BoldText("text", "The Louvre", "Art museum"), "louvre", "https://example.org/louvre.jpg", Tag("Museum", null, "sm", "info"), "The Louvre")',
    ],
  },
  ContextCardBlock: {
    card: ".oui-context-card",
    program: [
      `root = Stack([ContextCardBlock([c1, c2], "grid", true, ${ACTION})])`,
      'c1 = ContextCardItem("art", "Art & Museums", "143 museums.", "gray")',
      'c2 = ContextCardItem("food", "Gastronomy", "9,000+ restaurants.", "gray")',
    ],
  },
  CompositeCardBlock: {
    card: ".oui-composite-card",
    program: [
      `root = Stack([CompositeCardBlock([p1, p2], "grid", true, ${ACTION})])`,
      'p1 = CompositeCardItem("widget-pro", IconText(Icon("package"), "neutral", "m", "Widget Pro", "Best seller", true, "horizontal"), [Text("text", "2,410 units")], { price: BoldText("text", "$29.00"), button: Button("Buy Pro", @ToAssistant("Buy Widget Pro"), "secondary") })',
      'p2 = CompositeCardItem("widget-mini", IconText(Icon("box"), "neutral", "m", "Widget Mini", "New arrival", true, "horizontal"), [Text("text", "980 units")], { price: BoldText("text", "$14.00"), button: Button("Buy Mini", @ToAssistant("Buy Widget Mini"), "secondary") })',
    ],
  },
} as const;

type BlockName = keyof typeof BLOCKS;
const NAMES = Object.keys(BLOCKS) as BlockName[];

const programOf = (name: BlockName) => BLOCKS[name].program.join("\n");

function cards(container: HTMLElement, name: BlockName) {
  return [...container.querySelectorAll<HTMLElement>(BLOCKS[name].card)];
}

const attributes = (elements: HTMLElement[]) =>
  elements.map((el) => ({ role: el.getAttribute("role"), tabindex: el.getAttribute("tabindex") }));

const press = (el: HTMLElement, key: string) =>
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

describe("clickable card blocks", () => {
  it.each(NAMES)("%s: draws every card as a focusable button", async (name) => {
    const { container } = await mount(programOf(name));
    expect(attributes(cards(container, name))).toEqual([
      { role: "button", tabindex: "0" },
      { role: "button", tabindex: "0" },
    ]);
  });

  it.each(NAMES)("%s: click, Enter and Space send the same action", async (name) => {
    const { container, actions } = await mount(programOf(name));
    const [first, second] = cards(container, name);

    first!.click();
    await settle();
    press(first!, "Enter");
    await settle();
    press(first!, " ");
    await settle();
    press(first!, "a");
    await settle();

    expect(actions).toHaveLength(3);
    expect(actions[1]).toEqual(actions[0]);
    expect(actions[2]).toEqual(actions[0]);

    second!.click();
    await settle();
    expect(actions).toHaveLength(4);
    expect(actions[3]).not.toEqual(actions[0]);
  });

  it("sends each card's item context with the block's action", async () => {
    const result: Record<string, unknown> = {};
    for (const name of NAMES) {
      const { container, actions } = await mount(programOf(name));
      for (const card of cards(container, name)) card.click();
      await settle();
      result[name] = actions;
    }
    expect(result).toMatchInlineSnapshot(`
      {
        "CompositeCardBlock": [
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":0,"itemId":"widget-pro","itemHeaderTitle":"Widget Pro","itemHeaderSubtitle":"Best seller","itemBodyCount":1,"itemFooterPrice":"$29.00","itemFooterButtonLabel":"Buy Pro"}",
            },
            "type": "continue_conversation",
          },
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":1,"itemId":"widget-mini","itemHeaderTitle":"Widget Mini","itemHeaderSubtitle":"New arrival","itemBodyCount":1,"itemFooterPrice":"$14.00","itemFooterButtonLabel":"Buy Mini"}",
            },
            "type": "continue_conversation",
          },
        ],
        "ContextCardBlock": [
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":0,"itemId":"art","itemTitle":"Art & Museums","itemBody":"143 museums.","itemBgColor":"gray"}",
            },
            "type": "continue_conversation",
          },
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":1,"itemId":"food","itemTitle":"Gastronomy","itemBody":"9,000+ restaurants.","itemBgColor":"gray"}",
            },
            "type": "continue_conversation",
          },
        ],
        "OverviewCardBlock": [
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":0,"itemId":"visitors","itemTitle":"Visitors","itemSubtitle":"2024 arrivals","itemMetricValue":"48.7M"}",
            },
            "type": "continue_conversation",
          },
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":1,"itemId":"museums","itemTitle":"Museums","itemSubtitle":"Cultural sites","itemMetricValue":"2,370+"}",
            },
            "type": "continue_conversation",
          },
        ],
        "SnippetCardBlock": [
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":0,"itemId":"revenue","itemTitle":"Revenue","itemSubtitle":"Month to date","itemValue":"$48,200"}",
            },
            "type": "continue_conversation",
          },
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":1,"itemId":"users","itemTitle":"Users","itemSubtitle":"This month","itemValue":"1,204"}",
            },
            "type": "continue_conversation",
          },
        ],
        "VisualCardBlock": [
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":0,"itemId":"eiffel","itemTag":"Must-See","itemBody":"Eiffel Tower","itemBodySubtext":"Open daily","itemBgImageSrc":"https://example.org/eiffel.jpg","itemBgImageAlt":"The Eiffel Tower"}",
            },
            "type": "continue_conversation",
          },
          {
            "formName": undefined,
            "formState": {},
            "humanFriendlyMessage": "Tell me more",
            "params": {
              "context": "Selected item: {"itemIndex":1,"itemId":"louvre","itemTag":"Museum","itemBody":"The Louvre","itemBodySubtext":"Art museum","itemBgImageSrc":"https://example.org/louvre.jpg","itemBgImageAlt":"The Louvre"}",
            },
            "type": "continue_conversation",
          },
        ],
      }
    `);
  });

  it.each(NAMES)("%s: cards are not clickable while the answer streams", async (name) => {
    const { container, actions } = await mount(programOf(name), true);
    const all = cards(container, name);
    expect(all.length).toBe(2);
    expect(attributes(all)).toEqual([
      { role: null, tabindex: null },
      { role: null, tabindex: null },
    ]);

    all[0]!.click();
    press(all[0]!, "Enter");
    press(all[0]!, " ");
    await settle();
    expect(actions).toEqual([]);
  });

  it("CompositeCardBlock: a click on an inner Button sends only the Button's action", async () => {
    const { container, actions } = await mount(programOf("CompositeCardBlock"));
    const button = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Buy Pro",
    )!;
    button.click();
    await settle();
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ humanFriendlyMessage: "Buy Widget Pro" });

    press(button, "Enter");
    await settle();
    expect(actions).toHaveLength(1);
  });
});

describe("cards with a background picture", () => {
  const IMAGE_CARDS = {
    ContextCardBlock: {
      card: ".oui-context-card",
      block: 'ContextCardBlock([c1], "grid", true',
      item: 'ContextCardItem("art", "Art", "Museums", "gray", "https://example.org/art.jpg", "The Louvre at dusk")',
    },
    VisualCardBlock: {
      card: ".oui-visual-card",
      block: 'VisualCardBlock([c1], "grid", true',
      item: 'VisualCardItem(BoldText("text", "Louvre"), "louvre", "https://example.org/louvre.jpg", Tag("Museum", null, "sm", "info"), "The Louvre at dusk")',
    },
  } as const;
  const NAMES = Object.keys(IMAGE_CARDS) as (keyof typeof IMAGE_CARDS)[];

  const program = (name: (typeof NAMES)[number], action = "") =>
    `root = Stack([${IMAGE_CARDS[name].block}${action})])\nc1 = ${IMAGE_CARDS[name].item}`;

  it.each(NAMES)(
    "%s: a static card keeps its text readable and exposes the picture description",
    async (name) => {
      const { container } = await mount(program(name));
      const el = container.querySelector(IMAGE_CARDS[name].card)!;
      // role="img" on the card itself would hide everything inside it from assistive tech.
      expect(el.getAttribute("role")).toBeNull();
      expect(el.hasAttribute("aria-label")).toBe(false);
      expect(el.textContent).toContain(name === "ContextCardBlock" ? "Museums" : "Louvre");
      const picture = el.querySelector('[role="img"]')!;
      expect(picture.getAttribute("aria-label")).toBe("The Louvre at dusk");
      expect(picture.textContent).toBe("");
    },
  );

  it.each(NAMES)("%s: a card without a picture description has no image node", async (name) => {
    const { container } = await mount(program(name).replace(', "The Louvre at dusk"', ""));
    expect(container.querySelector(`${IMAGE_CARDS[name].card} [role="img"]`)).toBeNull();
  });

  it.each(NAMES)("%s: a clickable card stays a button and keeps the description", async (name) => {
    const { container } = await mount(program(name, `, ${ACTION}`));
    const el = container.querySelector(IMAGE_CARDS[name].card)!;
    expect(el.getAttribute("role")).toBe("button");
    expect(el.hasAttribute("aria-label")).toBe(false);
    expect(el.querySelector('[role="img"]')!.getAttribute("aria-label")).toBe("The Louvre at dusk");
  });
});
