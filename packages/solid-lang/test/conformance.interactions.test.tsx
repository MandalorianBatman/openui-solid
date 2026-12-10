// The interactions.json cases of OpenUI's 1.0 conformance fixtures ("Action and form cases"),
// run through this package's Solid <Renderer>: the same runner as react-lang's
// conformance.interactions.test.tsx, with Solid's render and flush in place of React's act.
import type { ActionEvent } from "@openuidev/lang-core";
import { render } from "@solidjs/web";
import { isDeepStrictEqual } from "node:util";
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { Renderer } from "../src/Renderer.js";
import { dirs, exists, handlers, library, read } from "./conformance.shared.js";

type Dict = Record<string, unknown>;

const json = (v: unknown) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const same = (a: unknown, b: unknown) => isDeepStrictEqual(json(a), json(b));
const str = JSON.stringify;

/** Let queued Solid updates, effects, tool promises and query refetches run. */
async function settle() {
  for (let i = 0; i < 8; i++) {
    flush();
    await new Promise((r) => setTimeout(r, 0));
  }
  flush();
}

async function runInteractions(
  program: string,
  { interactions: steps, expected }: { interactions: Dict[]; expected: Dict },
) {
  handlers.reset();
  const events: Dict[] = [];
  const toolCalls: Dict[] = [];
  const tools: Record<string, (args: Dict) => Promise<unknown>> = {};
  const setTool = (name: string, result: unknown) => {
    tools[name] = async (args) => {
      toolCalls.push({ tool: name, args: json(args) });
      return json(result);
    };
  };
  // Tool steps before the first user step apply before the program mounts.
  let i = 0;
  for (; i < steps.length && "tool" in steps[i]!; i++)
    setTool(steps[i]!.tool as string, steps[i]!.result);

  const container = document.createElement("div");
  const diffs: string[] = [];
  const dispose = render(
    () => (
      <Renderer
        response={program}
        library={library}
        isStreaming={false}
        onAction={(e: ActionEvent) => events.push(e as unknown as Dict)}
        toolProvider={tools}
      />
    ),
    container,
  );
  try {
    await settle();
    for (; i < steps.length; i++) {
      const s = steps[i]!;
      if ("tool" in s) {
        setTool(s.tool as string, s.result);
        continue;
      }
      const [id, text] = "type" in s ? (s.type as [string, string]) : [s.click as string, ""];
      const handler = "type" in s ? handlers.inputs.get(id) : handlers.clicks.get(id);
      if (!handler) {
        diffs.push(`step ${i}: nothing rendered for ${id}`);
        break;
      }
      await handler(text);
      await settle();
    }

    // Each expected event is compared on the keys it lists; null means absent or null.
    const want = (expected.events as Dict[]) ?? [];
    const eventsOk =
      want.length === events.length &&
      want.every((w, k) => Object.entries(w).every(([key, v]) => same(v, events[k]![key])));
    if (!eventsOk) diffs.push(`events: expected ${str(want)}, got ${str(json(events))}`);
    for (const [key, v] of Object.entries((expected.state as Dict) ?? {})) {
      const got = handlers.store?.get(key);
      if (!same(v, got)) diffs.push(`state ${key}: expected ${str(v)}, got ${str(got)}`);
    }
    // Consecutive identical calls count once.
    const calls = toolCalls.filter((c, k) => k === 0 || !same(c, toolCalls[k - 1]));
    if (expected.toolCalls && !same(expected.toolCalls, calls))
      diffs.push(`toolCalls: expected ${str(expected.toolCalls)}, got ${str(calls)}`);
  } finally {
    dispose();
  }
  return diffs;
}

describe("OpenUI 1.0 conformance fixtures: interactions, through the Solid <Renderer>", () => {
  for (const area of dirs()) {
    for (const name of dirs(area)) {
      if (!exists(area, name, "interactions.json")) continue;
      it(`${area}/${name}`, async () => {
        const diffs = await runInteractions(
          read(area, name, "input.oui"),
          JSON.parse(read(area, name, "interactions.json")),
        );
        if (diffs.length) expect.fail(`${area}/${name}\n  ${diffs.join("\n  ")}`);
      });
    }
  }
});
