// The top bar: brand, Replay / Live switch, replay speed, source-panel toggle and theme button.
import { Show } from "solid-js";
import type { Theme } from "./theme";
import type { Mode } from "./turn";

export function Header(props: {
  mode: Mode;
  onMode: (mode: Mode) => void;
  liveModel: string;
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
            title="A real model answers: needs an API key in .env"
            onClick={() => props.onMode("live")}
          >
            Live<span class="segmented__model"> · {props.liveModel}</span>
          </button>
        </div>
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
