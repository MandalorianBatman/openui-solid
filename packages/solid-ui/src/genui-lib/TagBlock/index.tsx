import { defineComponent } from "openui-solid";
import { For } from "solid-js";
import { TagPill } from "../../components/Tag/Tag.js";
import { asArray } from "../helpers.js";
import { TagBlockSchema } from "./schema.js";

export * from "./schema.js";

export const TagBlock = defineComponent({
  name: "TagBlock",
  props: TagBlockSchema,
  description: "tags is an array of strings; optional size sm | md | lg",
  component: (p) => (
    <div class="oui-tag-block">
      <For each={asArray(p.props.tags) as string[]} keyed={false}>
        {(tag) => <TagPill text={String(tag())} size={p.props.size} />}
      </For>
    </div>
  ),
});
