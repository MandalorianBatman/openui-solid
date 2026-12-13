// Shared steps of the spec tests: mount a program, act as the user, read what was drawn.
import {
  canonical,
  clickButton,
  mountRenderer,
  settle,
  typeInto,
  type MountOptions,
  type Mounted,
} from "../conformance/mount.js";
import type { Dict } from "../fixtures/conformance.js";

export { canonical, mountRenderer, settle, type Mounted };

/** Mounts a finished answer and lets queries and effects settle. */
export async function show(program: string, options: MountOptions = {}) {
  const mounted = mountRenderer({ response: program, ...options });
  await settle();
  return mounted;
}

/** All the text drawn by the program. */
export const text = (mounted: Mounted) => mounted.container.textContent ?? "";

export const codes = (mounted: Mounted) => mounted.errors().map((error) => error.code);

/** The user clicks a Button, by statement name. */
export async function click(mounted: Mounted, id: string) {
  clickButton(mounted, id);
  await settle();
}

/** The user clicks a Button by its label, for buttons a program draws without a statement name. */
export async function clickLabelled(mounted: Mounted, label: string) {
  const button = [...mounted.container.querySelectorAll("button")].find(
    (el) => el.textContent === label,
  );
  if (!button) throw new Error(`no button labelled ${label}`);
  button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await settle();
}

/** The user types into an Input, by statement name. */
export async function type(mounted: Mounted, id: string, value: string) {
  typeInto(mounted, id, value);
  await settle();
}

/** Reads a value out of nested objects and arrays. */
export const at = (value: unknown, ...path: (string | number)[]) =>
  path.reduce<unknown>((v, key) => (v as Dict | undefined)?.[key], value);

/**
 * Evaluates expressions as the data of a Col and returns what the Col component received, what
 * it drew, and the errors and unresolved names of the program. `extra` adds statements.
 */
export async function evaluated(expressions: string[], extra = "") {
  const program = `root = Stack([Table([c])])\nc = Col("p", [${expressions.join(", ")}])\n${extra}`;
  const mounted = await show(program);
  const result = canonical(mounted);
  return {
    data: at(result.root, "props", "children", 0, "props", "columns", 0, "props", "data"),
    drawn: mounted.container.querySelector('[data-oui="Col"]')?.textContent ?? null,
    errors: mounted.errors(),
    unresolved: result.unresolved,
  };
}

/** The data of a program that is only a list of expressions. */
export const dataOf = async (expressions: string[], extra = "") =>
  (await evaluated(expressions, extra)).data;

/** A value of the state store (`$name`), as the program sees it. */
export const stored = (mounted: Mounted, name: string) => mounted.sink.ctx?.store.get(name);
