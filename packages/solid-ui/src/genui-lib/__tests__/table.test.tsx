import { describe, expect, it } from "vitest";
import { renderAnswer, settle } from "./fixtures/render.js";

async function mount(response: string) {
  const { container } = renderAnswer(response);
  await settle();
  return container;
}

describe("Table pager", () => {
  const program = [
    "root = Stack([tbl])",
    'tbl = Table([Col("N", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "number"), Col("Name", ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"])])',
  ].join("\n");

  it("pages ten rows at a time", async () => {
    const container = await mount(program);
    const pager = () => container.querySelector(".oui-table__pager")!;
    const rows = () => [...container.querySelectorAll("tbody tr")].map((row) => row.textContent);

    expect(pager().outerHTML).toMatchInlineSnapshot(
      `"<div class="oui-table__pager"><button type="button" class="oui-icon-button oui-icon-button--secondary oui-icon-button--small oui-icon-button--square" aria-label="Previous page" disabled="">‹</button><span class="oui-table__page">1 / 2<!----></span><button type="button" class="oui-icon-button oui-icon-button--secondary oui-icon-button--small oui-icon-button--square" aria-label="Next page">›</button></div>"`,
    );
    expect(rows()).toHaveLength(10);
    expect(rows()[0]).toBe("1a");

    container.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    await settle();
    expect(pager().outerHTML).toMatchInlineSnapshot(
      `"<div class="oui-table__pager"><button type="button" class="oui-icon-button oui-icon-button--secondary oui-icon-button--small oui-icon-button--square" aria-label="Previous page">‹</button><span class="oui-table__page">2 / 2<!----></span><button type="button" class="oui-icon-button oui-icon-button--secondary oui-icon-button--small oui-icon-button--square" aria-label="Next page" disabled="">›</button></div>"`,
    );
    expect(rows()).toEqual(["11k", "12l"]);

    container.querySelector<HTMLButtonElement>('[aria-label="Previous page"]')!.click();
    await settle();
    expect(rows()).toHaveLength(10);
  });

  it("has no pager for ten rows or fewer", async () => {
    const container = await mount('root = Stack([Table([Col("N", [1, 2, 3])])])');
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(container.querySelector(".oui-table__pager")).toBeNull();
  });
});
