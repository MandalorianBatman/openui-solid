import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer, renderAnswerNow } from "../../__tests__/fixtures/render.js";

/** The ScatterChart for the given Point/ScatterSeries program lines, as drawn by the Renderer. */
function show(...lines: string[]) {
  return renderAnswerNow(lines.join("\n")).container;
}

const circles = (c: HTMLElement) => c.querySelectorAll("circle").length;
const axisLabels = (c: HTMLElement) => c.querySelectorAll(".oui-chart__axis-label");

describe("ScatterChart", () => {
  it("draws the axis labels from xLabel and yLabel", () => {
    const c = show(
      'root = ScatterChart([ScatterSeries("Players", [Point(180, 75)])], "Height (cm)", "Weight (kg)")',
    );
    expect(axisLabels(c)).toHaveLength(2);
    expect(c.textContent).toContain("Height (cm)");
    expect(c.textContent).toContain("Weight (kg)");
  });

  it("leaves the axis labels out when they are omitted", () => {
    const c = show('root = ScatterChart([ScatterSeries("Players", [Point(180, 75)])])');
    expect(c.querySelector("svg")).not.toBeNull();
    expect(axisLabels(c)).toHaveLength(0);
  });

  it("skips a point until both coordinates have streamed in", () => {
    const program = 'root = ScatterChart([ScatterSeries("Deals", [Point(1, 20), Point(2, 30)])])';
    const { container: c, setResponse, setStreaming } = renderAnswer("", { isStreaming: true });
    setResponse(program.slice(0, program.indexOf("Point(2, ") + "Point(2, ".length));
    flush();
    expect(c.innerHTML).not.toContain("NaN");
    expect(circles(c)).toBe(1);
    setResponse(program);
    setStreaming(false);
    flush();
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
