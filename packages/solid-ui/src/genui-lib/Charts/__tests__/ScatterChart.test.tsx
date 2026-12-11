import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer } from "../../__tests__/fixtures/render";

/** The ScatterChart for the given Point/ScatterSeries program lines, as drawn by the Renderer. */
function show(...lines: string[]) {
  const { container } = renderAnswer(lines.join("\n"));
  flush();
  return container;
}

const circles = (c: HTMLElement) => c.querySelectorAll("circle").length;

describe("ScatterChart", () => {
  it("draws the axis labels from xLabel and yLabel", () => {
    const c = show(
      'root = ScatterChart([ScatterSeries("Players", [Point(180, 75)])], "Height (cm)", "Weight (kg)")',
    );
    expect(c.textContent).toContain("Height (cm)");
    expect(c.textContent).toContain("Weight (kg)");
  });

  it("leaves the axis labels out when they are omitted", () => {
    const c = show('root = ScatterChart([ScatterSeries("Players", [Point(180, 75)])])');
    expect(c.querySelector("svg")).not.toBeNull();
    expect(c.textContent).not.toContain("Height (cm)");
  });

  it("skips a point until both coordinates have streamed in", () => {
    const c = show(
      'root = ScatterChart([ScatterSeries("Deals", [Point(1, 20), Point(2, null), Point(3, 30)])])',
    );
    expect(c.innerHTML).not.toContain("NaN");
    expect(circles(c)).toBe(2);
  });

  it("keeps only points with both coordinates, without NaN", () => {
    const c = show(
      'root = ScatterChart([ScatterSeries("A", [Point(null, 1), Point(1, null), Point(2, 0)])])',
    );
    expect(c.innerHTML).not.toContain("NaN");
    expect(circles(c)).toBe(1);
  });
});
