// A media query as a signal.
import { createRoot, createSignal, onCleanup, type Accessor } from "solid-js";

export function createMediaQuery(query: string): Accessor<boolean> {
  const list = window.matchMedia(query);
  const [matches, setMatches] = createSignal(list.matches);
  const update = (event: MediaQueryListEvent) => setMatches(event.matches);
  list.addEventListener("change", update);
  onCleanup(() => list.removeEventListener("change", update));
  return matches;
}

/** Wide enough for the source panel beside the answer. One listener for the whole app. */
export const isWide = createRoot(() => createMediaQuery("(min-width: 1000px)"));

/** A phone-sized screen: shorter texts. */
export const isNarrow = createRoot(() => createMediaQuery("(max-width: 700px)"));
