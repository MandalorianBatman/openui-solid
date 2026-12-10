// EditableTable: half-streamed rows draw without a render error, and number cells keep what the user types.
import { render } from "@solidjs/web";
import { Renderer, type OpenUIError } from "openui-solid";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { openuiLibrary } from "../src/index";

const answer = `root = EditableTable("roster", [name, score], [r1, r2, r3])
name = { type: "text", key: "name", header: "Name" }
score = { type: "number", key: "score", header: "Score" }
r1 = { id: "1", values: ["Alex", 5] }
r2 = { id: "2", values: ["Sam", 7] }
r3 = { id: "3", values: ["Kim", 9] }`;

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((c) => c()));

function mount() {
  const [response, setResponse] = createSignal("");
  const [streaming, setStreaming] = createSignal(true);
  const errors: OpenUIError[] = [];
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => (
      <Renderer
        response={response()}
        isStreaming={streaming()}
        library={openuiLibrary}
        onError={(e) => errors.splice(0, errors.length, ...e)}
      />
    ),
    container,
  );
  cleanups.push(() => {
    dispose();
    container.remove();
  });
  return { container, errors, setResponse, setStreaming };
}

const runtimeErrors = (errors: OpenUIError[]) =>
  errors.filter((e) => e.source === "runtime").map((e) => e.message);

describe("EditableTable", () => {
  it("stays drawn while each row streams in, including rows whose values have not arrived", () => {
    const s = mount();
    const firstRow = answer.indexOf("r2 =");
    let seenPartial = false;
    for (let i = firstRow; i <= answer.length; i++) {
      s.setResponse(answer.slice(0, i));
      flush();
      expect(runtimeErrors(s.errors), answer.slice(0, i)).toEqual([]);
      expect(s.container.querySelectorAll("table").length, answer.slice(0, i)).toBe(1);
      // A row that has its id but not yet its values.
      if (/r2 = \{ id: "2"(, val?u?e?s?:?)?$/.test(answer.slice(0, i))) seenPartial = true;
    }
    expect(seenPartial).toBe(true);
    s.setStreaming(false);
    flush();
    expect(s.container.querySelectorAll("tbody tr").length).toBe(3);
    expect(runtimeErrors(s.errors)).toEqual([]);
  });

  it("keeps decimals typed into a number cell", () => {
    const s = mount();
    s.setResponse(answer);
    flush();
    s.setStreaming(false);
    flush();
    const input = s.container.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
    expect(input.value).toBe("5");
    // Key by key, including the half-typed "1." a browser number input would report as "1".
    for (const typed of ["1", "1.", "1.0", "1.05"]) {
      input.value = typed;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      flush();
      expect(input.value).toBe(typed);
    }
    expect(s.container.textContent).toContain("1 changes made");
  });

  it("keeps unsaved edits when another field in the answer changes", () => {
    const s = mount();
    s.setResponse(`root = Stack([table, chips])
table = EditableTable("roster", [name], [r1])
name = { type: "text", key: "name", header: "Name" }
r1 = { id: "1", values: ["Alex"] }
chips = Chips("tools", "multiple", [ChipItem("figma", "Figma"), ChipItem("slack", "Slack")])`);
    flush();
    s.setStreaming(false);
    flush();
    const input = s.container.querySelector<HTMLInputElement>(".oui-editable-table input")!;
    input.value = "Changed";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    flush();
    expect(s.container.textContent).toContain("1 changes made");
    s.container.querySelector<HTMLButtonElement>(".oui-chip")!.click();
    flush();
    expect(s.container.querySelector<HTMLInputElement>(".oui-editable-table input")!.value).toBe("Changed");
    expect(s.container.textContent).toContain("1 changes made");
  });
});
