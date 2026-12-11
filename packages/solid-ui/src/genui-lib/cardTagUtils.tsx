import type { JSX } from "@solidjs/web";
import type { SubComponentOf } from "openui-solid";
import type { z } from "zod/v4";
import { CardIcon } from "../components/_shared/cards/CardIcon";
import type { TagSchema } from "./Tag/schema";

type TagProps = z.infer<typeof TagSchema>;

/** Draws a `Tag` element ref (as used inside card blocks) at the small size. */
export function CardTag(props: { tag: SubComponentOf<TagProps> | undefined }): JSX.Element {
  return (
    <>
      {props.tag ? (
        <span class={["oui-card-tag", `oui-card-tag--${props.tag.props.variant ?? "neutral"}`]}>
          {props.tag.props.icon?.props?.name ? (
            <CardIcon name={props.tag.props.icon.props.name} size={12} />
          ) : null}
          {props.tag.props.text}
        </span>
      ) : null}
    </>
  );
}
