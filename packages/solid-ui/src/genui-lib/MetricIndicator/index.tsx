import type { JSX } from "@solidjs/web";
import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import {
  MetricIndicatorInlineSchema,
  MetricIndicatorWithStrikethroughSchema,
  type MetricIndicatorTrend,
} from "./schema.js";

export * from "./schema.js";

interface MetricProps {
  value: string | undefined;
  subtext?: string;
  previousValue?: string;
  trend?: MetricIndicatorTrend;
}

/** One metric block; `inline` keeps the subtext on the value's line. */
function Metric(props: MetricProps & { inline: boolean }): JSX.Element {
  // Rendered in one of two places depending on `inline`; `<Show>` keeps the element in place
  // while the subtext streams in.
  const subtext = () => (
    <Show when={props.subtext}>
      <div class="oui-metric__subtext">{props.subtext}</div>
    </Show>
  );
  return (
    <div class={["oui-metric", { "oui-metric--inline": props.inline }]}>
      <div class="oui-metric__row">
        <div class="oui-metric__value">{props.value}</div>
        <Show when={!props.inline && props.previousValue}>
          <div class="oui-metric__previous">{props.previousValue}</div>
        </Show>
        <Show when={props.trend}>
          {(trend) => (
            <div
              class={[
                "oui-metric__trend",
                trend().direction === "up" ? "oui-metric__trend--up" : "oui-metric__trend--down",
              ]}
            >
              {trend().direction === "up" ? "+" : "-"}
              {trend().value}%
            </div>
          )}
        </Show>
        <Show when={props.inline}>{subtext()}</Show>
      </div>
      <Show when={!props.inline}>{subtext()}</Show>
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
