import type { JSX } from "@solidjs/web";

export interface TagPillProps {
  text: string;
  size?: "sm" | "md" | "lg";
  variant?: "neutral" | "info" | "success" | "warning" | "danger";
  /** Drawn before the text, such as an icon. */
  children?: JSX.Element;
}

/** The pill shared by Tag and TagBlock. */
export function TagPill(props: TagPillProps): JSX.Element {
  return (
    <span
      class={[
        "oui-tag",
        `oui-tag--${props.size ?? "md"}`,
        `oui-tag--${props.variant ?? "neutral"}`,
      ]}
    >
      {props.children}
      <span class="oui-tag__text">{props.text}</span>
    </span>
  );
}
