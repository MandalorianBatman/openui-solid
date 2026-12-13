// Shared chart shell: measures its width (so SVG text keeps a constant pixel size), renders a
// legend and a hover tooltip, and tracks which item is hovered. Charts draw into the SVG returned
// by `children`. The shell also owns what makes a chart usable without a mouse: the accessible
// name, a hidden data table, arrow-key stepping through the data points and touch taps.
import type { JSX } from "@solidjs/web";
import {
  createSignal,
  createUniqueId,
  For,
  onSettled,
  Show,
  untrack,
  type Accessor,
} from "solid-js";
import type { ChartTable } from "./utils/chartUtils.js";

/** The data table is cut to this many rows; the rest is summed up in a last line. */
const TABLE_ROWS = 20;
/** A tooltip opened by a touch tap closes after this long, as there is no pointer to leave. */
const TOUCH_TIP_MS = 3000;

/** A legend entry; `value` is shown after the label (the stacked bar's percentages). */
export type LegendItem = { label: string; color: string; value?: string };
export type TipRow = { color?: string; label: string; value: string };
/** What the tooltip shows for one data point. */
export type ChartTip = { title?: string; rows: TipRow[] };
/** Attributes for the element a chart draws into: its name, and keyboard stepping through `tips`. */
export type ChartA11y = {
  role: "group";
  "aria-roledescription": "chart";
  "aria-label": string;
  tabindex: 0 | undefined;
  "aria-describedby": string | undefined;
  onKeyDown: (e: KeyboardEvent) => void;
  onBlur: () => void;
};
export type ChartCtx = {
  width: Accessor<number>;
  /** The index passed to the last `point`, or -1 while nothing is hovered. */
  hover: Accessor<number>;
  /** Spread onto the chart's root element: `<svg {...ctx.a11y}>`. */
  a11y: ChartA11y;
  /** Shows the tooltip of data point `index` at the pointer (mouse move, or a touch tap). */
  point: (e: PointerEvent, index: number) => void;
  /** Hides the tooltip when the pointer leaves a data point. A touch tap keeps it for a moment. */
  leave: (e: PointerEvent) => void;
};

/** Where a pointer-driven tooltip sits, in the frame's coordinates; a keyboard one has none. */
type TipPlace = { x: number; y: number; flip: boolean };

/** One line for a screen reader: the point's title and its rows. */
const spoken = (tip: ChartTip) =>
  [tip.title, ...tip.rows.map((row) => `${row.label} ${row.value}`)].filter(Boolean).join(", ");

