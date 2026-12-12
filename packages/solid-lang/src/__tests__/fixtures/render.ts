import { render } from "@solidjs/web";
import { flush, type Element } from "solid-js";
import { afterEach } from "vitest";

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

/** Mounts `ui` in a container attached to the document; it is disposed after the test. */
export function mount(ui: () => Element): HTMLDivElement {
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(ui, container);
  cleanups.push(() => {
    dispose();
    container.remove();
  });
  return container;
}

/** Lets queued Solid updates, effects, tool promises and query refetches run. */
export async function settle(rounds = 3) {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise((r) => setTimeout(r, 0));
  }
  flush();
}
