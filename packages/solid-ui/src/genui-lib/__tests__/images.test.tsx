import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { retryImage } from "../../components/_shared/retryImage.js";
import { onCleanup, renderAnswer } from "./fixtures/render.js";

const URL_ = "https://example.org/photos/red-panda-on-a-branch.jpg";

/** Applies a prop change, then the state an effect derives from it. */
const update = () => {
  flush();
  flush();
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** Streams `program` in `step`-character chunks, `gap` ms apart, collecting every <img src>. */
function stream(program: string, { step = 1, gap = 20 } = {}) {
  const view = renderAnswer("", { isStreaming: true });
  const seen = new Set<string>();
  const collect = () => {
    for (const img of view.container.querySelectorAll("img")) {
      const src = img.getAttribute("src");
      if (src) seen.add(src);
    }
  };
  for (let i = step; i < program.length + step; i += step) {
    view.setResponse(program.slice(0, i));
    update();
    vi.advanceTimersByTime(gap);
    update();
    collect();
  }
  return { ...view, seen, collect };
}

const IMAGE = `root = Stack([Image("A red panda", "${URL_}")])`;
const IMAGE_BLOCK = `root = Stack([ImageBlock("${URL_}", "A red panda")])`;
const GALLERY = `root = Stack([ImageGallery([{ src: "${URL_}", alt: "A red panda" }])])`;
const GALLERY_OF_TWO = (second: string) =>
  `root = Stack([ImageGallery([{ src: "${URL_}", alt: "First" }, { src: "${second}", alt: "Second" }])])`;
const LIST = `root = Stack([ListBlock([item], "image")])
item = ListItem("Panda", "Mammal", { src: "${URL_}", alt: "A red panda" })`;

describe("a streamed image source", () => {
  it.each([
    ["Image", IMAGE, false],
    ["ImageBlock", IMAGE_BLOCK, true],
    ["ImageGallery", GALLERY, true],
    ["ListBlock", LIST, true],
  ])("%s never loads a prefix of the URL", (_name, program, loadsBeforeTheEnd) => {
    const { seen, setStreaming, collect } = stream(program);
    // Once the URL is complete the image loads, even while the rest of the element still streams
    // in. An element that ends with the URL is not given the time to settle.
    expect([...seen]).toEqual(loadsBeforeTheEnd ? [URL_] : []);
    setStreaming(false);
    update();
    collect();
    expect([...seen]).toEqual([URL_]);
  });

  it("shows the first thumbnail while later images are still streaming", () => {
    const second = "https://example.org/photos/second.jpg";
    const program = GALLERY_OF_TWO(second);
    const { container, setResponse } = renderAnswer("", { isStreaming: true });
    for (let i = 1; i <= program.indexOf(second) + 12; i++) {
      setResponse(program.slice(0, i));
      update();
      vi.advanceTimersByTime(20);
      update();
    }
    const srcs = [...container.querySelectorAll(".oui-image-gallery__thumb img")].map((img) =>
      img.getAttribute("src"),
    );
    expect(srcs).toEqual([URL_]);
  });

  it("drops an image when its source changes while streaming", () => {
    const { container, setResponse } = renderAnswer(IMAGE, { isStreaming: true });
    update();
    vi.advanceTimersByTime(1000);
    update();
    expect(container.querySelector("img")?.getAttribute("src")).toBe(URL_);
    setResponse(`root = Stack([Image("Another", "https://example.org/photos/anot`);
    update();
    expect(container.querySelector("img")).toBeNull();
  });

  it("loads a complete URL that has stopped changing while streaming goes on", () => {
    const { container, setResponse } = renderAnswer("", { isStreaming: true });
    setResponse(IMAGE_BLOCK.slice(0, IMAGE_BLOCK.indexOf(URL_) + URL_.length + 1));
    update();
    expect(container.querySelector("img")).toBeNull();
    vi.advanceTimersByTime(1000);
    update();
    expect(container.querySelector("img")?.getAttribute("src")).toBe(URL_);
  });

  it("shows a placeholder until the source is ready", () => {
    const { container } = renderAnswer(IMAGE.slice(0, IMAGE.indexOf("https://") + 12), {
      isStreaming: true,
    });
    update();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".oui-image--empty")).not.toBeNull();
  });
});

const CONTEXT_CARDS = `root = Stack([ContextCardBlock([a, b])])
a = ContextCardItem("a", "Museums", "Many of them.", "gray", "${URL_}", "A red panda")
b = ContextCardItem("b", "Food", "Even more.", "gray")`;
// The card is defined last, so it is drawn while its own URL streams in.
const VISUAL_CARDS = `root = Stack([VisualCardBlock([a, b])])
body = BoldText("text", "Panda", "Mammal")
tag = Tag("Rare")
b = VisualCardItem(body, "b")
a = VisualCardItem(body, "a", "${URL_}", tag, "A red panda")`;

