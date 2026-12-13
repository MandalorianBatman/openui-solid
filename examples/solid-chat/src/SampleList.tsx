// The recorded sample prompts: a card grid on the welcome screen, a compact row once chatting.
import { For, Show } from "solid-js";
import type { Sample } from "./samples";

export function SampleList(props: {
  samples: Sample[];
  compact?: boolean;
  disabled?: boolean;
  onPick: (sample: Sample) => void;
}) {
  return (
    <div class={["samples", { "samples--compact": props.compact }]}>
      <For each={props.samples}>
        {(sample) => (
          <button
            type="button"
            class="sample"
            disabled={props.disabled}
            title={
              props.compact
                ? `${sample.hint}${sample.library === "chat" ? " (chat library)" : ""}`
                : undefined
            }
            onClick={() => props.onPick(sample)}
          >
            <span class="sample__prompt">
              {sample.prompt}
              <Show when={sample.library === "chat"}>
                <span class="sample__tag">chat library</span>
              </Show>
            </span>
            <Show when={!props.compact}>
              <span class="sample__hint">{sample.hint}</span>
            </Show>
          </button>
        )}
      </For>
    </div>
  );
}
