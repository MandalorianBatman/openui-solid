// On the server there is no DOM to sanitise with (solid-ui has no server-rendering test setup),
// so this runs the component in jsdom with `isServer` switched on: the server's branch must give
// the model's text back escaped, as text, and nothing it wrote may become an element.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Markdown } from "../../components/_shared/Markdown.js";
import { onCleanup } from "./fixtures/render.js";

vi.mock("@solidjs/web", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@solidjs/web")>()),
  isServer: true,
}));

function mount(text: string, inline = false) {
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(() => <Markdown text={text} inline={inline} />, container);
  onCleanup(() => {
    dispose();
    container.remove();
  });
  flush();
  return container;
}

const HOSTILE = '**bold** <img src="x" onerror="alert(1)"> <script>alert(1)</script> & "quoted"';

describe("Markdown on the server", () => {
  it("sends each block as escaped text", () => {
    const container = mount(`${HOSTILE}\n\nSecond block.`);
    expect(container.querySelector("img, script, strong, [onerror]")).toBeNull();
    const blocks = container.querySelectorAll(".oui-md__block");
    expect(blocks).toHaveLength(2);
    expect(blocks[0]!.textContent).toBe(HOSTILE);
    expect(blocks[0]!.innerHTML).toContain("&lt;script&gt;");
  });

  it("sends inline text as escaped text", () => {
    const container = mount(HOSTILE, true);
    expect(container.querySelector("img, script, strong, [onerror]")).toBeNull();
    expect(container.querySelector(".oui-md")?.textContent).toBe(HOSTILE);
  });
});
