import { defineComponent } from "openui-solid";
import { TextBlock } from "../../components/_shared/TextBlock.js";
import { getMetricSubtextTone } from "../Text/index.js";
import { BoldTextSchema } from "./schema.js";

export * from "./schema.js";

export const BoldText = defineComponent({
  name: "BoldText",
  props: BoldTextSchema,
  description:
    "Emphasized (bold) text line with optional subtext. variant 'number' uses tabular number styling; subtextVariant 'metric' colors a leading +/- subtext green/red.",
  component: (p) => (
    <TextBlock
      variant={
        p.props.subtext
          ? "highlight-text-number-subtext"
          : p.props.variant === "number"
            ? "highlight-number"
            : "highlight-text"
      }
      primary={p.props.value}
      secondary={p.props.subtext}
      type={p.props.variant}
      size={p.props.size}
      secondaryTone={getMetricSubtextTone(p.props.subtextVariant, p.props.subtext)}
    />
  ),
});
