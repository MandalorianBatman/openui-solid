import { onCleanup } from "solid-js";

/** Waits before each retry of a failed load (image hosts such as Wikimedia briefly refuse bursts). */
const RETRY_DELAYS_MS = [1500, 4000];

/**
 * A ref directive for <img>: when a load fails, try the same URL again after 1.5s and then 4s,
 * then call `onGiveUp`. A successful load, or a different src, resets the count.
 *
 * ```tsx
 * <img src={url()} ref={retryImage(() => setFailed(true))} />
 * ```
 */
export function retryImage(onGiveUp?: () => void) {
  let retries = 0;
  let retriedUrl: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  return (img: HTMLImageElement) => {
    img.addEventListener("load", () => (retries = 0));
    img.addEventListener("error", () => {
      const url = img.getAttribute("src");
      // A new src that fails first time gets its own retries.
      if (url !== retriedUrl) {
        retriedUrl = url;
        retries = 0;
      }
      if (!url || retries >= RETRY_DELAYS_MS.length) return onGiveUp?.();
      // Setting src again, even to the same URL, starts a new load.
      timer = setTimeout(() => {
        if (img.getAttribute("src") === url) img.src = url;
      }, RETRY_DELAYS_MS[retries++]);
    });
  };
}
