import { useIsStreaming } from "openui-solid";
import { createEffect, createMemo, createSignal, type Accessor } from "solid-js";
import { safeUrl } from "./utils/safeUrl.js";

/** How long a streamed `src` must stop changing before it is trusted to be complete. */
const SRC_SETTLE_MS = 300;

/** Whether `url` is absolute http(s) and parses; `URL.canParse` is missing from older browsers. */
function isAbsoluteHttp(url: string): boolean {
  if (!/^https?:/i.test(url)) return false;
  try {
    return Boolean(new URL(url));
  } catch {
    return false;
  }
}

/**
 * The `src` to give an <img> for a model-written URL, or undefined while there is nothing to
 * load yet. A URL streams in a character at a time, and a prefix of it is often a valid URL
 * that fails to load. While streaming, a source is used once it is absolute and has stopped
 * changing; once streaming ends, any safe source is used. A source that changes while streaming
 * is dropped at once, so an image never stays on screen under the next one's text.
 */
export function useImageSrc(
  src: Accessor<string | null | undefined>,
): Accessor<string | undefined> {
  const isStreaming = useIsStreaming();
  // Notifies only when the URL itself changes, not when other props of the element stream in.
  const url = createMemo(() => safeUrl(src(), "image"));
  const [ready, setReady] = createSignal<string | undefined>();
  createEffect(
    () => [url(), isStreaming()] as const,
    ([value, streaming], previous) => {
      if (!value || !streaming) {
        setReady(value);
        return;
      }
      // A new URL drops the shown image. It is compared with the previous run's URL instead of
      // `ready()`, which only this effect writes: Solid warns about signal reads in an effect
      // callback (STRICT_READ_UNTRACKED).
      if (value !== previous?.[0]) setReady(undefined);
      if (!isAbsoluteHttp(value)) return;
      const timer = setTimeout(() => setReady(value), SRC_SETTLE_MS);
      return () => clearTimeout(timer);
    },
  );
  return ready;
}
