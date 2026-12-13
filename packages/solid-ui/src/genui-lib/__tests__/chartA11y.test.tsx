// Charts for assistive technology and without a mouse: names, data tables, keyboard and touch,
// plus the loading skeleton every chart shares.
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer, renderAnswerNow, settle } from "./fixtures/render.js";

const show = (program: string) => renderAnswerNow(program).container;
const root = (c: HTMLElement) => c.querySelector<HTMLElement>("[aria-roledescription=chart]")!;
const tip = (c: HTMLElement) => c.querySelector(".oui-chart__tip");
const cells = (row: Element) => [...row.children].map((x) => x.textContent);

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  flush();
}

function pointer(target: Element, type: string, pointerType = "mouse") {
  const event = Object.assign(new MouseEvent(type, { bubbles: true }), { pointerType });
  target.dispatchEvent(event);
  flush();
}

const BAR = `root = BarChart(["Jan", "Feb", "Mar"], [Series("A", [1, 2, 3]), Series("B", [4, null, 6])], "grouped", "Month", "Sales")`;

describe("chart accessible names", () => {
  it("names the chart type, axes and series", () => {
    const c = show(BAR);
    expect(root(c).getAttribute("aria-label")).toBe(
      "bar chart. x axis: Month. y axis: Sales. series: A, B",
    );
  });

  it("says when a bar chart is stacked and keeps to the type when nothing else is known", () => {
    const c = show('root = BarChart(["a"], [Series("s", [1])], "stacked")');
    expect(root(c).getAttribute("aria-label")).toBe("stacked bar chart. series: s");
  });

  it("names slices, scatter datasets and the other chart types", () => {
    const names = (program: string) => root(show(program)).getAttribute("aria-label");
    expect(names('root = PieChart(["x", "y"], [1, 2], "donut")')).toBe("donut chart. slices: x, y");
    expect(names('root = RadialChart(["x"], [1])')).toBe("radial chart. slices: x");
    expect(names('root = SingleStackedBarChart(["x", "y"], [1, 2])')).toBe(
      "stacked bar. slices: x, y",
    );
    expect(names('root = RadarChart(["a", "b"], [Series("s", [1, 2])])')).toBe(
      "radar chart. series: s",
    );
    expect(names('root = HorizontalBarChart(["a"], [Series("s", [1])])')).toBe(
      "horizontal bar chart. series: s",
    );
    expect(names('root = LineChart(["a"], [Series("s", [1])])')).toBe("line chart. series: s");
    expect(names('root = AreaChart(["a"], [Series("s", [1])])')).toBe("area chart. series: s");
    expect(
      names('root = ScatterChart([ScatterSeries("Players", [Point(1, 2)])], "Height", "Weight")'),
    ).toBe("scatter chart. x axis: Height. y axis: Weight. series: Players");
  });

  it("cuts a long series list", () => {
    const series = Array.from({ length: 9 }, (_, i) => `Series("s${i}", [1])`).join(", ");
    const c = show(`root = BarChart(["a"], [${series}])`);
    expect(root(c).getAttribute("aria-label")).toContain(
      "series: s0, s1, s2, s3, s4, s5 and 3 more",
    );
  });
});

describe("chart data tables", () => {
  it("lists the drawn data, with a blank for a missing value", () => {
    const c = show(BAR);
    const table = c.querySelector("table.oui-visually-hidden")!;
    expect(table.querySelector("caption")!.textContent).toBe(root(c).getAttribute("aria-label"));
    expect(cells(table.querySelector("thead tr")!)).toEqual(["Month", "A", "B"]);
    expect([...table.querySelectorAll("tbody tr")].map(cells)).toEqual([
      ["Jan", "1", "4"],
      ["Feb", "2", ""],
      ["Mar", "3", "6"],
    ]);
  });

  it("is capped, with a line for the rest", () => {
    const labels = Array.from({ length: 30 }, (_, i) => `"c${i}"`).join(", ");
    const values = Array.from({ length: 30 }, (_, i) => i).join(", ");
    const c = show(`root = BarChart([${labels}], [Series("s", [${values}])])`);
    const rows = [...c.querySelectorAll("table tbody tr")];
    expect(rows).toHaveLength(21);
    expect(rows[20]!.textContent).toBe("and 10 more");
    expect(rows[20]!.querySelector("td")!.getAttribute("colspan")).toBe("2");
  });

  it("is there for every chart type", () => {
    const programs = [
      'root = PieChart(["x", "y"], [1, 2])',
      'root = RadialChart(["x", "y"], [1, 2])',
      'root = SingleStackedBarChart(["x", "y"], [1, 2])',
      'root = RadarChart(["a", "b"], [Series("s", [1, 2])])',
      'root = HorizontalBarChart(["a", "b"], [Series("s", [1, 2])])',
      'root = LineChart(["a", "b"], [Series("s", [1, 2])])',
      'root = AreaChart(["a", "b"], [Series("s", [1, 2])])',
    ];
    for (const program of programs) {
      const rows = [...show(program).querySelectorAll("table.oui-visually-hidden tbody tr")];
      expect(rows.map(cells), program).toEqual(
        expect.arrayContaining([expect.arrayContaining([expect.any(String)])]),
      );
      expect(rows, program).toHaveLength(2);
    }
  });

  it("lists scatter points with their series and size", () => {
    const c = show(
      'root = ScatterChart([ScatterSeries("P", [Point(1, 2, 3), Point(4, 5)])], "Height", "Weight")',
    );
    const table = c.querySelector("table")!;
    expect(cells(table.querySelector("thead tr")!)).toEqual(["Series", "Height", "Weight", "size"]);
    expect([...table.querySelectorAll("tbody tr")].map(cells)).toEqual([
      ["P", "1", "2", "3"],
      ["P", "4", "5", ""],
    ]);
  });
});

