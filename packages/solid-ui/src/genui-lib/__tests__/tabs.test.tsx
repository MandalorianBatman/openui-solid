// Tabs selection, ported from upstream's Tabs.test.tsx (https://github.com/thesysdev/openui/issues/819).
// One deliberate difference: when the stream ends upstream stays on the tab it followed, while
// here the first tab is selected, so a streamed answer matches the same answer rendered at once.
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer, settle } from "./fixtures/render.js";

const TABS = [
  ["overview", "Overview", "First tab"],
  ["details", "Details", "Second tab"],
  ["history", "History", "Third tab"],
] as const;

/** The program for the first `count` tabs; `extra` adds a component to the second tab. */
function program(count: number, extra = false) {
  const shown = TABS.slice(0, count);
  const ids = shown.map((_, i) => `t${i}`).join(", ");
  const items = shown.map(([value, trigger, text], i) => {
    const more = extra && i === 1 ? `, TextContent("Alpha")` : "";
    return `t${i} = TabItem("${value}", "${trigger}", [TextContent("${text}")${more}])`;
  });
  return [`root = Stack([Tabs([${ids}])])`, ...items].join("\n");
}

function mount(response: string, isStreaming: boolean) {
  const answer = renderAnswer(response, { isStreaming });
  flush();
  const selected = () =>
    answer.container.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim();
  const tab = (label: string) =>
    [...answer.container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (t) => t.textContent?.trim() === label,
    )!;
  const push = (next: string) => {
    answer.setResponse(next);
    flush();
  };
  const end = () => {
    answer.setStreaming(false);
    flush();
  };
  return { ...answer, selected, tab, push, end };
}

describe("Tabs selection", () => {
  it("selects the first tab when the whole program renders at once", () => {
    expect(mount(program(3), false).selected()).toBe("Overview");
  });

  it("selects the first tab when a stream delivers every tab in one chunk", () => {
    expect(mount(program(3), true).selected()).toBe("Overview");
  });

  it("follows the tab the model is writing into while streaming", () => {
    const s = mount(program(2), true);
    expect(s.selected()).toBe("Overview");
    s.push(program(3));
    expect(s.selected()).toBe("History");
  });

  it("stays put when another tab's content grows after streaming, e.g. a Query resolving", () => {
    const s = mount(program(3), false);
    s.push(program(3, true));
    expect(s.selected()).toBe("Overview");
  });

  it("goes back to the first tab when the stream ends", () => {
    const s = mount(program(1), true);
    s.push(program(2));
    s.push(program(3));
    expect(s.selected()).toBe("History");
    s.end();
    expect(s.selected()).toBe("Overview");
    expect(s.container.querySelector('[role="tabpanel"]')?.textContent).toContain("First tab");
  });

  it("ends on the same tab as the same answer rendered in one shot", () => {
    const streamed = mount(program(1), true);
    streamed.push(program(2));
    streamed.push(program(3));
    streamed.end();
    expect(streamed.selected()).toBe(mount(program(3), false).selected());
  });

  it("never overrides a tab the user picked while streaming", () => {
    const s = mount(program(2), true);
    s.tab("Details").click();
    flush();
    s.push(program(3));
    expect(s.selected()).toBe("Details");
    s.end();
    expect(s.selected()).toBe("Details");
  });

  it("never overrides a tab the user picked after streaming", async () => {
    const s = mount(program(3), true);
    s.end();
    s.tab("History").click();
    await settle();
    s.push(program(3, true));
    expect(s.selected()).toBe("History");
  });

  it("keeps the user's pick even when it is the first tab", () => {
    const s = mount(program(1), true);
    s.tab("Overview").click();
    flush();
    s.push(program(2));
    s.push(program(3));
    expect(s.selected()).toBe("Overview");
  });

  it("keeps a picked tab selected while its value is still streaming in", () => {
    const partial = (value: string) =>
      `root = Stack([Tabs([t0, t1])])\nt0 = TabItem("a", "One", [TextContent("x")])\nt1 = TabItem("${value}", "Two", [TextContent("y")])`;
    const s = mount(partial("ta"), true);
    s.tab("Two").click();
    flush();
    s.push(partial("tab2"));
    expect(s.selected()).toBe("Two");
    const tabs = [...s.container.querySelectorAll('[role="tab"]')];
    expect(tabs.map((t) => t.getAttribute("tabindex"))).toEqual(["-1", "0"]);
    expect(s.container.querySelector('[role="tabpanel"]')?.textContent).toContain("y");
  });

  it("falls back to the followed tab when the picked tab no longer exists", () => {
    const s = mount(program(3), false);
    s.tab("History").click();
    flush();
    s.push(program(2));
    expect(s.selected()).toBe("Overview");
    expect(s.container.querySelectorAll('[role="tab"][tabindex="0"]')).toHaveLength(1);
  });
});
