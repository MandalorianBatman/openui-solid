import { describe, expect, it } from "vitest";
import { renderAnswerNow } from "./fixtures/render.js";

const FORM = [
  'root = Form("f", btns, [c1, c2, c3, c4, c5, c6])',
  'btns = Buttons([Button("Submit")])',
  'c1 = FormControl("Name", Input("name", "Your name"), "As on your passport")',
  'c2 = FormControl("Bio", TextArea("bio", "About you"))',
  'c3 = FormControl("Size", Select("size", [SelectItem("s", "Small")]))',
  'c4 = FormControl("When", DatePicker("when", "single"))',
  'c5 = FormControl("Range", DatePicker("range", "range"))',
  'c6 = FormControl("Level", Slider("level", "discrete", 0, 10, 1, null, "Level"))',
].join("\n");

const idsIn = (container: HTMLElement) =>
  [...container.querySelectorAll("[id]")].map((el) => el.id);

describe("field ids", () => {
  it("keeps every id unique across two answers with the same form and field names", () => {
    const first = renderAnswerNow(FORM).container;
    const second = renderAnswerNow(FORM).container;
    const ids = [...idsIn(first), ...idsIn(second)];
    expect(ids.length).toBeGreaterThan(12);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("points each label at its own control, and describedby at its own hint", () => {
    const first = renderAnswerNow(FORM).container;
    const second = renderAnswerNow(FORM).container;
    for (const answer of [first, second]) {
      const labels = [...answer.querySelectorAll<HTMLLabelElement>("label.oui-field__label")];
      expect(labels).toHaveLength(6);
      for (const label of labels) {
        const control = label.control!;
        expect(control).not.toBeNull();
        expect(answer.contains(control)).toBe(true);
        expect(control.id).toBe(label.htmlFor);
      }
      const input = answer.querySelector<HTMLInputElement>('input[name="name"]')!;
      const hint = answer.querySelector(".oui-field__hint")!;
      expect(input.getAttribute("aria-describedby")).toBe(hint.id);
      expect(answer.contains(document.getElementById(hint.id))).toBe(true);
    }
  });

  it("never points a label or an ARIA reference at a missing element", () => {
    const program = [
      'root = Form("f", btns, [c1, c2, c3, c4, c5, c6, c7, c8, c9])',
      'btns = Buttons([Button("Submit")])',
      'c1 = FormControl("Plan", RadioGroup("plan", [RadioItem("Free", "No cost", "free")]), "Pick one")',
      'c2 = FormControl("Pets", CheckBoxGroup("pets", [CheckBoxItem("Cat", "Meows", "cat")]), "Any")',
      'c3 = FormControl("Tier", OptionCards("tier", "single", [OptionCard("a", "Basic")]), "Pick one")',
      'c4 = FormControl("Tags", Chips("tags", "multiple", [ChipItem("a", "Alpha")]), "Any")',
      'c5 = FormControl("Budget", Slider("budget", "continuous", 0, 100, 5, [20, 80]), "Range")',
      'c6 = FormControl("Name", Input("name", "Your name", "text", {required: true}), "Required")',
      'c7 = FormControl("Size", Select("size", [SelectItem("s", "Small")]), "Pick one")',
      'c8 = FormControl("Range", DatePicker("range", "range"), "Dates")',
      'c9 = FormControl("Alerts", SwitchGroup("alerts", [SwitchItem("Email", "By mail", "email")]), "Notify me")',
    ].join("\n");
    const { container } = renderAnswerNow(program);
    const references = [
      ...[...container.querySelectorAll("[for]")].map((el) => ["for", el.getAttribute("for")!]),
      ...["aria-labelledby", "aria-describedby"].flatMap((name) =>
        [...container.querySelectorAll(`[${name}]`)].flatMap((el) =>
          el
            .getAttribute(name)!
            .split(" ")
            .map((id) => [name, id]),
        ),
      ),
    ];
    expect(references.length).toBeGreaterThan(12);
    for (const [name, id] of references) {
      expect(container.querySelector(`[id="${id}"]`), `${name}="${id}"`).not.toBeNull();
    }
  });

  it("sends a label click to the control of its own answer", () => {
    const first = renderAnswerNow(FORM).container;
    const second = renderAnswerNow(FORM).container;
    const clicked: Element[] = [];
    for (const answer of [first, second]) {
      const input = answer.querySelector('input[name="name"]')!;
      input.addEventListener("click", () => clicked.push(input));
      answer.querySelector<HTMLLabelElement>("label.oui-field__label")!.click();
    }
    expect(clicked).toEqual([
      first.querySelector('input[name="name"]'),
      second.querySelector('input[name="name"]'),
    ]);
  });

  it("does not change the submitted field name", () => {
    const c = renderAnswerNow(FORM).container;
    expect(c.querySelector("textarea")!.name).toBe("bio");
    expect(c.querySelector("select")!.name).toBe("size");
    expect(c.querySelector('input[name="range-from"]')).not.toBeNull();
  });

  it("gives a control outside a FormControl its own id", () => {
    const a = renderAnswerNow('root = Input("name", "Your name")').container;
    const b = renderAnswerNow('root = Input("name", "Your name")').container;
    const idA = a.querySelector("input")!.id;
    expect(idA).not.toBe("");
    expect(idA).not.toBe(b.querySelector("input")!.id);
  });
});