describe("keyboard", () => {
  it("makes a chart focusable and steps the tooltip through its points", () => {
    const c = show(BAR);
    const chart = root(c);
    expect(chart.getAttribute("tabindex")).toBe("0");
    expect(tip(c)).toBeNull();

    press(chart, "ArrowRight");
    expect(tip(c)!.textContent).toContain("Jan");
    expect(tip(c)!.classList.contains("oui-chart__tip--pinned")).toBe(true);
    expect(chart.getAttribute("aria-describedby")).toBe(tip(c)!.id);
    // The hovered category is highlighted as it is for the mouse.
    expect(c.querySelector(".oui-chart__band")).not.toBeNull();

    press(chart, "ArrowRight");
    expect(tip(c)!.textContent).toContain("Feb");
    press(chart, "ArrowLeft");
    expect(tip(c)!.textContent).toContain("Jan");
    press(chart, "End");
    expect(tip(c)!.textContent).toContain("Mar");
    press(chart, "ArrowRight");
    expect(tip(c)!.textContent).toContain("Mar");
    press(chart, "Home");
    expect(tip(c)!.textContent).toContain("Jan");

    press(chart, "Escape");
    expect(tip(c)).toBeNull();
    expect(chart.hasAttribute("aria-describedby")).toBe(false);
  });

  it("hides the tooltip when focus leaves", () => {
    const c = show(BAR);
    press(root(c), "ArrowRight");
    root(c).dispatchEvent(new FocusEvent("blur"));
    flush();
    expect(tip(c)).toBeNull();
  });

  it("steps through every chart type", () => {
    const programs = [
      'root = PieChart(["x", "y"], [1, 2])',
      'root = RadialChart(["x", "y"], [1, 2])',
      'root = SingleStackedBarChart(["x", "y"], [1, 2])',
      'root = RadarChart(["a", "b"], [Series("s", [1, 2])])',
      'root = HorizontalBarChart(["a", "b"], [Series("s", [1, 2])])',
      'root = LineChart(["a", "b"], [Series("s", [1, 2])])',
      'root = AreaChart(["a", "b"], [Series("s", [1, 2])])',
      'root = ScatterChart([ScatterSeries("P", [Point(1, 2), Point(3, 4)])])',
    ];
    for (const program of programs) {
      const c = show(program);
      press(root(c), "ArrowRight");
      expect(tip(c), program).not.toBeNull();
      press(root(c), "ArrowRight");
      expect(tip(c)!.textContent, program).not.toBe("");
    }
  });

  it("announces the focused point in a live region and names the chart a group", () => {
    const c = show(BAR);
    const chart = root(c);
    expect(chart.getAttribute("role")).toBe("group");
    const live = c.querySelector("[aria-live=polite]")!;
    expect(live.textContent).toBe("");

    press(chart, "ArrowRight");
    expect(live.textContent).toBe("Jan, A 1, B 4");
    press(chart, "ArrowRight");
    expect(live.textContent).toBe("Feb, A 2");

    press(chart, "Escape");
    expect(live.textContent).toBe("");
  });

  it("does not announce a tooltip that follows the mouse", () => {
    const c = show(BAR);
    pointer(c.querySelectorAll(".oui-chart__hit")[0]!, "pointermove");
    expect(c.querySelector("[aria-live=polite]")!.textContent).toBe("");
  });

  it("keeps a pinned tooltip current while the data streams", () => {
    const first = 'root = BarChart(["Jan", "Feb"], [Series("A", [1, 2])])';
    const { container: c, setResponse } = renderAnswerNow(first);
    press(root(c), "ArrowRight");
    expect(tip(c)!.textContent).toContain("1");

    setResponse('root = BarChart(["Jan", "Feb"], [Series("A", [7, 2])])');
    flush();
    expect(tip(c)!.textContent).toContain("7");
    expect(c.querySelector("[aria-live=polite]")!.textContent).toBe("Jan, A 7");
  });

  it("marks the focused point on a scatter chart", () => {
    const c = show('root = ScatterChart([ScatterSeries("P", [Point(1, 2), Point(3, 4)])])');
    const dots = () => [...c.querySelectorAll(".oui-chart__point")];
    expect(c.querySelector(".oui-chart__point--active")).toBeNull();
    press(root(c), "ArrowRight");
    press(root(c), "ArrowRight");
    expect(dots().map((d) => d.classList.contains("oui-chart__point--active"))).toEqual([
      false,
      true,
    ]);
    const radius = dots().map((d) => Number(d.getAttribute("r")));
    expect(radius[1]).toBeGreaterThan(radius[0]!);
  });

  it("marks the focused category on a radar chart", () => {
    const c = show('root = RadarChart(["a", "b", "c"], [Series("s", [1, 2, 3])])');
    expect(c.querySelector(".oui-chart__guide")).toBeNull();
    press(root(c), "ArrowRight");
    expect(c.querySelector(".oui-chart__guide")).not.toBeNull();
    expect(c.querySelectorAll(".oui-chart__dot--active")).toHaveLength(1);
    press(root(c), "Escape");
    expect(c.querySelector(".oui-chart__guide")).toBeNull();
  });

  it("dims the other segments of a stacked bar", () => {
    const c = show('root = SingleStackedBarChart(["x", "y", "z"], [1, 2, 3])');
    const opacity = () =>
      [...c.querySelectorAll<HTMLElement>(".oui-stackbar__seg")].map((s) => s.style.opacity);
    expect(opacity()).toEqual(["1", "1", "1"]);
    press(root(c), "ArrowRight");
    expect(opacity()).toEqual(["1", "0.55", "0.55"]);
  });

  it("leaves a chart without data points out of the tab order", () => {
    const c = show('root = ScatterChart([ScatterSeries("P", [])])');
    expect(root(c).hasAttribute("tabindex")).toBe(false);
  });
});

