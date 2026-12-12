import { describe, expect, it } from "vitest";
import { renderAnswerNow, settle } from "./fixtures/render.js";

function mount(program: string) {
  return renderAnswerNow(program).container;
}

describe("form field ARIA", () => {
  it("names a group by its FormControl label instead of its field name", () => {
    const c = mount(
      [
        'root = Form("f", btns, [ctl])',
        'btns = Buttons([Button("Submit")])',
        'ctl = FormControl("Plan", RadioGroup("plan", [RadioItem("Free", "No cost", "free")]))',
      ].join("\n"),
    );
    const label = c.querySelector(".oui-field__label")!;
    const group = c.querySelector('[role="radiogroup"]')!;
    expect(label.id).not.toBe("");
    expect(group.getAttribute("aria-labelledby")).toBe(label.id);
    expect(group.hasAttribute("aria-label")).toBe(false);
  });

  it("falls back to the field name for a group outside a FormControl", () => {
    const c = mount('root = RadioGroup("plan", [RadioItem("Free", "No cost", "free")])');
    const group = c.querySelector('[role="radiogroup"]')!;
    expect(group.getAttribute("aria-label")).toBe("plan");
    expect(group.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("marks a required input and points it at its hint", () => {
    const c = mount(
      [
        'root = Form("f", btns, [ctl])',
        'btns = Buttons([Button("Submit")])',
        'ctl = FormControl("Name", Input("name", "Your name", "text", {required: true}), "As on your passport")',
      ].join("\n"),
    );
    const input = c.querySelector("input")!;
    const hint = c.querySelector(".oui-field__hint")!;
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(hint.id).not.toBe("");
    expect(input.getAttribute("aria-describedby")).toBe(hint.id);
  });

  it("marks every group field invalid after a failed required rule", async () => {
    const c = mount(
      [
        'root = Form("f", btns, [c1, c2, c3, c4])',
        'btns = Buttons([Button("Submit")])',
        'c1 = FormControl("Pets", CheckBoxGroup("pets", [CheckBoxItem("Cat", "Meows", "cat")], {required: true}))',
        'c2 = FormControl("Plan", RadioGroup("plan", [RadioItem("Free", "No cost", "free")], null, {required: true}))',
        'c3 = FormControl("Tags", Chips("tags", "multiple", [ChipItem("a", "Alpha")], {required: true}))',
        'c4 = FormControl("Tier", OptionCards("tier", "single", [OptionCard("x", "Basic")], {required: true}))',
      ].join("\n"),
    );
    // Fields register from an effect once the answer is complete.
    await settle(4);
    const group = (label: string) => {
      const field = [...c.querySelectorAll(".oui-field")].find(
        (f) => f.querySelector(".oui-field__label")?.textContent === `${label}*`,
      )!;
      return field.querySelector('[role="group"], [role="radiogroup"]')!;
    };
    expect(group("Pets").hasAttribute("aria-invalid")).toBe(false);

    [...c.querySelectorAll("button")].find((b) => b.textContent === "Submit")!.click();
    await settle(4);
    expect(group("Pets").getAttribute("aria-invalid")).toBe("true");
    expect(group("Plan").getAttribute("aria-invalid")).toBe("true");
    expect(group("Tags").getAttribute("aria-invalid")).toBe("true");
    expect(group("Tier").getAttribute("aria-invalid")).toBe("true");
  });

  it("leaves an optional input outside a FormControl without ARIA state", () => {
    const c = mount('root = Input("name", "Your name")');
    const input = c.querySelector("input")!;
    expect(input.hasAttribute("aria-required")).toBe(false);
    expect(input.hasAttribute("aria-describedby")).toBe(false);
  });
});
