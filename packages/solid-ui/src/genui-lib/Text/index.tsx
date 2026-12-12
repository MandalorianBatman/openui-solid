import { defineComponent } from "openui-solid";
import { TextBlock } from "../../components/_shared/TextBlock.js";
import { TextSchema } from "./schema.js";

export * from "./schema.js";

export function getMetricSubtextTone(
  subtextVariant: "text" | "number" | "metric" | undefined,
  subtext?: string,
): "positive" | "negative" | undefined {
  if (subtextVariant !== "metric" || !subtext) return undefined;
  if (subtext.startsWith("+")) return "positive";
  if (subtext.startsWith("-")) return "negative";
  return undefined;
}

export const Text = defineComponent({
  name: "Text",
  props: TextSchema,
  description:
    "Plain text line with optional subtext. variant 'number' uses tabular number styling; subtextVariant 'metric' colors a leading +/- subtext green/red.",
  component: (p) => (
    <TextBlock
      variant={p.props.subtext ? "text-subtext" : "text"}
      primary={p.props.value}
      secondary={p.props.subtext}
      type={p.props.variant}
      size={p.props.size}
      secondaryTone={getMetricSubtextTone(p.props.subtextVariant, p.props.subtext)}
    />
  ),
});
