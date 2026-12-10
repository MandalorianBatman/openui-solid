// An ImageBlock bound to a Query's first image: `ImageBlock(photos.images[0].src, "alt")` (brackets index;
// a dot on an array plucks a field from every element).
// While the query has not answered, the src is missing; once it answers, the image must load
// (regression: the block was stuck showing "Image unavailable").
import { render } from "@solidjs/web";
import { Renderer } from "openui-solid";
import { createSignal, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { openuiLibrary } from "../src/index";

const PROGRAM = `root = Stack([heroPhoto])
heroPhotos = Query("search_images", { query: "red panda", limit: 1 }, { images: [] })
heroPhoto = ImageBlock(heroPhotos.images[0].src, "A red panda resting on a branch")`;

const URL = "https://example.org/red-panda.jpg";

describe("ImageBlock bound to a query result", () => {
  it("renders the image once the query answers", async () => {
    const [response, setResponse] = createSignal("");
    const [streaming, setStreaming] = createSignal(true);
    const container = document.createElement("div");
    document.body.append(container);
    const srcs: string[] = [];
    const dispose = render(
      () => (
        <Renderer
          response={response()}
          isStreaming={streaming()}
          library={openuiLibrary}
          toolProvider={{
            search_images: async () => ({ images: [{ src: URL, alt: "red panda", details: "" }] }),
          }}
        />
      ),
      container,
    );
    for (let i = 4; i < PROGRAM.length + 4; i += 4) {
      setResponse(PROGRAM.slice(0, i));
      flush();
      const img = container.querySelector("img");
      if (img) srcs.push(img.getAttribute("src") ?? "(none)");
    }
    setStreaming(false);
    for (let i = 0; i < 6; i++) {
      flush();
      await new Promise((r) => setTimeout(r, 0));
    }
    flush();
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe(URL);
    expect(container.querySelector(".oui-image-block__error")).toBeNull();
    dispose();
    container.remove();
  });
});
