// Level 2 of OpenUI's 1.0 conformance fixtures: the interactions.json of the action and form cases,
// replayed with real `click` and `input` events on the rendered controls. The host events, the
// state store and the tool calls must match expected. The test names are read by
// scripts/conformance-report.mjs.
import { describe, expect, it } from "vitest";
import { interactionCases } from "./conformance/cases.js";
import { runInteractions } from "./conformance/interactions.js";

const cases = interactionCases();

describe("OpenUI 1.0 conformance: interaction checks", () => {
  it("finds the interaction checks", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  for (const c of cases) {
    it(`${c.id} (interactions)`, async () => {
      const diffs = await runInteractions(c);
      if (diffs.length) expect.fail(`${c.id}\n  ${diffs.join("\n  ")}`);
    });
  }
});
