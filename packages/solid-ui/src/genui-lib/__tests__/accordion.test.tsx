// Accordion auto-open, ported from upstream's Accordion.test.tsx.
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer } from "./fixtures/render.js";

type Item = { value: string; trigger: string; text: string };

const apple: Item = { value: "a", trigger: "Apple", text: "Apple section" };
const banana: Item = { value: "b", trigger: "Banana", text: "Banana section" };

const program = (items: Item[]) =>
  [
    `root = Stack([Accordion([${items.map((_, i) => `i${i}`).join(", ")}])])`,
    ...items.map(
      (item, i) =>
        `i${i} = AccordionItem("${item.value}", "${item.trigger}", [TextContent("${item.text}")])`,
    ),
  ].join("\n");

function mount(items: Item[], isStreaming = false) {
  const answer = renderAnswer(program(items), { isStreaming });
  flush();
  return {
    ...answer,
    push(next: Item[]) {
      answer.setResponse(program(next));
      flush();
    },
    open: () =>
      [...answer.container.querySelectorAll('button[aria-expanded="true"]')].map((b) =>
        b.textContent?.trim(),
      ),
    trigger: (label: string) =>
      [...answer.container.querySelectorAll<HTMLButtonElement>(".oui-accordion__trigger")].find(
        (b) => b.textContent?.trim() === label,
      )!,
  };
}

describe("Accordion auto-open", () => {
  it("opens the first item when it mounts with every item present", () => {
    expect(mount([apple, banana]).open()).toEqual(["Apple"]);
  });

  it("opens the newest item as items stream in", () => {
    const s = mount([], true);
    s.push([apple]);
    expect(s.open()).toEqual(["Apple"]);
    s.push([apple, banana]);
    expect(s.open()).toEqual(["Banana"]);
  });

  it("keeps the newest item open while its value is still streaming in", () => {
    const s = mount([apple], true);
    s.push([apple, { ...banana, value: "ba" }]);
    s.push([apple, { ...banana, value: "banana" }]);
    expect(s.open()).toEqual(["Banana"]);
  });

  it("stops following the model once the user opens a section", () => {
    const s = mount([apple], true);
    s.trigger("Apple").click();
    flush();
    expect(s.open()).toEqual([]);
    s.push([apple, banana]);
    expect(s.open()).toEqual([]);
    s.trigger("Banana").click();
    flush();
    expect(s.open()).toEqual(["Banana"]);
  });
});
