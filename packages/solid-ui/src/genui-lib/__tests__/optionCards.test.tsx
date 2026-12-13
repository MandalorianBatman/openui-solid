import { describe, expect, it } from "vitest";
import { renderAnswerNow, settle } from "./fixtures/render.js";

const cards = (type: string) =>
  [
    'root = Form("f", btns, [ctl])',
    'btns = Buttons([Button("Submit")])',
    `ctl = FormControl("Tier", OptionCards("tier", "${type}", [OptionCard("a", "Basic", "Free"), OptionCard("b", "Pro"), OptionCard("c", "Team")]))`,
  ].join("\n");

const cardEls = (c: HTMLElement) => [...c.querySelectorAll<HTMLButtonElement>(".oui-option-card")];
const key = (el: Element, k: string) =>
  el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

describe("OptionCards", () => {
  it("is a radio group for a single choice", async () => {
    const c = renderAnswerNow(cards("single")).container;
    const group = c.querySelector(".oui-option-cards")!;
    expect(group.getAttribute("role")).toBe("radiogroup");
    expect(cardEls(c).map((el) => el.getAttribute("role"))).toEqual(["radio", "radio", "radio"]);
    expect(cardEls(c).map((el) => el.getAttribute("aria-checked"))).toEqual([
      "false",
      "false",
      "false",
    ]);
    expect(cardEls(c)[0]!.hasAttribute("aria-pressed")).toBe(false);

    cardEls(c)[1]!.click();
    await settle();
    expect(cardEls(c).map((el) => el.getAttribute("aria-checked"))).toEqual([
      "false",
      "true",
      "false",
    ]);
  });

  it("keeps the checked radio checked when it is chosen again", async () => {
    const c = renderAnswerNow(cards("single")).container;
    const checked = () => cardEls(c).map((el) => el.getAttribute("aria-checked"));
    cardEls(c)[1]!.click();
    await settle();
    cardEls(c)[1]!.click();
    await settle();
    expect(checked()).toEqual(["false", "true", "false"]);
  });

  it("does nothing on an arrow key when the only card is checked", async () => {
    const program = cards("single").replace(
      ', OptionCard("b", "Pro"), OptionCard("c", "Team")',
      "",
    );
    const c = renderAnswerNow(program).container;
    cardEls(c)[0]!.click();
    await settle();
    key(cardEls(c)[0]!, "ArrowRight");
    await settle();
    expect(cardEls(c)[0]!.getAttribute("aria-checked")).toBe("true");
  });

  it("keeps toggle buttons for a multiple choice", async () => {
    const c = renderAnswerNow(cards("multiple")).container;
    expect(c.querySelector(".oui-option-cards")!.getAttribute("role")).toBe("group");
    const [first] = cardEls(c);
    expect(first!.hasAttribute("role")).toBe(false);
    expect(first!.getAttribute("aria-pressed")).toBe("false");
    expect(first!.hasAttribute("aria-checked")).toBe(false);
    first!.click();
    await settle();
    expect(first!.getAttribute("aria-pressed")).toBe("true");
    first!.click();
    await settle();
    expect(first!.getAttribute("aria-pressed")).toBe("false");
  });

  it("gives one tab stop that follows the selection", async () => {
    const c = renderAnswerNow(cards("single")).container;
    const tabindexes = () => cardEls(c).map((el) => el.getAttribute("tabindex"));
    expect(tabindexes()).toEqual(["0", "-1", "-1"]);
    cardEls(c)[2]!.click();
    await settle();
    expect(tabindexes()).toEqual(["-1", "-1", "0"]);
  });

  it("moves and selects with the arrow keys, wrapping around", async () => {
    const c = renderAnswerNow(cards("single")).container;
    cardEls(c)[0]!.focus();
    key(cardEls(c)[0]!, "ArrowRight");
    await settle();
    expect(document.activeElement).toBe(cardEls(c)[1]);
    expect(cardEls(c)[1]!.getAttribute("aria-checked")).toBe("true");
    key(cardEls(c)[1]!, "ArrowLeft");
    key(cardEls(c)[0]!, "ArrowUp");
    await settle();
    expect(document.activeElement).toBe(cardEls(c)[2]);
    expect(cardEls(c)[2]!.getAttribute("aria-checked")).toBe("true");
  });

  it("names every card by its title and describes it by its subtitle", () => {
    const c = renderAnswerNow(cards("single")).container;
    const [basic, pro] = cardEls(c);
    const text = (el: HTMLElement, attr: string) =>
      document.getElementById(el.getAttribute(attr)!)?.textContent;
    expect(text(basic!, "aria-labelledby")).toBe("Basic");
    expect(text(basic!, "aria-describedby")).toBe("Free");
    expect(text(pro!, "aria-labelledby")).toBe("Pro");
    expect(pro!.hasAttribute("aria-describedby")).toBe(false);
  });
});
