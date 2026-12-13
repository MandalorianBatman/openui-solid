import {
  defineComponent,
  RenderNode,
  useIsStreaming,
  type ComponentRenderProps,
  type SubComponentOf,
} from "openui-solid";
import { createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { z } from "zod/v4";
import { SectionItem } from "../SectionItem/index.js";

type SectionBlockRenderProps = ComponentRenderProps<{
  sections: SubComponentOf<{ value: string; trigger: string; content: unknown[] }>[];
  isFoldable?: boolean;
}>;

/** Shared renderer — also used by the chat library's SectionBlock variant (wider SectionItem). */
export const SectionBlockRenderer = (p: SectionBlockRenderProps) => {
  const uid = createUniqueId();
  const isStreaming = useIsStreaming();
  const sections = createMemo(() => p.props.sections ?? []);

  // Until the user toggles a section, every section opens as it arrives and, once the answer is
  // complete, only the first stays open. From the first toggle on, the user's choice (a set of
  // section indices) is final.
  const [userOpen, setUserOpen] = createSignal<ReadonlySet<number>>();
  const isOpen = (index: number) => {
    const chosen = userOpen();
    return chosen ? chosen.has(index) : isStreaming() || index === 0;
  };

  const toggle = (index: number) => {
    const open = new Set(sections().flatMap((_, i) => (isOpen(i) ? [i] : [])));
    if (!open.delete(index)) open.add(index);
    setUserOpen(open);
  };

  return (
    <Show
      when={p.props.isFoldable !== false}
      fallback={
        <div class="oui-section-block">
          <For each={sections()} keyed={false}>
            {(section, i) => (
              <section class="oui-section" aria-labelledby={`${uid}-trigger-${i}`}>
                <h3 class="oui-section__title" id={`${uid}-trigger-${i}`}>
                  {section().props.trigger}
                </h3>
                <div class="oui-section__content">
                  <RenderNode value={section().props.content} />
                </div>
              </section>
            )}
          </For>
        </div>
      }
    >
      <div class="oui-section-block">
        <For each={sections()} keyed={false}>
          {(section, i) => (
            <div class={["oui-section", { "oui-section--open": isOpen(i) }]}>
              <h3 class="oui-section__heading">
                <button
                  type="button"
                  class="oui-section__trigger"
                  id={`${uid}-trigger-${i}`}
                  aria-expanded={isOpen(i) ? "true" : "false"}
                  aria-controls={`${uid}-content-${i}`}
                  onClick={() => toggle(i)}
                >
                  <span class="oui-section__chevron" aria-hidden="true" />
                  <span>{section().props.trigger}</span>
                </button>
              </h3>
              <div
                class="oui-section__content-wrapper"
                role="region"
                id={`${uid}-content-${i}`}
                aria-labelledby={`${uid}-trigger-${i}`}
                inert={!isOpen(i)}
              >
                <div class="oui-section__content">
                  <RenderNode value={section().props.content} />
                </div>
              </div>
            </div>
          )}
        </For>
      </div>
    </Show>
  );
};

export const SectionBlock = defineComponent({
  name: "SectionBlock",
  props: z.object({
    sections: z.array(SectionItem.ref),
    isFoldable: z.boolean().optional(),
  }),
  description:
    "Collapsible accordion sections. Auto-opens sections as they stream in. Use SectionItem for each section.",
  component: SectionBlockRenderer,
});
