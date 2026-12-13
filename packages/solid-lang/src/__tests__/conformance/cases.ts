// The case folders of the fixtures (fixtures README, "Testing your implementation").
import { dirs, exists, read, type Dict } from "../fixtures/conformance.js";

export interface ValidationCheck {
  rules: unknown;
  value: unknown;
  valid: boolean;
}

/** A program case: the text arrives as a whole, or in chunks (the case's own, else 3 characters). */
export interface StreamCase {
  kind: "stream";
  id: string;
  expected: Dict;
  chunks: string[];
}

/** An editing case: the host merges the model's patch into the current program. */
export interface EditCase {
  kind: "edit";
  id: string;
  expected: Dict;
  input: string;
  patch: string;
}

/** A validation case has no program: rules and values only. */
export interface ValidationCase {
  kind: "validation";
  id: string;
  checks: ValidationCheck[];
}

export type ProgramCase = StreamCase | EditCase | ValidationCase;

/** A case with `interactions.json`: a user replays clicks and typing on the rendered program. */
export interface InteractionCase {
  id: string;
  program: string;
  steps: Dict[];
  expected: Dict;
}

const CHUNK_SIZE = 3;

function chunksOf(text: string): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += CHUNK_SIZE) chunks.push(text.slice(i, i + CHUNK_SIZE));
  return chunks;
}

const allCases = () => dirs().flatMap((area) => dirs(area).map((name) => ({ area, name })));

function loadProgramCase(area: string, name: string): ProgramCase {
  const id = `${area}/${name}`;
  if (exists(area, name, "validation.json")) {
    const { cases } = JSON.parse(read(area, name, "validation.json")) as {
      cases: ValidationCheck[];
    };
    return { kind: "validation", id, checks: cases };
  }
  const expected = JSON.parse(read(area, name, "expected.json")) as Dict;
  if (exists(area, name, "patch.oui"))
    return {
      kind: "edit",
      id,
      expected,
      input: read(area, name, "input.oui"),
      patch: read(area, name, "patch.oui"),
    };
  const chunks = exists(area, name, "chunks.json")
    ? (JSON.parse(read(area, name, "chunks.json")) as string[])
    : chunksOf(read(area, name, "input.oui"));
  return { kind: "stream", id, expected, chunks };
}

/** Every case folder is a program case (level 1). */
export const programCases = (): ProgramCase[] =>
  allCases().map(({ area, name }) => loadProgramCase(area, name));

/** The cases that also have an interaction check (level 2). */
export const interactionCases = (): InteractionCase[] =>
  allCases()
    .filter(({ area, name }) => exists(area, name, "interactions.json"))
    .map(({ area, name }) => {
      const { interactions, expected } = JSON.parse(read(area, name, "interactions.json")) as {
        interactions: Dict[];
        expected: Dict;
      };
      return {
        id: `${area}/${name}`,
        program: read(area, name, "input.oui"),
        steps: interactions,
        expected,
      };
    });
