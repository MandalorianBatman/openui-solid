// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import type { JSX } from "@solidjs/web";
import { defineComponent } from "openui-solid";
import {
  MetricIndicatorInlineSchema,
  MetricIndicatorWithStrikethroughSchema,
  type MetricIndicatorTrend,
} from "./schema";

export * from "./schema";

interface MetricProps {
  value: string | undefined;
  subtext?: string;
  previousValue?: string;
  trend?: MetricIndicatorTrend;
}

/** One metric block; `inline` keeps the subtext on the value's line. */
function Metric(props: MetricProps & { inline: boolean }): JSX.Element {
  const subtext = () => (props.subtext ? <div class="oui-metric__subtext">{props.subtext}</div> : null);
  return (
    <div class={["oui-metric", { "oui-metric--inline": props.inline }]}>
      <div class="oui-metric__row">
        <div class="oui-metric__value">{props.value}</div>
        {!props.inline && props.previousValue ? (
          <div class="oui-metric__previous">{props.previousValue}</div>
        ) : null}
        {props.trend ? (
          <div
            class={[
              "oui-metric__trend",
              props.trend.direction === "up" ? "oui-metric__trend--up" : "oui-metric__trend--down",
            ]}
          >
            {props.trend.direction === "up" ? "+" : "-"}
            {props.trend.value}%
          </div>
        ) : null}
        {props.inline ? subtext() : null}
      </div>
      {props.inline ? null : subtext()}
    </div>
  );
}

export const MetricIndicatorWithStrikethrough = defineComponent({
  name: "MetricIndicatorWithStrikethrough",
  props: MetricIndicatorWithStrikethroughSchema,
  description:
    "Headline metric value with an optional struck-through previousValue, a +/- percentage trend, and subtext below.",
  component: (p) => (
    <Metric
      inline={false}
      value={p.props.value}
      subtext={p.props.subtext}
      previousValue={p.props.previousValue}
      trend={p.props.trend}
    />
  ),
});

export const MetricIndicatorInline = defineComponent({
  name: "MetricIndicatorInline",
  props: MetricIndicatorInlineSchema,
  description:
    "Headline metric value with an optional +/- percentage trend and subtext, all on one line.",
  component: (p) => (
    <Metric inline value={p.props.value} subtext={p.props.subtext} trend={p.props.trend} />
  ),
});
