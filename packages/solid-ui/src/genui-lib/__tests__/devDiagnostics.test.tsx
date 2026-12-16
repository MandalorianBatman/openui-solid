// Solid's dev diagnostics stay silent for an answer with an image and an accordion, through its
// whole life: streamed in, the image settling while the answer still streams, streaming ending
// and a reader opening a section. The repository README claims no Solid dev warnings; this is
// that claim for the components of this package. The vite plugin enables the attribution engine
// in `vite dev`, which is what prints re-run diagnostics; here the test enables it.
import { flush } from "solid-js";
import { attribution } from "solid-js/attribution";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { renderAnswer } from "./fixtures/render.js";

const PHOTO = "https://example.org/photos/red-panda-on-a-branch.jpg";

const ANSWER = `root = Stack([intro, photo, faq])
intro = TextContent("Red pandas live in mountain forests.")
photo = Image("A red panda on a branch", "${PHOTO}")
faq = Accordion([diet, home])
diet = AccordionItem("diet", "Diet", [TextContent("Mostly bamboo.")])
home = AccordionItem("home", "Home", [TextContent("The eastern Himalayas.")])
`;

describe("Solid dev diagnostics in the standard library", () => {
  let release: () => void;
  let warn: MockInstance;
  let error: MockInstance;
  beforeEach(() => {
    // The two time-based cost checks are left out: their budgets measure this machine's speed
    // under load, not the code. Re-run counts, unstable memos and every correctness diagnostic
    // stay on.
    release = attribution.enable({ log: false, hotTime: false, wastedRecompute: false });
    warn = vi.spyOn(console, "warn");
    error = vi.spyOn(console, "error");
    // The image waits for its URL to stop changing for 300 ms before loading it while streaming.
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    release();
    vi.restoreAllMocks();
  });

  it("prints nothing while an image and accordion answer streams and a reader opens a section", () => {
    const view = renderAnswer("", { isStreaming: true });
    flush();
    // Token-sized chunks, 20 ms apart, as a model streams them: the image URL is complete
    // long enough before the end for the image to load while the answer still streams.
    let text = "";
    let loadedWhileStreaming = false;
    for (const chunk of ANSWER.match(/[\s\S]{1,4}/g)!) {
      text += chunk;
      view.setResponse(text);
      flush();
      vi.advanceTimersByTime(20);
      flush();
      loadedWhileStreaming ||= view.container.querySelector("img")?.getAttribute("src") === PHOTO;
    }
    view.setStreaming(false);
    flush();
    flush();

    const trigger = (label: string) =>
      [...view.container.querySelectorAll<HTMLButtonElement>(".oui-accordion__trigger")].find(
        (b) => b.textContent?.trim() === label,
      )!;
    const open = () =>
      [...view.container.querySelectorAll('.oui-accordion__trigger[aria-expanded="true"]')].map(
        (b) => b.textContent?.trim(),
      );
    // While it streams, the accordion opens each section as it arrives: the last one is open.
    expect(open()).toEqual(["Home"]);
    trigger("Diet").click();
    flush();

    expect(loadedWhileStreaming).toBe(true);
    expect(view.container.querySelector("img")?.getAttribute("src")).toBe(PHOTO);
    expect(open()).toEqual(["Diet"]);
    expect(warn.mock.calls).toEqual([]);
    expect(error.mock.calls).toEqual([]);
  });
});
