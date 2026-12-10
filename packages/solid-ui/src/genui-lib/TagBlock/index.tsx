// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { For } from "solid-js";
import { asArray } from "../helpers";
import { TagBlockSchema } from "./schema";

export { TagBlockSchema } from "./schema";

export const TagBlock = defineComponent({
  name: "TagBlock",
  props: TagBlockSchema,
  description: "tags is an array of strings; optional size sm | md | lg",
  component: (p) => (
    <div class="oui-tag-block">
      <For each={asArray(p.props.tags) as string[]} keyed={false}>
        {(tag) => (
          <span class={["oui-tag", `oui-tag--${p.props.size ?? "md"}`, "oui-tag--neutral"]}>
            <span class="oui-tag__text">{String(tag())}</span>
          </span>
        )}
      </For>
    </div>
  ),
});
