import type { FormValidationContextValue } from "openui-solid";
import { flush } from "solid-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderAnswer } from "./fixtures/render";

// Every Form's validation, wrapped so the tests can see which fields register and unregister.
const validations: FormValidationContextValue[] = [];
const registrations: string[] = [];
vi.mock("openui-solid", async (importOriginal) => {
  const original = await importOriginal<typeof import("openui-solid")>();
  return {
    ...original,
    createFormValidation: () => {
      const validation = original.createFormValidation();
      const registerField = validation.registerField;
      const unregisterField = validation.unregisterField;
      validation.registerField = (name, ...rest) => {
        registrations.push(`+${name}`);
        return registerField(name, ...rest);
      };
      validation.unregisterField = (name) => {
        registrations.push(`-${name}`);
        return unregisterField(name);
      };
      validations.push(validation);
      return validation;
    },
  };
});

const FIELDS = [
  'c1 = FormControl("Name", Input("name", "Your name", "text", {required: true}))',
  'c2 = FormControl("Bio", TextArea("bio", "About you", 3, {required: true}))',
  'c3 = FormControl("Size", Select("size", [SelectItem("s", "Small"), SelectItem("l", "Large")], "Pick one", {required: true}))',
  'c4 = FormControl("Level", Slider("level", "discrete", 0, 10, 1, null, "Level", {required: true}))',
  'c5 = FormControl("Pets", CheckBoxGroup("pets", [CheckBoxItem("Cat", "Meows", "cat"), CheckBoxItem("Dog", "Barks", "dog")], {required: true}))',
  'c6 = FormControl("Plan", RadioGroup("plan", [RadioItem("Free", "No cost", "free"), RadioItem("Pro", "Paid", "pro")], null, {required: true}))',
  'c7 = FormControl("When", DatePicker("when", "single", {required: true}))',
  'c8 = FormControl("Tags", Chips("tags", "multiple", [ChipItem("a", "Alpha"), ChipItem("b", "Beta")], {required: true}))',
  'c9 = FormControl("Tier", OptionCards("tier", "single", [OptionCard("x", "Basic"), OptionCard("y", "Premium")], {required: true}))',
];

const program = (fields: string) =>
  [
    "root = Stack([form])",
    `form = Form("signup", btns, [${fields}])`,
    'btns = Buttons([Button("Submit")])',
    ...FIELDS,
  ].join("\n");

const ALL = program("c1, c2, c3, c4, c5, c6, c7, c8, c9");

// The helper disposes the tree after the test, which unregisters its fields: reset beforehand.
beforeEach(() => {
  validations.length = 0;
  registrations.length = 0;
});

async function settle() {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((r) => setTimeout(r, 0));
  }
  flush();
}

function mount(initial: string, isStreaming = false) {
  const s = renderAnswer(initial, { isStreaming });
  flush();
  return s;
}

const errorTexts = (container: HTMLElement) =>
  [...container.querySelectorAll(".oui-field")].map((field) => [
    field.querySelector(".oui-field__label")?.textContent,
    field.querySelector(".oui-field__hint--error")?.textContent ?? null,
  ]);

/** The fields registered with the Form now, after every register and unregister so far. */
function registered(): string[] {
  const names = new Set<string>();
  for (const entry of registrations) {
    if (entry.startsWith("+")) names.add(entry.slice(1));
    else names.delete(entry.slice(1));
  }
  return [...names].sort();
}

const ALL_NAMES = ["bio", "level", "name", "pets", "plan", "size", "tags", "tier", "when"];

function clickButton(container: HTMLElement, label: string) {
  [...container.querySelectorAll("button")].find((b) => b.textContent === label)!.click();
}

