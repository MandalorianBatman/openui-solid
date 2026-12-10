// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  RenderNode,
  useIsStreaming,
  type ComponentRenderProps,
  type SubComponentOf,
} from "openui-solid";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { z } from "zod/v4";
import { TabItemSchema } from "./schema";

export { TabItemSchema } from "./schema";

export const TabItem = defineComponent({
  name: "TabItem",
  props: TabItemSchema,
  description: "value is unique id, trigger is tab label, content is array of components",
  component: () => null,
});

type TabsRenderProps = ComponentRenderProps<{
  items: SubComponentOf<{ value: string; trigger: string; content: unknown[] }>[];
}>;

/** Shared renderer: also usable by a chat library's Tabs variant (wider content union). */
export const TabsRenderer = (p: TabsRenderProps) => {
  const uid = createUniqueId();
  const isStreaming = useIsStreaming();
  const items = createMemo(() => (p.props.items ?? []).filter((item) => item?.props?.value != null));

  // The tab the user picked, or the one the model is writing into while it streams.
  const [picked, setPicked] = createSignal<string>();
  const active = createMemo(() => picked() ?? items()[0]?.props.value);
  let userHasInteracted = false;
  let prevSizes: Record<string, number> | null = null;

  // Follow the tab that grew since the last chunk, only while streaming. The first pass has no
  // baseline (every tab "grew" from nothing), and after the stream a Query resolving inside
  // another tab must not steal focus.
  createEffect(
    () => {
      const sizes: Record<string, number> = {};
      for (const item of items()) {
        sizes[item.props.value] = JSON.stringify(item.props.content ?? []).length;
      }
      return { sizes, streaming: isStreaming() };
    },
    ({ sizes, streaming }) => {
      const baseline = prevSizes;
      prevSizes = sizes;
      if (userHasInteracted || !baseline || !streaming) return;
      let candidate: string | null = null;
      for (const [value, size] of Object.entries(sizes)) {
        if (size > (baseline[value] ?? 0)) candidate = value;
      }
      if (candidate) setPicked(candidate);
    },
  );

  const select = (value: string) => {
    userHasInteracted = true;
    setPicked(value);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const tabs = Array.from(
      (e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    );
    const at = tabs.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    let next = -1;
    if (e.key === "ArrowRight") next = (at + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (at - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    tabs[next]!.focus();
    tabs[next]!.click();
  };

  return (
    <Show when={items().length > 0}>
      <div class="oui-tabs">
        <div class="oui-tabs__list" role="tablist" onKeyDown={onKeyDown}>
          <For each={items()} keyed={false}>
            {(item, i) => (
              <button
                type="button"
                role="tab"
                id={`${uid}-tab-${i}`}
                aria-selected={active() === item().props.value ? "true" : "false"}
                aria-controls={`${uid}-panel-${i}`}
                tabindex={active() === item().props.value ? "0" : "-1"}
                class={[
                  "oui-tabs__trigger",
                  { "oui-tabs__trigger--active": active() === item().props.value },
                ]}
                onClick={() => select(item().props.value)}
              >
                {item().props.trigger}
              </button>
            )}
          </For>
        </div>
        <For each={items()} keyed={false}>
          {(item, i) => (
            <Show when={active() === item().props.value}>
              <div
                class="oui-tabs__panel"
                role="tabpanel"
                id={`${uid}-panel-${i}`}
                aria-labelledby={`${uid}-tab-${i}`}
                tabindex="0"
              >
                <RenderNode value={item().props.content} />
              </div>
            </Show>
          )}
        </For>
      </div>
    </Show>
  );
};

export const Tabs = defineComponent({
  name: "Tabs",
  props: z.object({
    items: z.array(TabItem.ref),
  }),
  description: "Tabbed container",
  component: TabsRenderer,
});
