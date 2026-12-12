// The standard library, end to end: every component OpenUI's React library defines exists here
// with the same prompt, and real answers stream into it without a render error.
import fs from "node:fs";
import path from "node:path";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { openuiExamples, openuiLibrary, openuiPromptOptions } from "../../index.js";
import { renderAnswer, runtimeErrors, settle } from "./fixtures/render.js";

const answers = openuiExamples.map((e) => e.replace(/^Example \d+ — [^\n]*\n\n/, "").trim());

function stream(answer: string, chunk = 5) {
  const s = renderAnswer("", { isStreaming: true });
  for (let i = chunk; i < answer.length + chunk; i += chunk) {
    s.setResponse(answer.slice(0, i));
    flush();
    // Checked per prefix: an error that clears once the prop completes would vanish by the end.
    expect(runtimeErrors(s.errors), answer.slice(0, i)).toEqual([]);
  }
  s.setStreaming(false);
  flush();
  return s;
}

describe("openuiLibrary", () => {
  it("defines every component of OpenUI's standard library", () => {
    expect(Object.keys(openuiLibrary.components).length).toBe(82);
    for (const [name, c] of Object.entries(openuiLibrary.components)) {
      expect(typeof c.component, name).toBe("function");
    }
  });

  it("writes exactly the system prompt of OpenUI's React library", () => {
    // Generated with @openuidev/react-ui 0.20.3: openuiLibrary.prompt(openuiPromptOptions).
    const official = fs.readFileSync(
      path.join(__dirname, "fixtures/react-ui-0.20.3.prompt.txt"),
      "utf8",
    );
    expect(openuiLibrary.prompt(openuiPromptOptions)).toBe(official);
  });

  answers.forEach((answer, n) => {
    it(`streams official example ${n + 1} without render errors`, async () => {
      const s = stream(answer);
      await settle(1);
      expect(runtimeErrors(s.errors)).toEqual([]);
      expect(s.container.textContent?.length ?? 0).toBeGreaterThan(10);
    });
  });
});
