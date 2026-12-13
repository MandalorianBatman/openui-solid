import type { JSX } from "@solidjs/web";
import { useIsQueryLoading } from "openui-solid";
import { Show } from "solid-js";

/**
 * Draws a chart once it has data. Until then, while a Query is still loading, it holds the chart's
 * place with a skeleton; with nothing to wait for it draws nothing.
 */
export function ChartGate(props: { ready: boolean; children: JSX.Element }) {
  const isQueryLoading = useIsQueryLoading();
  return (
    <Show
      when={props.ready}
      fallback={
        <Show when={isQueryLoading()}>
          <div class="oui-chart oui-chart--skeleton" role="status" aria-busy="true">
            <span class="oui-visually-hidden">Loading chart</span>
          </div>
        </Show>
      }
    >
      {props.children}
    </Show>
  );
}
