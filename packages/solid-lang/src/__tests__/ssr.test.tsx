// @vitest-environment node
// Server rendering (run by vitest.ssr.config.ts, which compiles Solid for the server). The
// server draws the program once: the runtime never mounts or commits there, so no callback
// fires, and an element that throws is contained by its boundary.
import { renderToString } from "@solidjs/web";
import { describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { Stack, Text } from "./fixtures/components.js";

const Thrower = defineComponent({
  name: "Thrower",
  props: z.object({ text: z.string() }),
  description: "Throws",
  component: () => {
    throw new Error("boom");
  },
});

const library = createLibrary({ components: [Stack, Text, Thrower], root: "Stack" });

function callbacks() {
  return {
    onAction: vi.fn(),
    onStateUpdate: vi.fn(),
    onError: vi.fn(),
    onParseResult: vi.fn(),
  };
}

function expectNoCalls(cb: ReturnType<typeof callbacks>) {
  for (const fn of Object.values(cb)) expect(fn).not.toHaveBeenCalled();
}

describe("server rendering", () => {
  it("renders the program's HTML", () => {
    const html = renderToString(() => (
      <Renderer library={library} response={'root = Stack([Text("hello")])'} />
    ));
    expect(html).toContain('<div class="openui-renderer"');
    expect(html).toContain('<p data-kind="text">hello</p>');
  });

  it("renders nothing without a response, and calls no callbacks", () => {
    const cb = callbacks();
    const html = renderToString(() => <Renderer library={library} response={null} {...cb} />);
    expect(html).toBe("");
    expectNoCalls(cb);
  });

  it("drops an unknown component; errors are reported on the client, not the server", () => {
    const cb = callbacks();
    const html = renderToString(() => (
      <Renderer library={library} response={'root = Stack([Text("hi"), Nope("x")])'} {...cb} />
    ));
    expect(html).toContain('<div data-kind="stack"><p data-kind="text">hi</p></div>');
    expectNoCalls(cb);
  });

  it("contains a component that throws in its element boundary and renders the rest", () => {
    const cb = callbacks();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const html = renderToString(() => (
        <Renderer
          library={library}
          response={'root = Stack([Text("hello"), Thrower("x")])'}
          {...cb}
        />
      ));
      expect(html).toContain('<div data-kind="stack"><p data-kind="text">hello</p></div>');
      expectNoCalls(cb);
    } finally {
      error.mockRestore();
      warn.mockRestore();
    }
  });

  it("leaves $state defaults and initialState to the client", () => {
    const program = '$n = "default"\nroot = Stack([Text($n)])';
    const empty = '<p data-kind="text"></p>';
    expect(renderToString(() => <Renderer library={library} response={program} />)).toContain(
      empty,
    );
    expect(
      renderToString(() => (
        <Renderer library={library} response={program} initialState={{ $n: "restored" }} />
      )),
    ).toContain(empty);
  });
});
