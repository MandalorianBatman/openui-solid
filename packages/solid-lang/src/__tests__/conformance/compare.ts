// expected.json against what the Solid <Renderer> produced (fixtures README, "Comparison").
import type { Dict } from "../fixtures/conformance.js";
import { json, same, typesOf } from "./summary.js";

/** Every expected entry must claim a distinct actual entry that agrees on the keys it lists. */
function claims(expected: Dict[], actual: Dict[]): boolean {
  const pool = [...actual];
  return [...expected]
    .sort((a, b) => Object.keys(b).length - Object.keys(a).length)
    .every((want) => {
      const i = pool.findIndex((got) => Object.entries(want).every(([k, v]) => same(v, got[k])));
      if (i === -1) return false;
      pool.splice(i, 1);
      return true;
    });
}

const asSet = (xs: unknown) => (Array.isArray(xs) ? [...new Set(xs)].sort() : xs);

const COMPARE: Record<string, (want: unknown, got: unknown) => boolean> = {
  root: same,
  // A multiset: same size, each expected error matched by one reported error.
  errors: (want, got) =>
    (want as Dict[]).length === (got as Dict[]).length && claims(want as Dict[], got as Dict[]),
  unresolved: (want, got) => same(asSet(want), asSet(got)),
  orphans: (want, got) => same(asSet(want), asSet(got)),
  incomplete: same,
  state: same,
  statements: same,
  // Only the listed keys of each error object are compared.
  errorObjects: (want, got) => claims(want as Dict[], got as Dict[]),
};

// The other keys are required in every case.
const OPTIONAL = ["state", "statements", "errorObjects"];

/** What the case specifies but the renderer did not produce, one line per difference. */
export function compare(expected: Dict, actual: Dict): string[] {
  const diffs = Object.entries(COMPARE)
    .filter(
      ([key, matches]) =>
        (key in expected || !OPTIONAL.includes(key)) && !matches(expected[key], actual[key]),
    )
    .map(
      ([key]) =>
        `${key}: expected ${JSON.stringify(expected[key])}, got ${JSON.stringify(json(actual[key]))}`,
    );
  // The DOM draws exactly the components of the expected tree.
  const want = typesOf(expected["root"]).sort();
  const got = [...(actual["domTypes"] as string[])].sort();
  if (!same(want, got))
    diffs.push(`dom: expected components ${JSON.stringify(want)}, drawn ${JSON.stringify(got)}`);
  return diffs;
}
