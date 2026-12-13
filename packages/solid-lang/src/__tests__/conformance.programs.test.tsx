// Level 1 of OpenUI's 1.0 conformance fixtures: every case folder (program, streaming, editing and
// validation cases) through the Solid <Renderer>, twice, and compared with its expected.json:
//   one-shot: the whole text at once (a streaming case: its chunks joined);
//   streamed: the chunks of the case, else 3 characters at a time, then the end of the stream.
// A validation case has no text to stream, so it runs once. The test names are read by
// scripts/conformance-report.mjs.
import { describe, expect, it } from "vitest";
import { programCases } from "./conformance/cases.js";
import { runOneShot, runStreamed } from "./conformance/programs.js";

const cases = programCases();

describe("OpenUI 1.0 conformance: program cases", () => {
  it("finds the program cases", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  for (const c of cases) {
    it(`${c.id} (one-shot)`, async () => {
      const diffs = await runOneShot(c);
      if (diffs.length) expect.fail(`${c.id}\n  ${diffs.join("\n  ")}`);
    });

    if (c.kind === "validation") continue;
    it(`${c.id} (streamed)`, async () => {
      const diffs = await runStreamed(c);
      if (diffs.length) expect.fail(`${c.id}\n  ${diffs.join("\n  ")}`);
    });
  }
});
