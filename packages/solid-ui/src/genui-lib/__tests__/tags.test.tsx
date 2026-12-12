import { describe, expect, it } from "vitest";
import { renderAnswer, settle } from "./fixtures/render.js";

async function mount(response: string) {
  const { container } = renderAnswer(response);
  await settle();
  return container;
}

describe("Tag and TagBlock markup", () => {
  it("draws a Tag with an icon, size and variant", async () => {
    const container = await mount('root = Stack([Tag("x", Icon("check"), "sm", "success")])');
    expect(container.querySelector(".oui-stack")!.innerHTML).toMatchInlineSnapshot(
      `"<span class="oui-tag oui-tag--sm oui-tag--success"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="oui-icon" width="14" height="14"><path d="M20 6 9 17l-5-5"></path></svg><span class="oui-tag__text">x</span></span>"`,
    );
  });

  it("draws a TagBlock as neutral tags of one size", async () => {
    const container = await mount('root = Stack([TagBlock(["a", "b"], "lg")])');
    expect(container.querySelector(".oui-stack")!.innerHTML).toMatchInlineSnapshot(
      `"<div class="oui-tag-block"><span class="oui-tag oui-tag--lg oui-tag--neutral"><span class="oui-tag__text">a</span></span><span class="oui-tag oui-tag--lg oui-tag--neutral"><span class="oui-tag__text">b</span></span></div>"`,
    );
  });
});
