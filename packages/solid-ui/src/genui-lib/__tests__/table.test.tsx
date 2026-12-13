import { readFileSync } from "node:fs";
import { join } from "node:path";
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

describe("Table cells", () => {
  it("prints numbers as written, whatever the column type", async () => {
    const container = await mount(
      'root = Stack([Table([Col("Year", [2024, 2025], "number"), Col("Population", [1234567.5], "number")])])',
    );
    const rows = [...container.querySelectorAll("tbody tr")].map((row) =>
      [...row.querySelectorAll("td")].map((td) => td.textContent),
    );
    expect(rows).toEqual([
      ["2024", "1234567.5"],
      ["2025", ""],
    ]);
  });

  it("marks header cells as column headers", async () => {
    const container = await mount('root = Stack([Table([Col("A", [1]), Col("B", [2])])])');
    const scopes = [...container.querySelectorAll("th")].map((th) => th.getAttribute("scope"));
    expect(scopes).toEqual(["col", "col"]);
  });
});

describe("Table loading state", () => {
  const program = [
    "root = Stack([tbl])",
    'rows = Query("load_rows", {}, { names: [] })',
    'tbl = Table([Col("Name", rows.names), Col("Role", rows.names), Col("Team", rows.names), Col("Site", rows.names)])',
  ].join("\n");

  it("shows a skeleton while the Query has no rows yet, then the table", async () => {
    let answer: (value: { names: string[] }) => void = () => {};
    const { container } = renderAnswer(program, {
      toolProvider: { load_rows: () => new Promise((resolve) => (answer = resolve)) },
    });
    await settle();

    const skeleton = container.querySelector(".oui-table--skeleton");
    expect(skeleton?.getAttribute("role")).toBe("status");
    expect(skeleton?.getAttribute("aria-busy")).toBe("true");
    // A header line and five body lines, one cell per column.
    expect(skeleton?.querySelectorAll(".oui-table__skeleton-row")).toHaveLength(6);
    expect(skeleton?.querySelectorAll(".oui-table__skeleton-cell")).toHaveLength(24);
    expect(container.querySelector("table")).toBeNull();

    answer({ names: ["Ada", "Grace"] });
    await settle(6);
    expect(container.querySelector(".oui-table--skeleton")).toBeNull();
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  it("only animates the skeleton when the user has not asked for reduced motion", () => {
    const dataCss = readFileSync(join(import.meta.dirname, "../../styles/data.css"), "utf8");
    const animations = [...dataCss.matchAll(/animation: oui-table-skeleton-pulse/g)];
    expect(animations).toHaveLength(1);
    const at = animations[0]!.index;
    expect(dataCss.slice(dataCss.lastIndexOf("@media", at), at)).toContain(
      "prefers-reduced-motion: no-preference",
    );
  });
});
