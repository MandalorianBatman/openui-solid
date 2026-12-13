// "Stick to bottom" for a chat: follow a growing answer until the user scrolls up.
import { createSignal, onCleanup } from "solid-js";

/** How far from the bottom (px) still counts as "at the bottom". */
const THRESHOLD = 80;

/**
 * Wire `scroller` to the scrolling element (with `onScroll`) and `content` to the one inside it
 * that grows. While `following()` is true the scroller stays pinned to the bottom when either one
 * changes size. Any upward scroll stops it; scrolling back to the bottom, or `jump()`, resumes.
 */
export function createFollowScroll() {
  const [following, setFollowing] = createSignal(true);
  let element: HTMLElement | undefined;
  let lastTop = 0;

  function toBottom() {
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    // Remember where we put it, so the scroll event this causes is not read as the user's.
    lastTop = element.scrollTop;
  }

  // Growth moves no scroll event, so watch the size instead: of the content, and of the scroller
  // itself (it shrinks when the "Try another" row or the "Answering…" hint appears).
  const observer = new ResizeObserver(() => {
    if (following()) toBottom();
  });
  onCleanup(() => observer.disconnect());

  return {
    following,
    scroller(el: HTMLElement) {
      element = el;
      observer.observe(el);
    },
    content(el: HTMLElement) {
      observer.observe(el);
    },
    onScroll() {
      if (!element) return;
      const { scrollTop, scrollHeight, clientHeight } = element;
      const distance = scrollHeight - scrollTop - clientHeight;
      // Pinning to the bottom sets lastTop first, so a move up seen here is the user's. Except
      // when content shrinks: the browser clamps scrollTop to the bottom (distance 0) and says so.
      if (scrollTop < lastTop && distance > 1) setFollowing(false);
      else if (distance <= THRESHOLD) setFollowing(true);
      lastTop = scrollTop;
    },
    /** Follow again; the next size change (the new message) scrolls down. */
    pin: () => setFollowing(true),
    jump() {
      setFollowing(true);
      toBottom();
    },
  };
}
