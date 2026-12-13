// EditableTable: half-streamed rows draw without a render error, and number cells keep what the user types.
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer, runtimeErrors } from "../../__tests__/fixtures/render.js";

const answer = `root = EditableTable("roster", [name, score], [r1, r2, r3])
name = { type: "text", key: "name", header: "Name" }
score = { type: "number", key: "score", header: "Score" }
r1 = { id: "1", values: ["Alex", 5] }
r2 = { id: "2", values: ["Sam", 7] }
r3 = { id: "3", values: ["Kim", 9] }`;

const mount = () => renderAnswer("", { isStreaming: true });

describe("EditableTable", () => {
  it("stays drawn while each row streams in, including rows whose values have not arrived", () => {
    const s = mount();
    const firstRow = answer.indexOf("r1 =");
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
    expect(s.container.querySelector<HTMLInputElement>(".oui-editable-table input")!.value).toBe(
      "Changed",
    );
    expect(s.container.textContent).toContain("1 changes made");
  });

  it("marks its header cells as column headers", () => {
    const s = mount();
    s.setResponse(answer);
    flush();
    const scopes = [...s.container.querySelectorAll("th")].map((th) => th.getAttribute("scope"));
    expect(scopes).toEqual(["col", "col"]);
  });

  it("counts a row added or removed after the answer completed as a change", () => {
    const s = mount();
    s.setResponse(answer);
    flush();
    s.setStreaming(false);
    flush();
    expect(s.container.textContent).not.toContain("changes made");

    s.setResponse(
      answer
        .replace(
          "root = EditableTable",
          'r4 = { id: "4", values: ["Lee", 1] }\nroot = EditableTable',
        )
        .replace("[r1, r2, r3]", "[r1, r2, r3, r4]"),
    );
    flush();
    expect(s.container.querySelectorAll("tbody tr")).toHaveLength(4);
    expect(s.container.textContent).toContain("1 changes made");

    s.setResponse(answer.replace("[r1, r2, r3]", "[r1, r2]"));
    flush();
    expect(s.container.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(s.container.textContent).toContain("1 changes made");
  });
});
