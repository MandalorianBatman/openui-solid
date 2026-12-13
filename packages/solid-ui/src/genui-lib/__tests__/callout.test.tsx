import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer } from "./fixtures/render.js";

const callout = (variant: string, description = "Disk almost full") =>
  `root = Stack([Callout("${variant}", "Heads up", "${description}")])`;

const roleOf = (container: HTMLElement) =>
  container.querySelector(".oui-callout")?.getAttribute("role");

describe("Callout live region", () => {
  it.each(["warning", "error"])("a finished %s callout is an alert", (variant) => {
    const { container } = renderAnswer(callout(variant));
    flush();
    expect(roleOf(container)).toBe("alert");
  });

  it.each(["warning", "error"])(
    "a %s callout is no live region while streaming and is announced once it ends",
    (variant) => {
      const { container, setResponse, setStreaming } = renderAnswer(callout(variant, "Disk"), {
        isStreaming: true,
      });
      flush();
      const streaming = container.querySelector(".oui-callout")!;
      expect(streaming.hasAttribute("role")).toBe(false);
      expect(streaming.getAttribute("aria-live")).toBe("off");

      setResponse(callout(variant, "Disk almost full"));
      flush();
      expect(roleOf(container)).toBeNull();

      setStreaming(false);
      flush();
      // A role that changes on an existing node is not announced; a node inserted as an alert is.
      const done = container.querySelector(".oui-callout")!;
      expect(done).not.toBe(streaming);
      expect(done.getAttribute("role")).toBe("alert");
      expect(done.textContent).toContain("Disk almost full");
    },
  );

  it("a streaming info callout becomes a status when it ends", () => {
    const { container, setStreaming } = renderAnswer(callout("info", "Disk"), {
      isStreaming: true,
    });
    flush();
    expect(roleOf(container)).toBeNull();
    setStreaming(false);
    flush();
    expect(roleOf(container)).toBe("status");
  });

  it.each(["info", "success", "neutral"])("a %s callout is a status", (variant) => {
    const { container } = renderAnswer(callout(variant));
    flush();
    expect(roleOf(container)).toBe("status");
  });
});
