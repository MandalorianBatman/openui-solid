// OpenUI Lang 1.0, language.md section 8 (errors) and prompt.md section 7 (message markers),
// through the Solid <Renderer>.
import { describe, expect, it } from "vitest";
import { codes, mountRenderer, settle, show, text } from "./helpers.js";

describe("8.2 Errors", () => {
  it("is fatal when the text has no statement: parse-failed, nothing is drawn", async () => {
    const m = await show("just some prose, no program");
    expect(m.container.querySelectorAll("[data-oui]")).toHaveLength(0);
    expect(codes(m)).toContain("parse-failed");
  });

  it("draws nothing for an unknown component in a computed expression, reports it and keeps the rest", async () => {
    const m = await show('root = Stack([true ? Nope("x") : Text("y"), Text("ok")])');
    expect(text(m)).toBe("ok");
    expect(codes(m)).toContain("unknown-component");
  });
});

describe("8.3 Error objects", () => {
  it("carries the signature as a hint, and reports [] once the answer is fixed, without repeats", async () => {
    const m = await show('root = Stack([Metric("x")])');
    expect(String(m.errors().find((e) => e.code === "missing-required")?.hint)).toContain(
      "Metric(",
    );
    m.setResponse('root = Stack([Metric("x", 1)])');
    await settle();
    expect(m.errorEmits.at(-1)).toEqual([]);
    const repeated = m.errorEmits.some(
      (list, i) => i > 0 && JSON.stringify(list) === JSON.stringify(m.errorEmits[i - 1]),
    );
    expect(repeated).toBe(false);
  });

  it("reports [] when a new answer starts after errors", async () => {
    const m = await show('root = Stack([Metric("x")])');
    m.setStreaming(true);
    m.setResponse("root = Stack([");
    await settle();
    expect(m.errorEmits.at(-1)).toEqual([]);
  });
});

describe("prompt.md 7 Message markers", () => {
  it("draws the last content block and hides the context block", async () => {
    const message = [
      "]]>openui:content",
      'root = Stack([Text("old")])',
      "]]>openui:content?library=x%401.0.0",
      'root = Stack([Text("new")])',
      "]]>openui:context",
      '{"formState":{}}',
      "]]>openui:end",
    ].join("\n");
    expect(text(await show(message))).toBe("new");
  });

  it("holds back a marker line that is still arriving", async () => {
    const m = mountRenderer({ streaming: true });
    m.setResponse('root = Stack([Text("a")])\n]]>openui:con');
    await settle();
    expect(m.thrown).toEqual([]);
    expect(text(m)).toBe("a");
  });
});
