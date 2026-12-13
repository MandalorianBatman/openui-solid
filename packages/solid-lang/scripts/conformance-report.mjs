// Runs the conformance tests (and the spec feature tests) with vitest's JSON reporter, prints a
// per-area table, and writes the per-case results to spec/conformance-report.json.
//
//   node scripts/conformance-report.mjs [--out <file>]
//
// OPENUI_FIXTURES, when set, points the runners at another fixture folder. The exit code is 1
// when any case fails.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

const outArg = process.argv.indexOf("--out");
const reportFile = path.resolve(
  outArg === -1
    ? path.join(packageDir, "../../spec/conformance-report.json")
    : process.argv[outArg + 1],
);
const tests = ["conformance.programs", "conformance.interactions"].map(
  (name) => `src/__tests__/${name}.test.tsx`,
);
tests.push("src/__tests__/spec");

// ─── Run ───

const vitest = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");
const rawDir = fs.mkdtempSync(path.join(os.tmpdir(), "openui-conformance-"));
const rawFile = path.join(rawDir, "vitest.json");
const run = spawnSync(
  process.execPath,
  [vitest, "run", ...tests, "--reporter=json", `--outputFile=${rawFile}`],
  { cwd: packageDir, stdio: ["ignore", "ignore", "inherit"] },
);
if (!fs.existsSync(rawFile)) {
  console.error("vitest produced no report; exit status", run.status);
  process.exit(1);
}
const results = JSON.parse(fs.readFileSync(rawFile, "utf8")).testResults.flatMap((file) =>
  file.assertionResults.map((result) => ({ ...result, file: file.name.replaceAll("\\", "/") })),
);
fs.rmSync(rawDir, { recursive: true, force: true });

// ─── Aggregate ───

// Test names are `<area>/<case> (<mode>)`; see the conformance.*.test.tsx files.
const CASE_TEST = /^(?<id>[^/]+\/.+) \((?<mode>one-shot|streamed|interactions)\)$/;

/** @type {Map<string, { id: string, area: string, modes: Record<string, string> }>} */
const cases = new Map();
for (const { title, status } of results) {
  const match = CASE_TEST.exec(title);
  if (!match?.groups) continue;
  const { id, mode } = match.groups;
  const entry = cases.get(id) ?? { id, area: id.split("/")[0], modes: {} };
  entry.modes[mode] = status;
  cases.set(id, entry);
}

const passed = (entry, modes) => modes.every((mode) => entry.modes[mode] === "passed");
const programModes = (entry) => Object.keys(entry.modes).filter((mode) => mode !== "interactions");
const isProgram = (entry) => programModes(entry).length > 0;
const isInteraction = (entry) => "interactions" in entry.modes;

const areas = [...new Set([...cases.values()].map((entry) => entry.area))].sort();
const tally = (entries, selects, ok) => ({
  passed: entries.filter((e) => selects(e) && ok(e)).length,
  total: entries.filter(selects).length,
});
const count = (entries) => ({
  programCases: tally(entries, isProgram, (e) => passed(e, programModes(e))),
  interactionChecks: tally(entries, isInteraction, (e) => passed(e, ["interactions"])),
});

// Sorted, so the checked-in report only changes when a result does (vitest runs files in parallel).
const byKey = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);
const all = [...cases].sort(byKey).map(([, entry]) => ({
  ...entry,
  modes: Object.fromEntries(Object.entries(entry.modes).sort(byKey)),
}));
const byArea = Object.fromEntries(
  areas.map((area) => [area, count(all.filter((e) => e.area === area))]),
);
const totals = count(all);

const probes = results.filter((r) => r.file.includes("/__tests__/spec/"));
const specTests = {
  total: probes.length,
  passed: probes.filter((r) => r.status === "passed").length,
  knownDeviations: probes.filter((r) => r.title.startsWith("known deviation (lang-core")).length,
};

// ─── Report ───

const langCoreDir = path.dirname(require.resolve("@openuidev/lang-core"));
let dir = langCoreDir;
while (!fs.existsSync(path.join(dir, "package.json"))) dir = path.dirname(dir);
const langCoreVersion = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).version;

// No dates or durations: the report is checked in and CI fails when a fresh run differs.
const report = {
  langCore: langCoreVersion,
  fixtures: process.env.OPENUI_FIXTURES ?? "spec/fixtures/1.0",
  totals,
  specTests,
  areas: byArea,
  cases: all.map(({ id, area, modes }) => ({ id, area, modes })),
};
fs.mkdirSync(path.dirname(reportFile), { recursive: true });
fs.writeFileSync(reportFile, `${JSON.stringify(report, null, 2)}\n`);

const ratio = ({ passed, total }) => (total === 0 ? "-" : `${passed}/${total}`);
const rows = [
  ["area", "program cases", "interaction checks"],
  ...areas.map((area) => [
    area,
    ratio(byArea[area].programCases),
    ratio(byArea[area].interactionChecks),
  ]),
  ["total", ratio(totals.programCases), ratio(totals.interactionChecks)],
];
const widths = rows[0].map((_, col) => Math.max(...rows.map((row) => row[col].length)));
const line = (row) =>
  row
    .map((cell, col) => cell.padEnd(widths[col]))
    .join(" | ")
    .trimEnd();
const rule = widths.map((w) => "-".repeat(w)).join("-|-");
console.log(
  [line(rows[0]), rule, ...rows.slice(1, -1).map(line), rule, line(rows.at(-1))].join("\n"),
);
console.log(
  `\nspec feature tests: ${specTests.passed}/${specTests.total} pass (${specTests.knownDeviations} are known lang-core ${langCoreVersion} deviations)`,
);
console.log(`report: ${path.relative(process.cwd(), reportFile)}`);

const failed =
  totals.programCases.passed < totals.programCases.total ||
  totals.interactionChecks.passed < totals.interactionChecks.total ||
  specTests.passed < specTests.total ||
  run.status !== 0;
process.exit(failed ? 1 : 0);
