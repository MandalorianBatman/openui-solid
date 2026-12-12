import type { JSX } from "@solidjs/web";
import type { SubComponentOf } from "openui-solid";
import { Show } from "solid-js";
import type { z } from "zod/v4";
import { CardIcon } from "../components/_shared/cards/CardIcon.js";
import type { TagSchema } from "./Tag/schema.js";

type TagProps = z.infer<typeof TagSchema>;

/** Draws a `Tag` element ref (as used inside card blocks) at the small size. */
export function CardTag(props: { tag: SubComponentOf<TagProps> | undefined }): JSX.Element {
  return (
    <Show when={props.tag}>
      {(tag) => (
        <span class={["oui-card-tag", `oui-card-tag--${tag().props.variant ?? "neutral"}`]}>
          <Show when={tag().props.icon?.props?.name}>
            {(name) => <CardIcon name={name()} size={12} />}
          </Show>
          {tag().props.text}
        </span>
      )}
    </Show>
  );
}