describe("touch and pointer", () => {
  it("shows the tooltip on a tap and keeps it after the finger lifts", () => {
    const c = show(BAR);
    const hit = c.querySelectorAll(".oui-chart__hit")[1]!;
    pointer(hit, "pointerdown", "touch");
    expect(tip(c)!.textContent).toContain("Feb");
    pointer(hit, "pointerleave", "touch");
    expect(tip(c)).not.toBeNull();
  });

  it("hides the tooltip when a mouse leaves", () => {
    const c = show(BAR);
    const hit = c.querySelectorAll(".oui-chart__hit")[0]!;
    pointer(hit, "pointermove");
    expect(tip(c)!.textContent).toContain("Jan");
    pointer(hit, "pointerleave");
    expect(tip(c)).toBeNull();
  });
});

describe("loading skeleton", () => {
  const charts = [
    "PieChart(rows.labels, rows.values)",
    "RadialChart(rows.labels, rows.values)",
    "SingleStackedBarChart(rows.labels, rows.values)",
    'BarChart(rows.labels, [Series("A", rows.values)])',
    'LineChart(rows.labels, [Series("A", rows.values)])',
    'AreaChart(rows.labels, [Series("A", rows.values)])',
    'RadarChart(rows.labels, [Series("A", rows.values)])',
    'HorizontalBarChart(rows.labels, [Series("A", rows.values)])',
    "ScatterChart(rows.sets)",
  ];
  const program = (chart: string) =>
    [
      "root = Stack([chart])",
      'rows = Query("load", {}, { labels: [], values: [], sets: [] })',
      `chart = ${chart}`,
    ].join("\n");

  for (const chart of charts) {
    it(`is shown by ${chart.split("(")[0]} while its Query has no data`, async () => {
      const { container } = renderAnswer(program(chart), {
        toolProvider: { load: () => new Promise(() => {}) },
      });
      await settle();
      const skeleton = container.querySelector(".oui-chart--skeleton");
      expect(skeleton?.getAttribute("role")).toBe("status");
      expect(skeleton?.textContent).toBe("Loading chart");
      expect(container.querySelector("svg, .oui-stackbar")).toBeNull();
    });
  }

  it("gives way to the chart when the Query answers", async () => {
    let answer: (rows: unknown) => void = () => {};
    const { container } = renderAnswer(program(charts[3]!), {
      toolProvider: { load: () => new Promise((resolve) => (answer = resolve)) },
    });
    await settle();
    expect(container.querySelector(".oui-chart--skeleton")).not.toBeNull();
    answer({ labels: ["a", "b"], values: [1, 2], sets: [] });
    await settle(6);
    expect(container.querySelector(".oui-chart--skeleton")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("draws nothing for empty data when no Query is loading", async () => {
    const { container } = renderAnswer('root = Stack([BarChart([], [Series("A", [])])])');
    await settle();
    expect(container.querySelector(".oui-chart")).toBeNull();
  });
});
