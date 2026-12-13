import {
  defineComponent,
  RenderNode,
  useIsStreaming,
  type ComponentRenderProps,
  type SubComponentOf,
} from "openui-solid";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { z } from "zod/v4";
import { TabItemSchema } from "./schema.js";

export { TabItemSchema } from "./schema.js";

export const TabItem = defineComponent({
  name: "TabItem",
  props: TabItemSchema,
  description: "value is unique id, trigger is tab label, content is array of components",
  component: () => null,
});

type TabsRenderProps = ComponentRenderProps<{
  items: SubComponentOf<{ value: string; trigger: string; content: unknown[] }>[];
}>;

export const TabsRenderer = (p: TabsRenderProps) => {
  const uid = createUniqueId();
  const isStreaming = useIsStreaming();
  const items = createMemo(() =>
    (p.props.items ?? []).filter((item) => item?.props?.value != null),
  );

  // The tab the user picked wins over everything, as long as it still exists. Otherwise the tab
  // shown is `following`: the one the model is writing while the answer streams, and the first tab
  // once it is done, so a streamed answer ends up the same as the same answer rendered in one shot.
  // The pick is an index, as a streamed `value` may still grow after the user clicks its tab.
  const [picked, setPicked] = createSignal<number>();
  const [following, setFollowing] = createSignal(0);
  const active = createMemo(() => {
    const index = picked();
    return index !== undefined && index < items().length ? index : following();
  });

  // Tabs are written in order, so the tab being written is the last one; it changes when a tab is
  // added.
  const count = createMemo(() => items().length);
  let mounted = false;
  createEffect(
    () => [count(), isStreaming()] as const,
    ([tabs, streaming]) => {
      // The first pass has no earlier chunk to compare with, so it stays on the first tab.
      setFollowing(streaming && mounted ? Math.max(tabs - 1, 0) : 0);
      mounted = true;
    },
  );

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
                aria-selected={active() === i ? "true" : "false"}
                aria-controls={active() === i ? `${uid}-panel-${i}` : undefined}
                tabindex={active() === i ? "0" : "-1"}
                class={["oui-tabs__trigger", { "oui-tabs__trigger--active": active() === i }]}
                onClick={() => setPicked(i)}
              >
                {item().props.trigger}
              </button>
            )}
          </For>
        </div>
        <For each={items()} keyed={false}>
          {(item, i) => (
            <Show when={active() === i}>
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
