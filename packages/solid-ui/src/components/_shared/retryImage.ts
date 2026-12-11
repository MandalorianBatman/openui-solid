/**
 * A ref directive for <img>: when a load fails, try the same URL again after 1.5s and then 4s
 * (image hosts such as Wikimedia briefly refuse bursts of requests), then call `onGiveUp`.
 * A successful load, or a different src, resets the count.
 *
 * ```tsx
 * <img src={url()} ref={retryImage(() => setFailed(true))} />
 * ```
 */
export function retryImage(onGiveUp?: () => void) {
  return (img: HTMLImageElement) => {
    let retries = 0;
    let retriedUrl: string | null = null;
    img.addEventListener("load", () => (retries = 0));
    img.addEventListener("error", () => {
      const url = img.getAttribute("src");
      // A new src that fails first time gets its own retries.
      if (url !== retriedUrl) {
        retriedUrl = url;
        retries = 0;
      }
      if (!url || retries >= 2) return onGiveUp?.();
      retries++;
      // Setting src again, even to the same URL, starts a new load.
      setTimeout(
        () => {
          if (img.getAttribute("src") === url) img.src = url;
        },
        retries === 1 ? 1500 : 4000,
      );
    });
  };
}
