// A library with a custom action, as the README's Actions section builds it. The type of
// `createLibrary`'s result and of `RendererProps` is the thing under test: `tsc -p
// tsconfig.test.json` (the last step of `pnpm run ci`) rejects this file when a library with
// an `actions` entry no longer type-checks.
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { defineAction, type RendererProps } from "../index.js";
import { createLibrary, defineComponent } from "../library.js";

const Note = defineComponent({
  name: "Note",
  props: z.object({ text: z.string() }),
  description: "A line of text",
  component: (p) => <p>{p.props.text}</p>,
});

const copy = defineAction({
  name: "Copy",
  description: "Copy text to the clipboard",
  params: z.object({ text: z.string() }),
});

const actionLibrary = createLibrary({ components: [Note], root: "Note", actions: [copy] });

describe("a library with a custom action", () => {
  it("lists the action in the prompt and types onAction by it", () => {
    const copied: string[] = [];
    const props: RendererProps<typeof actionLibrary> = {
      library: actionLibrary,
      onAction: (event) => {
        if (event.type === "Copy") {
          const text: string = event.params.text;
          copied.push(text);
        }
      },
    };
    props.onAction?.({ type: "Copy", params: { text: "hello" }, humanFriendlyMessage: "Copy" });

    expect(actionLibrary.prompt()).toContain("@Copy(text: string)");
    expect(copied).toEqual(["hello"]);
  });
});
