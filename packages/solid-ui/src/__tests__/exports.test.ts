// The public surface of "openui-solid-ui": every runtime export by name, so an added, removed or
// renamed export fails here.
import { expect, it } from "vitest";
import * as api from "../index.js";

const EXPORTS = [
  "Markdown",
  "openuiAdditionalRules",
  "openuiComponentGroups",
  "openuiExamples",
  "openuiLibrary",
  "openuiPromptOptions",
];

it("exports exactly the public names", () => {
  expect(Object.keys(api).sort()).toEqual([...EXPORTS].sort());
});
