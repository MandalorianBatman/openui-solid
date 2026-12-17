import { describe, expect, it } from "vitest";
import { renderAnswerNow } from "./fixtures/render.js";

// react-ui 0.20.3 draws these four fields through InlineMarkdownRenderer; the Solid port drew
// them as plain text, so a model's `**bold**` showed its asterisks.

const headerProgram = [
  'root = Stack([InlineHeader("Plan **Pro** for `team-a`", "Billed **yearly**, see `limits`")])',
].join("\n");

const cardsProgram = (type: "single" | "multiple") =>
  [
    'root = Form("f", btns, [ctl])',
    'btns = Buttons([Button("Submit")])',
    'ctl = FormControl("Tier", OptionCards("tier", "' +
      type +
      '", [OptionCard("a", "**Basic** plan", "Free for `1` seat"), OptionCard("b", "Pro")]))',
  ].join("\n");

describe("InlineHeader markdown", () => {
  it("draws the heading and the description as inline markdown", () => {
    const { container } = renderAnswerNow(headerProgram);
    const heading = container.querySelector("h4.oui-inline-header__heading")!;
    const description = container.querySelector("p.oui-inline-header__description")!;
    expect([...heading.querySelectorAll("strong, code")].map((el) => el.outerHTML)).toEqual([
      "<strong>Pro</strong>",
      "<code>team-a</code>",
    ]);
    expect([...description.querySelectorAll("strong, code")].map((el) => el.outerHTML)).toEqual([
      "<strong>yearly</strong>",
      "<code>limits</code>",
    ]);
    expect(heading.textContent).toBe("Plan Pro for team-a");
    expect(description.textContent).toBe("Billed yearly, see limits");
  });

  it("draws no description element when there is none", () => {
    const { container } = renderAnswerNow('root = Stack([InlineHeader("Just **a** heading")])');
    expect(container.querySelector("h4 strong")?.textContent).toBe("a");
    expect(container.querySelector(".oui-inline-header__description")).toBeNull();
  });
});

describe("OptionCards markdown", () => {
  it.each(["single", "multiple"] as const)(
    "draws the title and the subtitle of a %s choice as inline markdown",
    (type) => {
      const { container } = renderAnswerNow(cardsProgram(type));
      const card = container.querySelector(".oui-option-card")!;
      expect(card.querySelector(".oui-option-card__title strong")?.textContent).toBe("Basic");
      expect(card.querySelector(".oui-option-card__subtitle code")?.textContent).toBe("1");
    },
  );

  it("names a card by its title as plain text, without the markdown marks", () => {
    const { container } = renderAnswerNow(cardsProgram("single"));
    const [basic, pro] = [...container.querySelectorAll<HTMLElement>(".oui-option-card")];
    const text = (el: HTMLElement, attr: string) =>
      document.getElementById(el.getAttribute(attr)!)?.textContent;
    expect(text(basic!, "aria-labelledby")).toBe("Basic plan");
    expect(text(basic!, "aria-describedby")).toBe("Free for 1 seat");
    expect(text(basic!, "aria-labelledby")).not.toContain("*");
    expect(text(pro!, "aria-labelledby")).toBe("Pro");
    expect(pro!.hasAttribute("aria-describedby")).toBe(false);
  });
});
