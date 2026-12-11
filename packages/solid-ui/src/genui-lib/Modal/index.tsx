import { Portal } from "@solidjs/web";
import { defineComponent, RenderNode, useStateField } from "openui-solid";
import { createEffect, createMemo, createSignal, createUniqueId, Show } from "solid-js";
import { ModalSchema } from "./schema";

export { ModalSchema } from "./schema";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const Modal = defineComponent({
  name: "Modal",
  props: ModalSchema,
  description:
    "Modal dialog. open is a reactive $boolean binding — set to true to open, X/Escape/backdrop auto-closes. Put Form with buttons inside children.",
  component: (p) => {
    const titleId = createUniqueId();
    const field = useStateField("open", () => p.props.open);
    // A memo, so the effect below re-runs only when open flips: any store write (typing in a
    // Form field inside the dialog) gives the field a new value object.
    const isOpen = createMemo(() => field.value === true || (field.value as unknown) === "true");
    const close = () => field.setValue(false);

    // Mount inside the renderer root so its theme tokens and font apply to the dialog.
    const [host, setHost] = createSignal<Element>();
    let dialog: HTMLDivElement | undefined;

    // Focus management: remember what had focus when the dialog opened and give it back on close.
    // The dialog focuses itself from its ref, since it may mount later than this effect runs.
    createEffect(
      () => isOpen(),
      (open) => {
        if (!open) return;
        const previous = document.activeElement as HTMLElement | null;
        return () => previous?.focus?.();
      },
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
        return;
      }
      if (e.key !== "Tab" || !dialog) return;
      // Keep Tab inside the dialog.
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        e.preventDefault();
      } else if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === dialog)
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    return (
      <>
        <span
          hidden
          ref={(el) =>
            queueMicrotask(() => setHost(el.closest(".openui-renderer") ?? document.body))
          }
        />
        <Show when={isOpen() && host()}>
          {(mount) => (
            <Portal mount={mount()}>
              <div
                class="oui-modal__backdrop"
                onClick={(e) => {
                  if (e.target === e.currentTarget) close();
                }}
              >
                <div
                  ref={(el) => {
                    dialog = el;
                    queueMicrotask(() => el.focus());
                  }}
                  class={["oui-modal", `oui-modal--${p.props.size ?? "md"}`]}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={titleId}
                  tabindex="-1"
                  onKeyDown={onKeyDown}
                >
                  <div class="oui-modal__header">
                    <h2 class="oui-modal__title" id={titleId}>
                      {p.props.title}
                    </h2>
                    <button
                      type="button"
                      class="oui-modal__close"
                      aria-label="Close"
                      onClick={close}
                    >
                      ×
                    </button>
                  </div>
                  <div class="oui-modal__body">
                    <RenderNode value={p.props.children} />
                  </div>
                </div>
              </div>
            </Portal>
          )}
        </Show>
      </>
    );
  },
});
