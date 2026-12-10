// The standard library, end to end: every component OpenUI's React library defines exists here
// with the same prompt, and real answers stream into it without a render error.
import fs from "node:fs";
import path from "node:path";
import { render } from "@solidjs/web";
import { Renderer, type OpenUIError } from "openui-solid";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { openuiExamples, openuiLibrary, openuiPromptOptions } from "../src/index";

const answers = openuiExamples.map((e) => e.replace(/^Example \d+ — [^\n]*\n\n/, "").trim());

function stream(answer: string, chunk = 5) {
  const [response, setResponse] = createSignal("");
  const [streaming, setStreaming] = createSignal(true);
  const errors: OpenUIError[] = [];
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => (
      <Renderer
        response={response()}
        isStreaming={streaming()}
        library={openuiLibrary}
        onError={(e) => errors.splice(0, errors.length, ...e)}
      />
    ),
    container,
  );
  for (let i = chunk; i < answer.length + chunk; i += chunk) {
    setResponse(answer.slice(0, i));
    flush();
  }
  setStreaming(false);
  flush();
  return { container, errors, dispose };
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
      await new Promise((r) => setTimeout(r, 0));
      flush();
      expect(s.errors.filter((e) => e.source === "runtime").map((e) => e.message)).toEqual([]);
      expect(s.container.textContent?.length ?? 0).toBeGreaterThan(10);
      s.dispose();
      s.container.remove();
    });
  });
});
