// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { TextBlock } from "../../shared/TextBlock";
import { getMetricSubtextTone } from "../Text";
import { BoldTextSchema } from "./schema";

export * from "./schema";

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
