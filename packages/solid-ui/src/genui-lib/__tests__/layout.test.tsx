// Layout components (Modal, ImageBlock, ImageGallery): focus and loading state survive the
// store writes and prop updates that happen while a user interacts or an answer streams.
import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onCleanup, renderAnswerNow, settle } from "./fixtures/render.js";

const mount = (initial: string, isStreaming = false) => renderAnswerNow(initial, { isStreaming });

function outsideButton() {
  const button = document.createElement("button");
  button.textContent = "outside";
  document.body.append(button);
  onCleanup(() => button.remove());
  button.focus();
  return button;
}

const modalAnswer = [
  'root = Modal("Edit", $show, [form])',
  "$show = true",
  'form = Form("edit", btns, [FormControl("Name", Input("name", "Your name"))])',
  'btns = Buttons([Button("Save")])',
].join("\n");

describe("Modal", () => {
  it("moves focus into a dialog that is open on first render", async () => {
    outsideButton();
    mount(modalAnswer);
    await settle();
    const dialog = document.querySelector<HTMLElement>(".oui-modal");
    expect(dialog).not.toBeNull();
    expect(document.activeElement).toBe(dialog);
  });

  it("keeps focus on an Input inside the open dialog while typing", async () => {
    outsideButton();
    mount(modalAnswer);
    await settle();
    const input = document.querySelector<HTMLInputElement>(".oui-modal input");
    expect(input).not.toBeNull();
    input!.focus();
    for (const value of ["A", "Ad", "Ada"]) {
      input!.value = value;
      input!.dispatchEvent(new Event("input", { bubbles: true }));
      flush();
      await settle();
      expect(document.activeElement).toBe(input);
    }
  });
});

describe("ImageBlock", () => {
  afterEach(() => vi.useRealTimers());

  it("keeps showing a loaded image when its alt changes", async () => {
    const answer = 'root = ImageBlock("https://example.com/a.png", "A cat on a mat")';
    const cut = answer.indexOf(', "');
    // While streaming, the image gets its src once the URL has been stable for 300 ms.
    vi.useFakeTimers();
    const s = mount(answer.slice(0, cut), true);
    await vi.advanceTimersByTimeAsync(300);
    flush();
    vi.useRealTimers();
    await settle();
    const img = s.container.querySelector<HTMLImageElement>(".oui-image-block__image");
    expect(img?.getAttribute("src")).toBe("https://example.com/a.png");
    img!.dispatchEvent(new Event("load"));
    flush();
    expect(img!.classList.contains("oui-image-block__image--loaded")).toBe(true);

    for (let i = cut + 4; i <= answer.length; i += 3) {
      s.setResponse(answer.slice(0, i));
      flush();
    }
    s.setResponse(answer);
    s.setStreaming(false);
    await settle();

    const after = s.container.querySelector<HTMLImageElement>(".oui-image-block__image");
    expect(after).toBe(img);
    expect(after!.alt).toBe("A cat on a mat");
    expect(after!.classList.contains("oui-image-block__image--loaded")).toBe(true);
    expect(s.container.querySelector(".oui-image-block__loader")).toBeNull();
  });
});

describe("ImageGallery", () => {
  it("keeps focus on the Next button when stepping through images", async () => {
    const s = mount(
      'root = ImageGallery([{src: "https://example.com/1.png", alt: "One"}, {src: "https://example.com/2.png", alt: "Two"}, {src: "https://example.com/3.png", alt: "Three"}])',
    );
    await settle();
    s.container.querySelector<HTMLButtonElement>(".oui-image-gallery__thumb")!.click();
    await settle();
    const next = document.querySelector<HTMLButtonElement>(".oui-carousel__nav--next");
    expect(next).not.toBeNull();
    next!.focus();
    next!.click();
    await settle();
    expect(document.querySelector<HTMLImageElement>(".oui-image-gallery__full")!.alt).toBe("Two");
    expect(document.activeElement).toBe(next);
  });
});
