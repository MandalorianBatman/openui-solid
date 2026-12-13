// Level 2 runner: replays an interactions.json on the rendered program with real DOM events and
// compares the host events, the state store and the tool calls (fixtures README, "Action and form
// cases"). Returns the differences, one line each.
import type { Dict } from "../fixtures/conformance.js";
import type { InteractionCase } from "./cases.js";
import { clickButton, mountRenderer, settle, typeInto } from "./mount.js";
import { json, same } from "./summary.js";

type Tools = Record<string, (args: Dict) => Promise<unknown>>;

export async function runInteractions({ program, steps, expected }: InteractionCase) {
  const toolCalls: Dict[] = [];
  const tools: Tools = {};
  const setTool = (name: string, result: unknown) => {
    tools[name] = async (args) => {
      toolCalls.push({ tool: name, args: json(args) });
      return json(result);
    };
  };
  // Tool steps before the first user step apply before the program mounts.
  const firstUser = steps.findIndex((step) => !("tool" in step));
  const firstUserStep = firstUser === -1 ? steps.length : firstUser;
  for (const step of steps.slice(0, firstUserStep)) setTool(step["tool"] as string, step["result"]);

  const mounted = mountRenderer({ response: program, tools });
  const diffs: string[] = [];
  await settle(8);
  for (const [i, step] of steps.slice(firstUserStep).entries()) {
    if ("tool" in step) {
      setTool(step["tool"] as string, step["result"]);
      continue;
    }
    try {
      if ("type" in step) typeInto(mounted, ...(step["type"] as [string, string]));
      else clickButton(mounted, step["click"] as string);
    } catch (error) {
      diffs.push(`step ${firstUserStep + i}: ${String(error)}`);
      break;
    }
    await settle(8);
  }

  // Each expected event is compared on the keys it lists; null means absent or null.
  const want = (expected["events"] as Dict[] | undefined) ?? [];
  const got = mounted.events.map((event) => ({ ...event }) as Dict);
  const eventsOk =
    want.length === got.length &&
    want.every((w, k) => Object.entries(w).every(([key, v]) => same(v, got[k]![key])));
  if (!eventsOk)
    diffs.push(`events: expected ${JSON.stringify(want)}, got ${JSON.stringify(json(got))}`);

  for (const [key, v] of Object.entries((expected["state"] as Dict | undefined) ?? {})) {
    const actual = mounted.sink.ctx?.store.get(key);
    if (!same(v, actual))
      diffs.push(`state ${key}: expected ${JSON.stringify(v)}, got ${JSON.stringify(actual)}`);
  }

  // Consecutive identical calls count once.
  const calls = toolCalls.filter((call, k) => k === 0 || !same(call, toolCalls[k - 1]));
  if (expected["toolCalls"] && !same(expected["toolCalls"], calls))
    diffs.push(
      `toolCalls: expected ${JSON.stringify(expected["toolCalls"])}, got ${JSON.stringify(calls)}`,
    );
  if (mounted.thrown.length) diffs.push(`threw: ${mounted.thrown.map(String).join("; ")}`);
  return diffs;
}
