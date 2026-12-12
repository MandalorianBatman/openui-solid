import { createEffect, createSignal, type Accessor } from "solid-js";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Where a dialog portals to: the enclosing renderer root, so its theme tokens and font apply
 * (the document body outside one). Put `hostRef` on an element the component renders in place.
 */
export function useRendererHost(): [Accessor<Element | undefined>, (el: Element) => void] {
  const [host, setHost] = createSignal<Element>();
  const hostRef = (el: Element) =>
    queueMicrotask(() => setHost(el.closest(".openui-renderer") ?? document.body));
  return [host, hostRef];
}

/**
 * Remembers what had focus when `isOpen` turns true and gives focus back when it turns false.
 * `onOpen` runs right after, for a dialog that moves focus into itself from here.
 */
export function useRestoreFocus(isOpen: Accessor<boolean>, onOpen?: () => void): void {
  createEffect(isOpen, (open) => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    onOpen?.();
    return () => previous?.focus?.();
  });
}

/** Keeps Tab and Shift+Tab inside `container`. Call it from the dialog's Tab key handler. */
export function trapTab(e: KeyboardEvent, container: HTMLElement): void {
  const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) {
    e.preventDefault();
  } else if (
    e.shiftKey &&
    (document.activeElement === first || document.activeElement === container)
  ) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}
