// The canonical form of a rendered tree (fixtures README, "How the tree is summarized"): component
// types and props, resolved values and actions, with parser internals left out.
import type { ASTNode } from "@openuidev/lang-core";
import { isDeepStrictEqual } from "node:util";
import { actionParams, type Dict } from "../fixtures/conformance.js";

/** Evaluates a value expression against the state at stream end. */
export type Evaluate = (ast: ASTNode) => unknown;

/** A JSON round trip: what a fixture file could say about the value. `undefined` reads as null. */
export const json = (v: unknown): unknown =>
  v === undefined ? null : JSON.parse(JSON.stringify(v));
export const same = (a: unknown, b: unknown) => isDeepStrictEqual(json(a), json(b));

const isDict = (v: unknown): v is Dict => typeof v === "object" && v !== null && !Array.isArray(v);

function summarizeAction(step: Dict, evaluate: Evaluate): Dict {
  switch (step["type"]) {
    case "continue_conversation":
      return {
        action: "ToAssistant",
        args: step["context"] == null ? [step["message"]] : [step["message"], step["context"]],
      };
    case "open_url":
      return { action: "OpenUrl", args: [step["url"]] };
    case "set":
      return {
        action: "Set",
        args: [step["target"], evaluate(step["valueAST"] as ASTNode) ?? null],
      };
    case "reset":
      return { action: "Reset", args: step["targets"] };
    case "run":
      return { action: "Run", args: [step["statementId"]] };
    default: {
      // A custom action: its arguments in the key order of the action's params.
      const params = (step["params"] as Dict | undefined) ?? {};
      const keys = actionParams[step["name"] as string] ?? Object.keys(params);
      return { action: step["name"], args: keys.map((key) => summarize(params[key], evaluate)) };
    }
  }
}

export function summarize(value: unknown, evaluate: Evaluate): unknown {
  if (value == null || typeof value !== "object") return value ?? null;
  if (Array.isArray(value)) return value.map((item) => summarize(item, evaluate));
  const node = value as Dict;
  if (node["type"] === "element")
    return summarizeElement(node["typeName"] as string, node["props"] as Dict, evaluate);
  if (Array.isArray(node["steps"]))
    return { actions: (node["steps"] as Dict[]).map((step) => summarizeAction(step, evaluate)) };
  if (node["__reactive"] === "assign") return { $binding: node["target"] };
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, summarize(v, evaluate)]));
}

/** A component is `{ type, props }`; a prop that is null or absent is left out. */
export function summarizeElement(type: string, rawProps: Dict, evaluate: Evaluate) {
  const props = Object.entries(rawProps)
    .map(([key, v]) => [key, summarize(v, evaluate)] as const)
    .filter(([, summary]) => summary !== null);
  return { type, props: Object.fromEntries(props) };
}

/** Component types in a summary, in document order; the types inside actions do not count. */
export function typesOf(summary: unknown, out: string[] = []): string[] {
  if (Array.isArray(summary)) summary.forEach((item) => typesOf(item, out));
  else if (isDict(summary)) {
    if (typeof summary["type"] === "string" && isDict(summary["props"])) {
      out.push(summary["type"]);
      Object.values(summary["props"]).forEach((item) => typesOf(item, out));
    } else if (!("actions" in summary))
      Object.values(summary).forEach((item) => typesOf(item, out));
  }
  return out;
}
