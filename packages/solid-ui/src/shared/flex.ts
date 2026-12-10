import type { JSX } from "@solidjs/web";

const gap: Record<string, string> = {
  none: "0",
  xs: "var(--openui-space-xs)",
  s: "var(--openui-space-s)",
  m: "var(--openui-space-m)",
  l: "var(--openui-space-l)",
  xl: "var(--openui-space-xl)",
  "2xl": "var(--openui-space-2xl)",
};

const align: Record<string, string> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  stretch: "stretch",
  baseline: "baseline",
};

const justify: Record<string, string> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  between: "space-between",
  around: "space-around",
  evenly: "space-evenly",
};

export interface FlexProps {
  direction?: "row" | "column";
  gap?: string;
  align?: string;
  justify?: string;
  wrap?: boolean;
}

/** The inline flex style of Stack and Card, read inside JSX so it follows streamed props. */
export function flexStyle(props: FlexProps, defaults: { align?: string } = {}): JSX.CSSProperties {
  // A wrapping row spreads its last line with "between": start keeps columns even instead.
  const j = props.wrap && props.justify === "between" ? "start" : props.justify;
  return {
    display: "flex",
    "flex-direction": props.direction ?? "column",
    gap: gap[props.gap ?? "m"] ?? gap["m"],
    "align-items": align[props.align ?? defaults.align ?? ""],
    "justify-content": justify[j ?? ""],
    "flex-wrap": props.wrap ? "wrap" : undefined,
  };
}
