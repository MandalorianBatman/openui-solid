import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { Markdown } from "./Markdown.js";

export type TextBlockVariant =
  "text-subtext" | "highlight-text-number-subtext" | "text" | "highlight-text" | "highlight-number";

export interface TextBlockProps {
  primary: string | undefined;
  secondary?: string;
  variant?: TextBlockVariant;
  /** "number" switches the primary line to tabular figures. */
  type?: "text" | "number";
  size?: "xs" | "sm" | "md" | "lg";
  secondaryTone?: "positive" | "negative";
}

/** The text primitive of the card content: a primary line with an optional secondary line. */
export function TextBlock(props: TextBlockProps): JSX.Element {
  return (
    <div
      class={[
        "oui-text-block",
        `oui-text-block--${props.variant ?? "text"}`,
        `oui-text-block--size-${props.size ?? "sm"}`,
        { "oui-text-block--number": props.type === "number" },
      ]}
    >
      <Markdown inline class="oui-text-block__primary" text={props.primary} />
      <Show when={props.secondary}>
        <Markdown
          inline
          class={
            props.secondaryTone
              ? `oui-text-block__secondary oui-text-block__secondary--${props.secondaryTone}`
              : "oui-text-block__secondary"
          }
          text={props.secondary}
        />
      </Show>
    </div>
  );
}
