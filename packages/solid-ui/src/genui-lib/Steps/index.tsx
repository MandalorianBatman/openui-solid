import { defineComponent, RenderNode } from "openui-solid";
import { For, Show } from "solid-js";
import { z } from "zod/v4";
import { Markdown } from "../../components/_shared/Markdown.js";
import { StepsItemSchema } from "./schema.js";

export { StepsItemSchema } from "./schema.js";

export const StepsItem = defineComponent({
  name: "StepsItem",
  props: StepsItemSchema,
  description: "title and details text for one step",
  component: () => null,
});

export const Steps = defineComponent({
  name: "Steps",
  props: z.object({
    items: z.array(StepsItem.ref),
  }),
  description: "Step-by-step guide",
  component: (p) => (
    <ol class="oui-steps">
      <For each={p.props.items ?? []} keyed={false}>
        {(item, i) => (
          <li class="oui-steps__item">
            <span class="oui-steps__number" aria-hidden="true">
              {i + 1}
            </span>
            <div class="oui-steps__body">
              <div class="oui-steps__title">{item().props.title}</div>
              <div class="oui-steps__details">
                <Show
                  when={typeof item().props.details === "string"}
                  fallback={<RenderNode value={item().props.details} />}
                >
                  <Markdown text={item().props.details} />
                </Show>
              </div>
            </div>
          </li>
        )}
      </For>
    </ol>
  ),
});
