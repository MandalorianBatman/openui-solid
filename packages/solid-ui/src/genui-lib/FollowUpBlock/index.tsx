import {
  defineComponent,
  useIsStreaming,
  useTriggerAction,
  type ComponentRenderProps,
  type SubComponentOf,
} from "openui-solid";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { z } from "zod/v4";
import { FollowUpItem } from "../FollowUpItem/index.js";

type FollowUpBlockRenderProps = ComponentRenderProps<{
  items: SubComponentOf<{ text: string }>[];
}>;

const FollowUpBlockRenderer = (p: FollowUpBlockRenderProps) => {
  const headingId = createUniqueId();
  const triggerAction = useTriggerAction();
  const isStreaming = useIsStreaming();
  const items = createMemo(() => p.props.items ?? []);

  return (
    <Show when={items().length > 0}>
      <div class="oui-follow-up" role="group" aria-labelledby={headingId}>
        <div class="oui-follow-up__header" id={headingId}>
          Related Queries
        </div>
        <For each={items()} keyed={false}>
          {(item) => {
            const text = () => String(item()?.props?.text ?? "");
            return (
              <button
                type="button"
                class="oui-follow-up__item"
                disabled={isStreaming()}
                onClick={() => triggerAction(text())}
              >
                {text()}
              </button>
            );
          }}
        </For>
      </div>
    </Show>
  );
};

export const FollowUpBlock = defineComponent({
  name: "FollowUpBlock",
  props: z.object({
    items: z.array(FollowUpItem.ref),
  }),
  description: "List of clickable follow-up suggestions placed at the end of a response",
  component: FollowUpBlockRenderer,
});
