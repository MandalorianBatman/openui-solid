// The message box: Enter sends, Shift+Enter adds a line, Stop replaces Send while an answer streams.
import { createEffect, createSignal, Show } from "solid-js";
import { isNarrow } from "./media";
import type { Mode } from "./turn";

export function Composer(props: {
  mode: Mode;
  liveModel: string;
  /** The Live-mode hint on wide screens, given the model's name. */
  livePlaceholder: (model: string) => string;
  busy: boolean;
  onSend: (prompt: string) => void;
  onStop: () => void;
}) {
  const [draft, setDraft] = createSignal("");
  let field: HTMLTextAreaElement | undefined;

  // `field-sizing: content` (see app.css) grows the box; other browsers get the same by hand.
  const sizesItself = CSS.supports("field-sizing", "content");
  createEffect(draft, () => {
    if (sizesItself || !field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  });

  const placeholder = () => {
    if (props.mode === "live") {
      return isNarrow() ? `Ask ${props.liveModel}…` : props.livePlaceholder(props.liveModel);
    }
    return isNarrow()
      ? "Replay plays recorded answers"
      : "Replay mode plays recorded answers; switch to Live for your own prompts";
  };

  function send() {
    const prompt = draft().trim();
    if (props.busy || !prompt) return;
    props.onSend(prompt);
    setDraft("");
  }

  return (
    <form
      class="composer"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label class="sr-only" for="prompt">
        Message
      </label>
      <textarea
        id="prompt"
        rows="1"
        ref={field}
        placeholder={placeholder()}
        value={draft()}
        onInput={(event) => setDraft(event.currentTarget.value)}
        onKeyDown={(event) => {
          // Enter that confirms an IME candidate must not send.
          if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
          event.preventDefault();
          send();
        }}
      />
      {/* One button for both jobs, so keyboard focus stays on it when Send becomes Stop. */}
      <button
        type={props.busy ? "button" : "submit"}
        class={["send", { "send--stop": props.busy }]}
        disabled={!props.busy && !draft().trim()}
        onClick={() => {
          if (!props.busy) return;
          props.onStop();
          field?.focus(); // Send is disabled again (empty draft): leave focus somewhere useful
        }}
      >
        {props.busy ? "Stop" : "Send"}
      </button>
      <Show when={props.busy}>
        <p class="composer__hint" role="status">
          Answering… press Stop to send something else.
        </p>
      </Show>
    </form>
  );
}
