// Regression: an ImageBlock bound to a Query result (photos.images[0].src) stayed on "Image
// unavailable" after the query answered.
import { flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { renderAnswer, settle } from "../../__tests__/fixtures/render.js";

const PROGRAM = `root = Stack([heroPhoto])
heroPhotos = Query("search_images", { query: "red panda", limit: 1 }, { images: [] })
heroPhoto = ImageBlock(heroPhotos.images[0].src, "A red panda resting on a branch")`;

const IMAGE_SRC = "https://example.org/red-panda.jpg";

describe("ImageBlock bound to a query result", () => {
  it("renders the image once the query answers", async () => {
    const { container, setResponse, setStreaming } = renderAnswer("", {
      isStreaming: true,
      toolProvider: {
        search_images: async () => ({
          images: [{ src: IMAGE_SRC, alt: "red panda", details: "" }],
        }),
      },
    });
    for (let i = 4; i < PROGRAM.length + 4; i += 4) {
      setResponse(PROGRAM.slice(0, i));
      flush();
    }
    setStreaming(false);
    // The query answers asynchronously, then its result flows into the image.
    await settle(6);
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe(IMAGE_SRC);
    expect(container.querySelector(".oui-image-block__error")).toBeNull();
  });
});
