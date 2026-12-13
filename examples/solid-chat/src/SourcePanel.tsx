// The streamed OpenUI Lang beside (or, on narrow screens, under) the answer, with a stream read-out.
import { createEffect, createSignal, Show } from "solid-js";
import { isWide } from "./media";
import type { Turn } from "./turn";

/** `issues`: how many problems the renderer found in the finished answer. */
export function SourcePanel(props: { turn: Turn; issues: number }) {
  let code: HTMLPreElement | undefined;

  // A clock for the elapsed time while waiting between chunks.
  const [now, setNow] = createSignal(performance.now());
  createEffect(
    () => props.turn.streaming,
    (streaming) => {
      if (!streaming) return;
      const timer = setInterval(() => setNow(performance.now()), 200);
      return () => clearInterval(timer);
    },
  );

  // Keep the newest lines (and the caret) in view.
  createEffect(
    () => props.turn.text,
    () => {
      if (code) code.scrollTop = code.scrollHeight;
    },
  );

  const seconds = () => ((props.turn.endedAt ?? now()) - props.turn.startedAt) / 1000;
  const rate = () => (seconds() > 0.3 ? Math.round(props.turn.text.length / seconds()) : 0);

  return (
    <details class="answer__source" open={isWide()}>
      <summary class="answer__source-head">
        <span>OpenUI Lang</span>
        <span>
          {props.turn.text.length} chars · {seconds().toFixed(1)} s · {rate()} chars/s
          <Show when={props.turn.streaming}> · streaming</Show>
          <Show when={props.issues > 0}>
            <span class="issues" title="Reported by Renderer's onError after the answer finished">
              {" "}
              · {props.issues} {props.issues === 1 ? "issue" : "issues"}
            </span>
          </Show>
          <Show when={props.turn.stoppedAt !== null}>
            <strong class="stopped"> · stopped at {props.turn.stoppedAt}</strong>
          </Show>
          {props.turn.source === "live" ? ` · ${props.turn.model}` : " · replay"}
        </span>
      </summary>
      <pre ref={code}>
        {props.turn.text}
        <Show when={props.turn.streaming}>
          <span class="caret" />
        </Show>
      </pre>
    </details>
  );
}
