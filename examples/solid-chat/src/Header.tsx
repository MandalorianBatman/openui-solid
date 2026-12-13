// The top bar: brand, Replay / Live switch, live model picker, replay speed, source-panel toggle
// and theme button.
import { For, Show } from "solid-js";
import type { Theme } from "./theme";
import type { Mode } from "./turn";

export function Header(props: {
  mode: Mode;
  onMode: (mode: Mode) => void;
  liveModel: string;
  /** False when the server has no model credentials: Live mode is then off. */
  liveAvailable: boolean;
  /** The models the server lets the page pick from (empty when there is no choice). */
  models: string[];
  onLiveModel: (model: string) => void;
  busy: boolean;
  speed: number;
  onSpeed: (charsPerSecond: number) => void;
  showSource: boolean;
  onShowSource: (show: boolean) => void;
  theme: Theme;
  onToggleTheme: () => void;
}) {
  return (
    <header class="app__header">
      <div class="brand">
        <span class="brand__mark" aria-hidden="true" />
        <span class="brand__name">OpenUI</span>
        <span class="brand__x">×</span>
        <span class="brand__name">Solid</span>
      </div>
      <div class="toolbar">
        <div class="segmented" role="group" aria-label="Answer source">
          <button
            type="button"
            aria-pressed={props.mode === "replay" ? "true" : "false"}
            title="Recorded answers: no API key needed"
            onClick={() => props.onMode("replay")}
          >
            Replay
          </button>
          <button
            type="button"
            aria-pressed={props.mode === "live" ? "true" : "false"}
            title={
              props.liveAvailable
                ? "A real model answers: needs an API key in .env"
                : "Off: this server has no model API key"
            }
            disabled={!props.liveAvailable}
            onClick={() => props.onMode("live")}
          >
            Live
            <Show when={props.liveAvailable}>
              <span class="segmented__model"> · {props.liveModel}</span>
            </Show>
          </button>
        </div>
        <Show when={props.mode === "live" && props.models.length > 1}>
          <label class="model-pick">
            <span>Model</span>
            <select
              value={props.liveModel}
              disabled={props.busy}
              onChange={(event) => props.onLiveModel(event.currentTarget.value)}
            >
              <For each={props.models}>{(model) => <option value={model}>{model}</option>}</For>
            </select>
          </label>
        </Show>
        <Show when={props.mode === "replay"}>
          <label class="speed">
            <span>Speed</span>
            <input
              type="range"
              min="40"
              max="1200"
              step="20"
              value={props.speed}
              onInput={(event) => props.onSpeed(Number(event.currentTarget.value))}
            />
          </label>
        </Show>
        <label class="switch">
          <input
            type="checkbox"
            checked={props.showSource}
            onChange={(event) => props.onShowSource(event.currentTarget.checked)}
          />
          <span>OpenUI Lang</span>
        </label>
        <button
          type="button"
          class="icon-button"
          onClick={props.onToggleTheme}
          aria-label="Dark mode"
          aria-pressed={props.theme === "dark" ? "true" : "false"}
        >
          {props.theme === "dark" ? "☀" : "☾"}
        </button>
      </div>
    </header>
  );
}