export function ChartFrame(props: {
  /** The chart's accessible name. */
  label: string;
  /** The chart's data as a table for assistive technology. */
  table: ChartTable;
  /** One tooltip per data point, by the index charts pass to `ctx.point`. */
  tips?: ChartTip[];
  legend?: LegendItem[];
  /** An extra class for the legend list. */
  legendClass?: string;
  class?: string;
  children: (ctx: ChartCtx) => JSX.Element;
}) {
  let el!: HTMLDivElement;
  const tipId = createUniqueId();
  const [width, setWidth] = createSignal(600);
  const [hover, setHover] = createSignal(-1);
  const [place, setPlace] = createSignal<TipPlace | null>(null);
  let touchTimer: ReturnType<typeof setTimeout> | undefined;

  onSettled(() => {
    const measure = () => setWidth(Math.round(el.clientWidth) || 600);
    measure();
    // Environments without layout (server rendering, jsdom) keep the measured width.
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  });

  onSettled(() => () => clearTimeout(touchTimer));

  const count = () => props.tips?.length ?? 0;
  const hide = () => {
    clearTimeout(touchTimer);
    setHover(-1);
    setPlace(null);
  };

  // Read from the current `tips`, so a tooltip held open while data streams stays up to date.
  const tip = () => (hover() >= 0 ? props.tips?.[hover()] : undefined);

  const announcement = () => {
    const pinned = place() ? undefined : tip();
    return pinned ? spoken(pinned) : "";
  };

  const tipStyle = () => {
    const at = place();
    return at ? { left: `${at.x}px`, top: `${at.y}px` } : undefined;
  };

  /** Shows data point `index`'s tooltip; `at` is the pointer, or null to pin it to the corner. */
  const show = (index: number, at: PointerEvent | null) => {
    if (!props.tips?.[index]) return;
    setHover(index);
    if (at) {
      const box = el.getBoundingClientRect();
      const x = at.clientX - box.left;
      setPlace({ x, y: at.clientY - box.top, flip: x > box.width / 2 });
    } else {
      setPlace(null);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const last = count() - 1;
    const steps: Record<string, number> = {
      ArrowRight: hover() + 1,
      ArrowDown: hover() + 1,
      ArrowLeft: hover() < 0 ? last : hover() - 1,
      ArrowUp: hover() < 0 ? last : hover() - 1,
      Home: 0,
      End: last,
    };
    if (e.key === "Escape") return hide();
    const next = steps[e.key];
    if (next === undefined || last < 0) return;
    e.preventDefault();
    show(Math.min(Math.max(next, 0), last), null);
  };

  const ctx: ChartCtx = {
    width,
    hover,
    a11y: {
      role: "group",
      "aria-roledescription": "chart",
      get "aria-label"() {
        return props.label;
      },
      get tabindex() {
        return count() > 0 ? 0 : undefined;
      },
      get "aria-describedby"() {
        return tip() ? tipId : undefined;
      },
      onKeyDown,
      onBlur: hide,
    },
    point(e, index) {
      show(index, e);
      clearTimeout(touchTimer);
      if (e.pointerType === "touch") touchTimer = setTimeout(hide, TOUCH_TIP_MS);
    },
    leave(e) {
      if (e.pointerType !== "touch") hide();
    },
  };

  const shownRows = () => props.table.rows.slice(0, TABLE_ROWS);
  const hiddenRows = () => Math.max(props.table.rows.length - TABLE_ROWS, 0);

  return (
    <div class={["oui-chart", props.class]} ref={el}>
      {untrack(() => props.children(ctx))}
      <Show when={(props.legend?.length ?? 0) > 0}>
        <ul class={["oui-chart__legend", props.legendClass]}>
          <For each={props.legend} keyed={false}>
            {(item) => (
              <li class="oui-chart__legend-item">
                <span class="oui-chart__swatch" style={{ background: item().color }} />
                {item().label}
                <Show when={item().value}>
                  <span class="oui-chart__legend-value">{item().value}</span>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
      {/* Screen readers do not announce a changing aria-describedby: say the pinned point. */}
      <div class="oui-visually-hidden" aria-live="polite">
        {announcement()}
      </div>
      <Show when={tip()}>
        {(t) => (
          <div
            id={tipId}
            class={[
              "oui-chart__tip",
              { "oui-chart__tip--flip": place()?.flip, "oui-chart__tip--pinned": !place() },
            ]}
            style={tipStyle()}
            role="tooltip"
          >
            <Show when={t().title}>
              <div class="oui-chart__tip-title">{t().title}</div>
            </Show>
            <For each={t().rows} keyed={false}>
              {(row) => (
                <div class="oui-chart__tip-row">
                  <Show when={row().color}>
                    <span class="oui-chart__swatch" style={{ background: row().color }} />
                  </Show>
                  <span class="oui-chart__tip-label">{row().label}</span>
                  <span class="oui-chart__tip-value">{row().value}</span>
                </div>
              )}
            </For>
          </div>
        )}
      </Show>
      <table class="oui-visually-hidden">
        <caption>{props.label}</caption>
        <thead>
          <tr>
            <For each={props.table.columns} keyed={false}>
              {(column) => <th scope="col">{column()}</th>}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={shownRows()} keyed={false}>
            {(row) => (
              <tr>
                <For each={row()} keyed={false}>
                  {(cell) => <td>{cell()}</td>}
                </For>
              </tr>
            )}
          </For>
          <Show when={hiddenRows() > 0}>
            <tr>
              <td colspan={props.table.columns.length}>and {hiddenRows()} more</td>
            </tr>
          </Show>
        </tbody>
      </table>
    </div>
  );
}
