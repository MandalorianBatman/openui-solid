// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  RenderNode,
  type ComponentRenderProps,
  type SubComponentOf,
} from "openui-solid";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { z } from "zod/v4";
import { AccordionItemSchema } from "./schema";

export { AccordionItemSchema } from "./schema";

export const AccordionItem = defineComponent({
  name: "AccordionItem",
  props: AccordionItemSchema,
  description: "value is unique id, trigger is section title",
  component: () => null,
});

type AccordionRenderProps = ComponentRenderProps<{
  items: SubComponentOf<{ value: string; trigger: string; content: unknown[] }>[];
}>;

/** Shared renderer: also usable by a chat library's Accordion variant (wider content union). */
export const AccordionRenderer = (p: AccordionRenderProps) => {
  const uid = createUniqueId();
  const items = createMemo(() => p.props.items ?? []);

  // Until the user clicks, the accordion follows the model: it opens the first section when it
  // mounts with items already there, then the newest section each time one arrives. Auto mode
  // tracks the index (a section's value may still be streaming in); user mode tracks the value.
  const [autoIndex, setAutoIndex] = createSignal(-1);
  const [userValue, setUserValue] = createSignal<string>();
  const [userHasInteracted, setUserHasInteracted] = createSignal(false);
  let prevCount: number | null = null;

  createEffect(
    () => items().length,
    (count) => {
      const prev = prevCount;
      prevCount = count;
      if (userHasInteracted()) return;
      if (prev === null) {
        if (count) setAutoIndex(0);
      } else if (count > prev) {
        setAutoIndex(count - 1);
      }
    },
  );

  const isOpen = (index: number, value: string | undefined) =>
    userHasInteracted() ? value != null && userValue() === value : index === autoIndex();

  const toggle = (index: number, value: string | undefined) => {
    const open = isOpen(index, value);
    setUserHasInteracted(true);
    setUserValue(open ? undefined : value);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const triggers = Array.from(
      (e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>(
        ".oui-accordion__trigger",
      ),
    );
    const at = triggers.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    let next = -1;
    if (e.key === "ArrowDown") next = (at + 1) % triggers.length;
    else if (e.key === "ArrowUp") next = (at - 1 + triggers.length) % triggers.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = triggers.length - 1;
    if (next < 0) return;
    e.preventDefault();
    triggers[next]!.focus();
  };

  return (
    <Show when={items().length > 0}>
      <div class="oui-accordion" onKeyDown={onKeyDown}>
        <For each={items()} keyed={false}>
          {(item, i) => (
            <div
              class={[
                "oui-accordion__item",
                { "oui-accordion__item--open": isOpen(i, item().props.value) },
              ]}
            >
              <h3 class="oui-accordion__heading">
                <button
                  type="button"
                  class="oui-accordion__trigger"
                  id={`${uid}-trigger-${i}`}
                  aria-expanded={isOpen(i, item().props.value) ? "true" : "false"}
                  aria-controls={`${uid}-content-${i}`}
                  onClick={() => toggle(i, item().props.value)}
                >
                  <span>{item().props.trigger}</span>
                  <span class="oui-accordion__chevron" aria-hidden="true" />
                </button>
              </h3>
              <div
                class="oui-accordion__content"
                role="region"
                id={`${uid}-content-${i}`}
                aria-labelledby={`${uid}-trigger-${i}`}
                inert={!isOpen(i, item().props.value)}
              >
                <div class="oui-accordion__content-inner">
                  <RenderNode value={item().props.content} />
                </div>
              </div>
            </div>
          )}
        </For>
      </div>
    </Show>
  );
};

export const Accordion = defineComponent({
  name: "Accordion",
  props: z.object({
    items: z.array(AccordionItem.ref),
  }),
  description: "Collapsible sections",
  component: AccordionRenderer,
});
