// Chart geometry regressions: stacked areas, gaps in radar charts and small-value tick labels.
import { render } from "@solidjs/web";
import { Renderer } from "openui-solid";
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { formatValue } from "../src/genui-lib/Charts/svg/chartUtils";
import { openuiLibrary } from "../src/index";

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

function show(program: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => <Renderer response={program} isStreaming={false} library={openuiLibrary} />,
    container,
  );
  flush();
  cleanup = () => {
    dispose();
    container.remove();
  };
  return container;
}

/** The [x, y] vertices of a path made of M/L commands. */
const vertices = (d: string) =>
  [...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);

/** The y-axis tick labels of a cartesian chart. */
const yTicks = (c: HTMLElement) =>
  [...c.querySelectorAll('text.oui-chart__tick[dominant-baseline="central"]')].map(
    (t) => t.textContent,
  );

describe("AreaChart", () => {
  it("stacks series: the second series sits on top of the first", () => {
    const c = show(
      `root = AreaChart(["Q1", "Q2"], [Series("A", [10, 20]), Series("B", [5, 5])], "linear")`,
    );
    const lines = [...c.querySelectorAll("path.oui-chart__line")].map((p) =>
      vertices(p.getAttribute("d")!),
    );
    expect(lines).toHaveLength(2);
    const [a, b] = lines as [number[][], number[][]];
    expect(a).toHaveLength(2);
    expect(b).toHaveLength(2);
    // SVG y grows downwards: B's line (the running total 15, 25) is above A's (10, 20).
    for (let i = 0; i < 2; i++) expect(b[i]![1]!).toBeLessThan(a[i]![1]!);
    // The axis covers the stacked total (25), not just the largest single value (20).
    expect(Math.max(...yTicks(c).map(Number))).toBeGreaterThanOrEqual(25);
    // B's band starts on A's line rather than on the zero line.
    const bands = [...c.querySelectorAll("path.oui-chart__area")].map((p) =>
      vertices(p.getAttribute("d")!),
    );
    const bandB = bands[1]!;
    expect(bandB.map((p) => p[1])).toEqual(expect.arrayContaining([a[0]![1], a[1]![1]]));
  });
});

describe("RadarChart", () => {
  it("leaves a gap at a missing value instead of collapsing to the centre", () => {
    const c = show(
      `root = RadarChart(["A", "B", "C", "D"], [Series("s", [50, null, 50, 50])])`,
    );
    expect(c.innerHTML).not.toContain("NaN");
    const line = c.querySelector("path.oui-chart__line")!.getAttribute("d")!;
    const pts = vertices(line);
    // Axes C, D and A (wrapping round); B is left out.
    expect(pts).toHaveLength(3);
    expect(line).not.toContain("Z");
    const centre = 190;
    for (const [x, y] of pts) expect(Math.hypot(x! - centre, y! - centre)).toBeGreaterThan(1);
  });

  it("draws a closed polygon when every value is present", () => {
    const c = show(`root = RadarChart(["A", "B", "C"], [Series("s", [10, 20, 30])])`);
    const line = c.querySelector("path.oui-chart__line")!.getAttribute("d")!;
    expect(vertices(line)).toHaveLength(3);
    expect(line.endsWith("Z")).toBe(true);
  });
});

describe("tick labels", () => {
  for (const max of [0.05, 0.09, 0.005]) {
    it(`are distinct and exact for data in [0, ${max}]`, () => {
      const c = show(
        `root = LineChart(["a", "b", "c"], [Series("rate", [0, ${max / 2}, ${max}])])`,
      );
      const labels = yTicks(c);
      expect(labels.length).toBeGreaterThan(2);
      expect(new Set(labels).size).toBe(labels.length);
      // Evenly spaced: every label is shown with enough decimals for its tick.
      const values = labels.map(Number);
      const step = values[1]! - values[0]!;
      values.forEach((v, i) => expect(v).toBeCloseTo(values[0]! + i * step, 10));
    });
  }

  it("keeps small values in tooltips", () => {
    expect(formatValue(0.0042)).toBe("0.0042");
    expect(formatValue(0.025)).toBe("0.025");
    expect(formatValue(12.345)).toBe("12.35");
    expect(formatValue(25000)).toBe("25K");
  });
});