describe("a streamed card background image", () => {
  const backgrounds = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>(".oui-context-card, .oui-visual-card")].flatMap(
      (card) => card.getAttribute("style")?.match(/https?:[^")']*/g) ?? [],
    );

  it.each([
    ["ContextCardBlock", CONTEXT_CARDS],
    ["VisualCardBlock", VISUAL_CARDS],
  ])("%s never requests a prefix of the URL", (_name, program) => {
    const view = renderAnswer("", { isStreaming: true });
    const seen = new Set<string>();
    for (let i = 1; i <= program.length; i++) {
      view.setResponse(program.slice(0, i));
      update();
      vi.advanceTimersByTime(20);
      update();
      for (const url of backgrounds(view.container)) seen.add(url);
    }
    // The URL settles once the rest of the card has streamed in for longer than the settle delay.
    expect([...seen]).toEqual([URL_]);
    vi.advanceTimersByTime(1000);
    update();
    expect(backgrounds(view.container)).toEqual([URL_]);
    view.setStreaming(false);
    update();
    expect(backgrounds(view.container)).toEqual([URL_]);
    expect(view.container.querySelectorAll('[role="img"]')).toHaveLength(1);
  });
});

describe("unsafe image sources", () => {
  it.each(["//evil.example/x.png", "/\\evil.example/x.png"])(
    "ImageText and ImageTextLarge do not render %s",
    (src) => {
      const { container } = renderAnswer(
        `root = Stack([ImageText("${src}", "x", "Title"), ImageTextLarge("${src}", "x", "Title")])`,
      );
      update();
      expect(container.querySelector("img")).toBeNull();
    },
  );

  it("ImageText and ImageTextLarge wait for a streamed source to settle", () => {
    const program = `root = Stack([ImageText("${URL_}", "x", "Title"), ImageTextLarge("${URL_}", "x", "Title")])`;
    const { seen, setStreaming, collect } = stream(program);
    expect([...seen].filter((src) => src !== URL_)).toEqual([]);
    setStreaming(false);
    update();
    collect();
    expect([...seen]).toEqual([URL_]);
  });

  it("ImageBlock shows no loading box for a source it will never load", () => {
    const { container } = renderAnswer('root = Stack([ImageBlock("javascript:alert(1)", "x")])');
    update();
    vi.advanceTimersByTime(1000);
    update();
    expect(container.querySelector(".oui-image-block")).toBeNull();
  });

  it.each([
    ["Image", 'root = Stack([Image("x", "javascript:alert(1)")])'],
    ["ImageBlock", 'root = Stack([ImageBlock("javascript:alert(1)", "x")])'],
    ["ImageGallery", 'root = Stack([ImageGallery([{ src: "javascript:alert(1)", alt: "x" }])])'],
    [
      "ListBlock",
      'root = Stack([ListBlock([item], "image")])\nitem = ListItem("T", "S", { src: "javascript:alert(1)", alt: "x" })',
    ],
    ["Image data:text", 'root = Stack([Image("x", "data:text/html;base64,PHNjcmlwdD4=")])'],
  ])("%s does not render the image", (_name, program) => {
    const { container } = renderAnswer(program);
    update();
    vi.advanceTimersByTime(1000);
    update();
    expect(container.querySelector("img")).toBeNull();
  });

  it("Image accepts a raster data:image URL", () => {
    const src = "data:image/png;base64,iVBORw0KGgo=";
    const { container } = renderAnswer(`root = Stack([Image("x", "${src}")])`);
    update();
    expect(container.querySelector("img")?.getAttribute("src")).toBe(src);
  });
});

describe("Image failure", () => {
  it("retries a failed load, then shows an accessible error state", () => {
    const { container } = renderAnswer(IMAGE);
    update();
    const img = container.querySelector("img")!;
    expect(img.classList.contains("oui-image")).toBe(true);
    img.dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(1500);
    update();
    img.dispatchEvent(new Event("error"));
    expect(container.querySelector(".oui-image--error")).toBeNull();
    vi.advanceTimersByTime(4000);
    update();
    img.dispatchEvent(new Event("error"));
    update();
    const error = container.querySelector(".oui-image--error");
    expect(error?.getAttribute("role")).toBe("img");
    expect(error?.getAttribute("aria-label")).toBe("A red panda");
    expect(error?.textContent).toBe("Image unavailable");
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("ImageGallery", () => {
  const SECOND = "https://example.org/photos/second.jpg";

  it("gives up on a thumbnail that keeps failing", () => {
    const { container } = renderAnswer(GALLERY);
    update();
    const img = container.querySelector(".oui-image-gallery__thumb img")!;
    img.dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(1500);
    img.dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(4000);
    expect(container.querySelector(".oui-image-gallery__thumb img")).not.toBeNull();
    img.dispatchEvent(new Event("error"));
    update();
    expect(container.querySelector(".oui-image-gallery__thumb img")).toBeNull();
    expect(container.querySelector(".oui-image-gallery__thumb")).not.toBeNull();
  });

  it("does not keep the previous full-size image under the next one's text while streaming", async () => {
    const { container } = renderAnswer(GALLERY_OF_TWO(SECOND), { isStreaming: true });
    update();
    // The lightbox mounts into the renderer root, which the gallery finds in a microtask.
    await Promise.resolve();
    vi.advanceTimersByTime(1000);
    update();
    container.querySelector<HTMLButtonElement>(".oui-image-gallery__thumb")!.click();
    update();
    vi.advanceTimersByTime(1000);
    update();
    const full = () => document.querySelector(".oui-image-gallery__full");
    expect(full()?.getAttribute("src")).toBe(URL_);
    document.querySelector<HTMLButtonElement>('[aria-label="Next image"]')!.click();
    update();
    expect(full()).toBeNull();
    vi.advanceTimersByTime(1000);
    update();
    expect(full()?.getAttribute("src")).toBe(SECOND);
    expect(full()?.getAttribute("alt")).toBe("Second");
  });
});

describe("every component image", () => {
  it("is loaded without a referrer, the lightbox image included", async () => {
    const { container } = renderAnswer(
      `root = Stack([Image("A", "${URL_}"), ImageBlock("${URL_}", "B"), ImageGallery([{ src: "${URL_}", alt: "C" }]), ListBlock([item], "image"), ImageText("${URL_}", "D", "Title"), ImageTextLarge("${URL_}", "E", "Title")])
item = ListItem("Panda", "Mammal", { src: "${URL_}", alt: "F" })`,
    );
    update();
    await Promise.resolve();
    container.querySelector<HTMLButtonElement>(".oui-image-gallery__thumb")!.click();
    update();
    const images = [...document.querySelectorAll("img")];
    // Image, ImageBlock, thumbnail, lightbox, list item, ImageText and ImageTextLarge.
    expect(images).toHaveLength(7);
    for (const img of images) expect(img.getAttribute("referrerpolicy")).toBe("no-referrer");
  });
});

describe("retryImage", () => {
  function mountImage() {
    const container = document.createElement("div");
    document.body.append(container);
    const onGiveUp = vi.fn();
    const dispose = render(
      () => <img src="https://example.org/a.png" ref={retryImage(onGiveUp)} />,
      container,
    );
    onCleanup(() => {
      dispose();
      container.remove();
    });
    flush();
    return { img: container.querySelector("img")!, dispose, onGiveUp };
  }

  it("waits 1.5s, then 4s, before giving up", () => {
    const { img, onGiveUp } = mountImage();
    img.dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(1499);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(1);
    img.dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(3999);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(1);
    expect(onGiveUp).not.toHaveBeenCalled();
    img.dispatchEvent(new Event("error"));
    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });

  it("clears a pending retry when the image is removed", () => {
    const { img, dispose } = mountImage();
    img.dispatchEvent(new Event("error"));
    expect(vi.getTimerCount()).toBe(1);
    dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("ListBlock", () => {
  const ACTION = '@ToAssistant("Open")';

  it("renders its items with list semantics", () => {
    const { container } = renderAnswer(
      'root = Stack([ListBlock([a, b])])\na = ListItem("One")\nb = ListItem("Two", "More", null, "Go", ' +
        ACTION +
        ")",
    );
    update();
    const list = container.querySelector('[role="list"]')!;
    const items = list.querySelectorAll(':scope > [role="listitem"]');
    expect(items).toHaveLength(2);
    expect(items[1]!.querySelector("button")?.textContent).toContain("Two");
  });

  it("gives a list image an empty alt while the item's alt is still streaming in", () => {
    const { container } = renderAnswer(
      `root = Stack([ListBlock([item], "image")])\nitem = ListItem("Panda", "Mammal", { src: "${URL_}"`,
      { isStreaming: true },
    );
    update();
    vi.advanceTimersByTime(1000);
    update();
    expect(container.querySelector("img.oui-list-item__image")?.getAttribute("alt")).toBe("");
  });

  it("sends the form name with an item's action", () => {
    const { container, actions } = renderAnswer(
      [
        'root = Form("checkout", btns, [lb])',
        'btns = Buttons([Button("Send", @ToAssistant("Send"))])',
        `lb = ListBlock([a])`,
        `a = ListItem("Open item", null, null, "Go", ${ACTION})`,
      ].join("\n"),
    );
    update();
    container.querySelector<HTMLButtonElement>(".oui-list-item--action")!.click();
    update();
    expect(actions).toMatchObject([{ formName: "checkout", humanFriendlyMessage: "Open" }]);
  });
});
