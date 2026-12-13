// Level 1 runners: a program case through the Solid <Renderer>, compared with its expected.json.
// Each runner returns the differences, one line each; an empty list means the case passes.
import {
  jsonToOpenUI,
  mergeStatements,
  parseStructuredRules,
  type ElementNode,
} from "@openuidev/lang-core";
import { createRoot } from "solid-js";
import { createFormValidation } from "../../validation.js";
import { library } from "../fixtures/conformance.js";
import type { EditCase, ProgramCase, StreamCase, ValidationCase } from "./cases.js";
import { compare } from "./compare.js";
import { canonical, mountRenderer, settle, type Mounted } from "./mount.js";
import { same } from "./summary.js";

/** Starts a new answer and delivers it one growing prefix at a time, then ends the stream. */
async function stream(mounted: Mounted, chunks: string[]) {
  mounted.setStreaming(true);
  let text = "";
  for (const chunk of chunks) {
    text += chunk;
    mounted.setResponse(text);
  }
  mounted.setStreaming(false);
  await settle();
}

const thrown = (mounted: Mounted) =>
  mounted.thrown.length ? [`threw: ${mounted.thrown.map(String).join("; ")}`] : [];

/** Mounts `text` as a finished answer. */
async function renderWhole(text: string) {
  const mounted = mountRenderer({ response: text });
  await settle();
  return mounted;
}

/**
 * The statement names of the program the host merged: each line that starts with `name =` at
 * column 0, as lang-core's own conformance runner reads them. A parse result carries only their
 * count, which the Renderer's must match.
 */
const statementNames = (program: string) =>
  program.split("\n").flatMap((line) => /^(\$?\w+)\s*=(?!=)/.exec(line)?.[1] ?? []);

/** Serializes what the root component received and renders that text again. */
async function roundtrip(mounted: Mounted, expected: StreamCase["expected"]) {
  const root = mounted.sink.root?.();
  if (!root) return ["roundtrip: no root was rendered"];
  const node = {
    type: "element",
    typeName: root.type,
    props: root.props,
    partial: false,
    statementId: root.statementId,
  } as ElementNode;
  const text = jsonToOpenUI(node, library);
  const again = canonical(await renderWhole(text));
  return same(again.root, expected["root"])
    ? []
    : [`roundtrip: ${JSON.stringify(text)} renders ${JSON.stringify(again.root)}`];
}

// ─── Program cases ───

async function oneShotProgram({ id, expected, chunks }: StreamCase) {
  const mounted = await renderWhole(chunks.join(""));
  const diffs = [...compare(expected, canonical(mounted)), ...thrown(mounted)];
  // A *-roundtrip-* case also serializes the tree it drew and expects the same tree back.
  return id.includes("-roundtrip-") ? [...diffs, ...(await roundtrip(mounted, expected))] : diffs;
}

async function streamedProgram({ expected, chunks }: StreamCase) {
  const mounted = mountRenderer({ streaming: true });
  await stream(mounted, chunks);
  const diffs = [...compare(expected, canonical(mounted)), ...thrown(mounted)];
  // Streaming equals parsing: the DOM matches that of the same text delivered at once.
  const whole = await renderWhole(chunks.join(""));
  if (mounted.container.innerHTML !== whole.container.innerHTML)
    diffs.push("dom: the streamed answer drew something other than the one-shot answer");
  return diffs;
}

// ─── Editing cases ───

/** One mounted Renderer shows the program, then the program the host merged the patch into. */
async function editedProgram(
  { expected, input, patch }: EditCase,
  deliver: (m: Mounted, merged: string) => Promise<void>,
) {
  const mounted = await renderWhole(input);
  const merged = mergeStatements(input, patch);
  await deliver(mounted, merged);
  const statements = statementNames(merged);
  const parsed = mounted.parse()?.meta.statementCount;
  return [
    ...compare(expected, { ...canonical(mounted), statements }),
    ...(parsed === statements.length
      ? []
      : [`statements: the Renderer parsed ${parsed}, the merged program has ${statements.length}`]),
    ...thrown(mounted),
  ];
}

const oneShotEdit = (c: EditCase) =>
  editedProgram(c, async (mounted, merged) => {
    mounted.setResponse(merged);
    await settle();
  });

const streamedEdit = (c: EditCase) =>
  editedProgram(c, (mounted, merged) => stream(mounted, merged.match(/[\s\S]{1,3}/g) ?? []));

// ─── Validation cases ───

/** Through the Solid binding's form validation, one field per check. */
function validation({ checks }: ValidationCase) {
  return createRoot((dispose) => {
    const form = createFormValidation();
    const diffs = checks.flatMap(({ rules, value, valid }, i) => {
      const ok = form.validateField(`field${i}`, value, parseStructuredRules(rules));
      return ok === valid
        ? []
        : [
            `rules ${JSON.stringify(rules)} on ${JSON.stringify(value)}: valid=${ok}, expected ${valid}`,
          ];
    });
    dispose();
    return diffs;
  });
}

// ─── Entry points ───

export async function runOneShot(c: ProgramCase): Promise<string[]> {
  switch (c.kind) {
    case "stream":
      return oneShotProgram(c);
    case "edit":
      return oneShotEdit(c);
    case "validation":
      return validation(c);
  }
}

/** A validation case has no text to stream. */
export async function runStreamed(c: StreamCase | EditCase): Promise<string[]> {
  return c.kind === "stream" ? streamedProgram(c) : streamedEdit(c);
}
