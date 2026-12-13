import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadIcons } from "../../components/_shared/icons/IconWrapper.js";
import { renderAnswer, renderAnswerNow, settle } from "./fixtures/render.js";

afterEach(() => {
  vi.restoreAllMocks();
});

const icon = (name: string, category?: string) =>
  `root = Stack([Icon(${[name, category]
    .filter(Boolean)
    .map((v) => JSON.stringify(v))
    .join(", ")})])`;

/** The `d` attributes of the icons' shapes. */
const shapes = (c: HTMLElement) =>
  [...c.querySelectorAll("svg > *")].map((s) => s.getAttribute("d"));

describe("IconWrapper", () => {
  it("holds a box of the default size until the icon set arrives, then draws into it", async () => {
    const { container } = renderAnswerNow(icon("check"));
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("width")).toBe("14");
    expect(svg.getAttribute("height")).toBe("14");

    await settle();
    expect(container.querySelector("svg")).toBe(svg);
    expect(svg.children).toHaveLength(1);
    expect(svg.firstElementChild!.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(svg.firstElementChild!.tagName).toBe("path");
  });

  it("loads the icon set once for every icon", () => {
    expect(loadIcons()).toBe(loadIcons());
  });

  it("draws nothing for an unknown name", async () => {
    const { container } = renderAnswer(icon("not-an-icon"));
    await settle();
    expect(container.querySelector("svg")).toBeNull();
  });

  it("accepts kebab, Pascal and snake case names", async () => {
    const { container } = renderAnswer(
      'root = Stack([Icon("circle-check"), Icon("CircleCheck"), Icon("circle_check")])',
    );
    await settle();
    const drawn = [...container.querySelectorAll("svg")].map((s) => s.innerHTML);
    expect(drawn).toHaveLength(3);
    expect(new Set(drawn).size).toBe(1);
  });

  it("falls back to the icon of a known category", async () => {
    const { container } = renderAnswer(icon("not-an-icon", "development"));
    await settle();
    expect(container.querySelectorAll("svg > *").length).toBeGreaterThan(0);
  });

  it("keeps the icon drawn while a longer name is still streaming in", async () => {
    const { container, setResponse } = renderAnswer(icon("circle-dollar"), { isStreaming: true });
    await settle();
    expect(container.querySelector("svg")).toBeNull();

    setResponse(icon("check"));
    await settle();
    const check = shapes(container);
    expect(check).toHaveLength(1);

    // "circle-dol" is not an icon (yet): the check stays rather than flashing something else.
    setResponse(icon("circle-dol"));
    await settle();
    expect(shapes(container)).toEqual(check);

    setResponse(icon("circle-dollar-sign"));
    await settle();
    expect(shapes(container)).not.toEqual(check);
    expect(shapes(container).length).toBeGreaterThan(0);
  });

  it("draws nothing for a name that stays unknown once the stream has ended", async () => {
    const { container, setResponse, setStreaming } = renderAnswer(icon("user"), {
      isStreaming: true,
    });
    await settle();
    expect(container.querySelector("svg")).not.toBeNull();

    setResponse(icon("user-foo"));
    await settle();
    expect(container.querySelector("svg")).not.toBeNull();

    setStreaming(false);
    await settle();
    expect(container.querySelector("svg")).toBeNull();
  });

  it("builds the SVG from elements, not from markup", async () => {
    const markup = vi.spyOn(Element.prototype, "innerHTML", "set");
    const { container } = renderAnswer(icon("check"));
    await settle();
    flush();
    expect(container.querySelector("svg > path")).not.toBeNull();
    expect(markup).not.toHaveBeenCalled();
  });
});

describe("a failed icon set import", () => {
  it("is reported once and never throws", async () => {
    vi.resetModules();
    vi.doMock("lucide", () => {
      throw new Error("offline");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fresh = await import("../../components/_shared/icons/IconWrapper.js");

    await expect(fresh.loadIcons()).resolves.toBeUndefined();
    await fresh.loadIcons();
    expect(warn).toHaveBeenCalledTimes(1);
    vi.doUnmock("lucide");
  });
});