function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Fills every field of FIELDS that is on screen. */
async function fillAll(container: HTMLElement) {
  const input = container.querySelector<HTMLInputElement>('input[name="name"]');
  if (input) setValue(input, "Ada");
  setValue(container.querySelector("textarea")!, "Mathematician");
  setValue(container.querySelector("select")!, "s");
  setValue(container.querySelector<HTMLInputElement>('input[type="range"]')!, "4");
  container.querySelector<HTMLInputElement>('input[name="cat"]')!.click();
  container.querySelector<HTMLInputElement>('input[value="pro"]')!.click();
  setValue(container.querySelector<HTMLInputElement>('input[type="date"]')!, "2026-01-02");
  clickButton(container, "Alpha");
  clickButton(container, "Premium");
  await settle();
}

describe("Form validation", () => {
  it("registers every required field once the answer is complete", async () => {
    mount(ALL);
    await settle();
    expect(validations).toHaveLength(1);
    expect(registered()).toEqual(ALL_NAMES);
  });

  it("shows an error on every empty required field when the primary button is clicked", async () => {
    const { container, actions } = mount(ALL);
    await settle();
    expect(errorTexts(container).every(([, error]) => error === null)).toBe(true);

    clickButton(container, "Submit");
    await settle();
    expect(actions).toHaveLength(0);
    expect(errorTexts(container)).toEqual([
      ["Name*", "This field is required"],
      ["Bio*", "This field is required"],
      ["Size*", "This field is required"],
      ["Level*", "This field is required"],
      ["Pets*", "At least one option is required"],
      ["Plan*", "This field is required"],
      ["When*", "This field is required"],
      ["Tags*", "This field is required"],
      ["Tier*", "This field is required"],
    ]);
    expect(container.querySelectorAll('.oui-field [role="alert"]')).toHaveLength(9);
  });

  it("clears the errors as the fields are filled, then sends the action", async () => {
    const { container, actions } = mount(ALL);
    await settle();
    clickButton(container, "Submit");
    await settle();

    await fillAll(container);
    expect(errorTexts(container).map(([, error]) => error)).toEqual(Array(9).fill(null));

    clickButton(container, "Submit");
    await settle();
    expect(actions).toHaveLength(1);
    const event = actions[0] as {
      humanFriendlyMessage: string;
      formName: string;
      formState: Record<string, Record<string, { value: unknown; componentType?: string }>>;
    };
    expect(event.humanFriendlyMessage).toBe("Submit");
    expect(event.formName).toBe("signup");
    const fields = event.formState.signup!;
    const pick = (key: "value" | "componentType") =>
      Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field[key]]));
    expect(pick("value")).toEqual({
      name: "Ada",
      bio: "Mathematician",
      size: "s",
      level: [4],
      pets: { cat: true, dog: false },
      plan: "pro",
      when: "2026-01-02",
      tags: ["a"],
      tier: "y",
    });
    // Fields written through useStateField carry no componentType; the selection fields do.
    expect(pick("componentType")).toEqual({
      name: undefined,
      bio: undefined,
      size: undefined,
      level: undefined,
      pets: undefined,
      plan: undefined,
      when: undefined,
      tags: "Chips",
      tier: "OptionCards",
    });
  });

  it("unregisters a field when it unmounts", async () => {
    const { container, actions, setResponse } = mount(ALL);
    await settle();
    expect(registered()).toContain("name");

    setResponse(program("c2, c3, c4, c5, c6, c7, c8, c9"));
    await settle();
    expect(container.querySelector('input[name="name"]')).toBeNull();
    expect(registrations.at(-1)).not.toBe("+name");
    expect(registered()).toEqual(ALL_NAMES.filter((name) => name !== "name"));

    // The removed field no longer blocks the form.
    await fillAll(container);
    clickButton(container, "Submit");
    await settle();
    expect(actions).toHaveLength(1);
  });

  it("registers no field while the answer is streaming", async () => {
    const { container, setStreaming } = mount(ALL, true);
    await settle();
    expect(container.querySelectorAll(".oui-field")).toHaveLength(9);
    expect(registrations).toEqual([]);
    expect(
      [...container.querySelectorAll<HTMLButtonElement>("button")].every((b) => b.disabled),
    ).toBe(true);

    setStreaming(false);
    await settle();
    expect(registered()).toEqual(ALL_NAMES);
  });
});
