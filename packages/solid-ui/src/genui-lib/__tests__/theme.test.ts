// base.css declares the dark tokens twice (CSS cannot share a list between a selector and an
// @media rule); the two blocks must not drift apart.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(import.meta.dirname, "../../styles/base.css"), "utf8").replaceAll(
  "\r\n",
  "\n",
);

/** The custom properties declared in the first block that opens with `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const withoutComments = body.replace(/\/\*[\s\S]*?\*\//g, "");
  return Object.fromEntries(
    [...withoutComments.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
}

describe("theme tokens", () => {
  const dark = tokens('[data-theme="dark"]');
  const system = tokens(':root:not([data-theme="light"])');

  it("applies the dark set under prefers-color-scheme: dark unless the root is light", () => {
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\)/,
    );
  });

  it("declares the same properties with the same values in both dark blocks", () => {
    expect(Object.keys(dark).length).toBeGreaterThan(30);
    expect(system).toEqual(dark);
  });

  it("gives the light and dark sets the same custom properties", () => {
    const light = tokens(':root,\n[data-theme="light"]');
    const names = (t: Record<string, string>) =>
      Object.keys(t)
        .filter((k) => !k.startsWith("--openui-font") && !/^--openui-(space|radius)-/.test(k))
        .sort();
    expect(names(dark)).toEqual(names(light));
  });

  it("defines the code colors in both themes", () => {
    for (const set of [dark, system]) {
      for (const k of ["comment", "string", "number", "keyword", "punct"])
        expect(set[`--openui-code-${k}`]).toMatch(/^var\(--openui-/);
    }
  });
});
