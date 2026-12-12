import { describe, expect, it } from "vitest";
import {
  arcPath,
  bandPath,
  chartColor,
  circularRuns,
  createStacker,
  formatTick,
  formatValue,
  linePath,
  niceTicks,
  seriesLegend,
  tooltipRows,
  valueExtent,
} from "../chartUtils.js";

describe("niceTicks", () => {
  it("starts a flat positive series at 0", () => {
    const t = niceTicks(5, 5);
    expect(t.min).toBe(0);
    expect(t.max).toBeGreaterThanOrEqual(5);
  });

  it("gives an all-zero series the range 0..1", () => {
    const t = niceTicks(0, 0);
    expect(t.min).toBe(0);
    expect(t.max).toBe(1);
  });

  it("falls back to 0..1 for non-finite input", () => {
    const t = niceTicks(Number.NaN, 1);
    expect(t.min).toBe(0);
    expect(t.max).toBe(1);
    expect(t.ticks.every(Number.isFinite)).toBe(true);
  });

  it("covers a range across zero with round ticks that include 0", () => {
    const t = niceTicks(-3, 7);
    expect(t.min).toBeLessThanOrEqual(-3);
    expect(t.max).toBeGreaterThanOrEqual(7);
    expect(t.ticks).toContain(0);
    const gaps = t.ticks.slice(1).map((v, i) => Number((v - t.ticks[i]!).toPrecision(12)));
    expect(new Set(gaps)).toEqual(new Set([t.step]));
  });
});

describe("formatTick and formatValue", () => {
  it("shows as many decimals as a fractional tick step needs", () => {
    expect(formatTick(0.25, 0.25)).toBe("0.25");
    expect(formatTick(0.5, 0.1)).toBe("0.5");
  });

  it("keeps small values exact and abbreviates thousands", () => {
    expect(formatValue(0.0042)).toBe("0.0042");
    expect(formatValue(0.025)).toBe("0.025");
    expect(formatValue(12.345)).toBe("12.35");
    expect(formatValue(-0.5)).toBe("-0.5");
    expect(formatValue(0)).toBe("0");
    expect(formatValue(1234.5)).toBe("1,234.5");
    expect(formatValue(25000)).toBe("25K");
  });
});

describe("circularRuns", () => {
  it("returns null when every axis is present", () => {
    expect(circularRuns([true, true, true])).toBeNull();
  });

  it("joins a run that wraps from the last axis to the first", () => {
    expect(circularRuns([true, false, true, true])).toEqual([[2, 3, 0]]);
  });

  it("splits runs at each missing axis", () => {
    expect(circularRuns([true, false, true, false])).toEqual([[2], [0]]);
    expect(circularRuns([false, false])).toEqual([]);
  });
});

describe("path builders", () => {
  it("leaves a gap at a missing point and skips a lone point", () => {
    const d = linePath([{ x: 0, y: 0 }, { x: 10, y: 10 }, null, { x: 30, y: 30 }], "linear");
    expect(d).toBe("M0,0L10,10");
  });

  it("draws a natural curve between two points as a straight line", () => {
    expect(
      linePath(
        [
          { x: 0, y: 0 },
          { x: 10, y: 10 },
        ],
        "natural",
      ),
    ).toBe("M0,0L10,10");
  });

  it("closes each band", () => {
    const top = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ];
    const bottom = [
      { x: 0, y: 10 },
      { x: 10, y: 10 },
    ];
    const d = bandPath(top, bottom, "linear");
    expect(d).toBe("M0,0L10,0L10,10L0,10Z");
  });

  it("draws a full circle as an arc whose ends do not meet", () => {
    const d = arcPath(150, 150, 0, 140, 0, 2 * Math.PI);
    const ends = /^M150,150L([\d.]+),([\d.]+)A140,140,0,1,1,([\d.]+),([\d.]+)Z$/.exec(d);
    expect(ends).not.toBeNull();
    const [, x0, y0, x1, y1] = ends!;
    expect(`${x0},${y0}`).not.toBe(`${x1},${y1}`);
  });
});

describe("series helpers", () => {
  const rows = [
    { category: "a", s1: 4, s2: -2 },
    { category: "b", s1: 3, s2: 5 },
  ];

  it("finds the value extent, grouped and stacked", () => {
    expect(valueExtent(rows, ["s1", "s2"], false)).toEqual([-2, 5]);
    expect(valueExtent(rows, ["s1", "s2"], true)).toEqual([-2, 8]);
  });

  it("stacks positive and negative values separately", () => {
    const stackFrom = createStacker();
    expect([4, -2, 3, -1].map(stackFrom)).toEqual([0, 0, 4, -2]);
  });

  it("builds tooltip rows only for series with a value", () => {
    expect(tooltipRows({ category: "a", s1: 1500, s2: null }, ["s1", "s2"])).toEqual([
      { color: chartColor(0), label: "s1", value: "1,500" },
    ]);
  });

  it("draws a legend only for two or more series, in palette order", () => {
    expect(seriesLegend(["only"])).toEqual([]);
    expect(seriesLegend(["a", "b"])).toEqual([
      { label: "a", color: chartColor(0) },
      { label: "b", color: chartColor(1) },
    ]);
  });
});
