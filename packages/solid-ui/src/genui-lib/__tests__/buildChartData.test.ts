import { describe, expect, it } from "vitest";
import { buildChartData, buildSliceData } from "../helpers.js";

describe("buildChartData: tabular rows (Query results)", () => {
  it("keeps a SQL NULL as null so line and area charts show a gap, not a 0", () => {
    const data = buildChartData(
      ["month", "revenue"],
      [
        ["Jan", 120],
        ["Feb", null],
        ["Mar", 0],
      ],
    );
    expect(data).toEqual([
      { category: "Jan", revenue: 120 },
      { category: "Feb", revenue: null },
      { category: "Mar", revenue: 0 },
    ]);
  });

  it("reads numeric strings and treats empty or non-numeric cells as missing", () => {
    const data = buildChartData(
      ["day", "views"],
      [
        ["Mon", "42"],
        ["Tue", ""],
        ["Wed", "n/a"],
      ],
    );
    expect(data.map((row) => row["views"])).toEqual([42, null, null]);
  });

  it("plots boolean cells as 1 and 0", () => {
    const data = buildChartData(
      ["day", "up"],
      [
        ["Mon", true],
        ["Tue", false],
      ],
    );
    expect(data.map((row) => row["up"])).toEqual([1, 0]);
  });
});

const el = (props: Record<string, unknown>) => ({ type: "element", props });

describe("buildChartData / buildSliceData: Series and Slice elements", () => {
  it("keeps a null Series value as null (a gap, not 0)", () => {
    const data = buildChartData(
      ["Jan", "Feb", "Mar"],
      [el({ category: "a", values: [1, null, 3] })],
    );
    expect(data.map((row) => row["a"])).toEqual([1, null, 3]);
  });

  it("normalises Series values like tabular cells: numeric strings become numbers, junk a gap", () => {
    const data = buildChartData(
      ["Jan", "Feb", "Mar"],
      [el({ category: "a", values: ["12", {}, true] })],
    );
    expect(data.map((row) => row["a"])).toEqual([12, null, 1]);
  });

  it("keeps a Slice without a value as null, not 0", () => {
    const data = buildSliceData([
      el({ category: "x", value: 5 }),
      el({ category: "y", value: null }),
    ]);
    expect(data.map((row) => row["value"])).toEqual([5, null]);
  });
});
