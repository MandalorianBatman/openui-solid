// Every program case of OpenUI's 1.0 conformance fixtures, streamed into the Solid <Renderer>
// in small chunks (streaming cases: their own chunks). A renderer must survive any prefix of a
// valid answer: nothing may throw mid-stream, and the final render must match a one-shot render.
import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { Renderer } from "../Renderer.js";
import { dirs, exists, library, read } from "./fixtures/conformance.js";

function chunksOf(area: string, name: string): string[] {
  if (exists(area, name, "chunks.json")) return JSON.parse(read(area, name, "chunks.json"));
  const text = read(area, name, "input.oui");
  const out: string[] = [];
  for (let i = 0; i < text.length; i += 3) out.push(text.slice(i, i + 3));
  return out;
}

function renderStream(chunks: string[]) {
  const [response, setResponse] = createSignal("");
  const [streaming, setStreaming] = createSignal(true);
  const container = document.createElement("div");
  const errors: unknown[] = [];
  const dispose = render(
    () => (
      <Renderer
        response={response()}
        isStreaming={streaming()}
        library={library}
        toolProvider={{}}
        onError={(reported) => errors.push(...reported.filter((e) => e.source === "runtime"))}
      />
    ),
    container,
  );
  try {
    let text = "";
    for (const chunk of chunks) {
      text += chunk;
      setResponse(text);
      flush();
    }
    setStreaming(false);
    flush();
  } catch (e) {
    errors.push(e);
  }
  const html = container.innerHTML;
  dispose();
  return { html, errors };
}

// ─── Registration ───

const cases = dirs()
  // editing cases are patches, not answers
  .filter((area) => area !== "editing")
  .flatMap((area) =>
    dirs(area)
      .filter((name) => exists(area, name, "input.oui") || exists(area, name, "chunks.json"))
      .map((name) => ({ area, name })),
  );

describe("OpenUI conformance fixtures (programs, streamed)", () => {
  it("finds the program cases", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  for (const { area, name } of cases) {
    it(`${area}/${name}`, () => {
      const chunks = chunksOf(area, name);
      const streamed = renderStream(chunks);
      expect(streamed.errors).toEqual([]);
      const whole = renderStream([chunks.join("")]);
      expect(streamed.html).toBe(whole.html);
    });
  }
});
