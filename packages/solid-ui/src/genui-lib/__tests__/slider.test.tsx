import { describe, expect, it } from "vitest";
import { renderAnswerNow, settle } from "./fixtures/render.js";

const slider = (args: string, hint = "") =>
  [
    'root = Form("f", btns, [ctl])',
    'btns = Buttons([Button("Submit")])',
    `ctl = FormControl("Budget", Slider(${args})${hint})`,
  ].join("\n");

const thumbs = (c: HTMLElement) => [...c.querySelectorAll<HTMLInputElement>('input[type="range"]')];

describe("Slider", () => {
  it("binds the FormControl label to the slider and draws no second label", () => {
    const c = renderAnswerNow(
      slider('"budget", "discrete", 0, 10, 1, null, "Budget", {required: true}', ', "In dollars"'),
    ).container;
    const label = c.querySelector<HTMLLabelElement>("label.oui-field__label")!;
    const input = thumbs(c)[0]!;
    expect(label.control).toBe(input);
    expect(c.querySelectorAll("label")).toHaveLength(1);
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(c.querySelector(".oui-field__hint")!.id);
  });

  it("marks the slider invalid after a failed required rule", async () => {
    const c = renderAnswerNow(
      slider('"budget", "discrete", 0, 10, 1, null, "Budget", {required: true}'),
    ).container;
    await settle(4);
    expect(thumbs(c)[0]!.hasAttribute("aria-invalid")).toBe(false);
    [...c.querySelectorAll("button")].find((b) => b.textContent === "Submit")!.click();
    await settle(4);
    expect(thumbs(c)[0]!.getAttribute("aria-invalid")).toBe("true");
  });

  it("keeps its own label outside a FormControl, bound to the slider", () => {
    const c = renderAnswerNow(
      'root = Slider("budget", "discrete", 0, 10, 1, null, "Budget")',
    ).container;
    const label = c.querySelector<HTMLLabelElement>("label.oui-slider__label")!;
    expect(label.textContent).toBe("Budget");
    expect(label.control).toBe(thumbs(c)[0]);
  });

  it("names each thumb of a range slider", () => {
    const c = renderAnswerNow(
      slider('"budget", "continuous", 0, 100, 5, [20, 80], "Budget"'),
    ).container;
    const [low, high] = thumbs(c);
    expect(low!.value).toBe("20");
    expect(high!.value).toBe("80");
  });

  it("names the thumbs of a range slider from the visible label of its FormControl", () => {
    const c = renderAnswerNow(
      [
        'root = Form("f", btns, [ctl])',
        'btns = Buttons([Button("Submit")])',
        'ctl = FormControl("Price range", Slider("cost", "continuous", 0, 100, 5, [20, 80]))',
      ].join("\n"),
    ).container;
    const labelId = c.querySelector("label.oui-field__label")!.id;
    const [low, high] = thumbs(c);
    for (const [thumb, ending] of [
      [low!, "minimum"],
      [high!, "maximum"],
    ] as const) {
      expect(thumb.getAttribute("aria-labelledby")).toBe(`${labelId} ${thumb.id}`);
      expect(thumb.getAttribute("aria-label")).toBe(ending);
    }
    expect(low!.id).not.toBe(high!.id);
  });

  it("names the thumbs of a range slider outside a FormControl from its own label", () => {
    const c = renderAnswerNow(
      'root = Slider("budget", "continuous", 0, 100, 5, [20, 80], "Budget")',
    ).container;
    const [low, high] = thumbs(c);
    expect(low!.getAttribute("aria-label")).toBe("Budget minimum");
    expect(high!.getAttribute("aria-label")).toBe("Budget maximum");
    expect(low!.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("rests a thumb at its end of the track when its entry is not a number", () => {
    const c = renderAnswerNow(
      slider('"budget", "continuous", 10, 90, 5, [null, 60], "Budget"'),
    ).container;
    const [low, high] = thumbs(c);
    expect(low!.value).toBe("10");
    expect(high!.value).toBe("60");
    expect(c.querySelector("output")!.textContent).toBe("10 - 60");
    expect(c.innerHTML).not.toContain("NaN");
  });
});
