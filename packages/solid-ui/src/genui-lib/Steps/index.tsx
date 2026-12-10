// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent, RenderNode } from "openui-solid";
import { For } from "solid-js";
import { z } from "zod/v4";
import { Markdown } from "../../shared/Markdown";
import { StepsItemSchema } from "./schema";

export { StepsItemSchema } from "./schema";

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
                {typeof item().props.details === "string" ? (
                  <Markdown text={item().props.details} />
                ) : (
                  <RenderNode value={item().props.details} />
                )}
              </div>
            </div>
          </li>
        )}
      </For>
    </ol>
  ),
});
