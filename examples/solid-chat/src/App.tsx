import { BuiltinActionType, Renderer, type ActionEvent } from "openui-solid";
import { openuiLibrary } from "openui-solid-ui";
import { createSignal, For, onSettled, Show, type Accessor } from "solid-js";
import { acknowledgement, sampleFor, SAMPLES, type Sample } from "./samples";
import { live, replay, type ChatMessage } from "./stream";
import { tools } from "./tools";

type Mode = "replay" | "live";

interface Turn {
  id: number;
  prompt: string;
  /** The model's OpenUI Lang so far. */
  text: Accessor<string>;
  streaming: Accessor<boolean>;
  error: Accessor<string | null>;
  source: Mode;
  /** The live model that answered, for the source panel. */
  model: string;
}

let nextId = 0;

export function App() {
  const [turns, setTurns] = createSignal<Turn[]>([]);
  const [mode, setMode] = createSignal<Mode>("replay");
  const [speed, setSpeed] = createSignal(220);
  const [showSource, setShowSource] = createSignal(true);
  const [theme, setTheme] = createSignal<"light" | "dark">(
    window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  );
  const [draft, setDraft] = createSignal("");
  // Which model Live mode streams from (configured on the server, see server/chatApi.ts).
  const [liveModel, setLiveModel] = createSignal("Claude");
  const [busy, setBusy] = createSignal(false);
  let controller: AbortController | null = null;
  let scroller: HTMLElement | undefined;

  onSettled(() => {
    document.documentElement.dataset.theme = theme();
    fetch("/api/info")
      .then((r) => r.json() as Promise<{ provider: string; model: string }>)
      .then((info) => setLiveModel(info.provider === "Claude" ? "Claude" : info.model))
      .catch(() => {});
  });

  const toggleTheme = () => {
    const next = theme() === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
  };

  const history = (): ChatMessage[] =>
    turns().flatMap((t) => [
      { role: "user" as const, content: t.prompt },
      ...(t.text() ? [{ role: "assistant" as const, content: t.text() }] : []),
    ]);

  /** Ask: stream an answer (recorded or live) into a new turn. */
  async function ask(prompt: string, recorded?: string) {
    if (busy() || !prompt.trim()) return;
    const [text, setText] = createSignal("");
    const [streaming, setStreaming] = createSignal(true);
    const [error, setError] = createSignal<string | null>(null);
    const source = mode();
    const turn: Turn = { id: ++nextId, prompt, text, streaming, error, source, model: liveModel() };
    const messages = [...history(), { role: "user" as const, content: prompt }];
    setTurns((all) => [...all, turn]);
    setDraft("");
    setBusy(true);
    controller = new AbortController();
    queueMicrotask(() => scroller?.scrollTo({ top: scroller.scrollHeight, behavior: "smooth" }));

    try {
      const chunks =
        source === "live"
          ? live(messages, controller.signal)
          : replay(recorded ?? sampleFor(prompt).answer, controller.signal, speed);
      for await (const chunk of chunks) setText((t) => t + chunk);
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStreaming(false);
      setBusy(false);
      controller = null;
    }
  }

  const stop = () => controller?.abort();

  /** A component ran an action: open a link, or answer as the user (with the form's values). */
  function onAction(event: ActionEvent) {
    if (event.type === BuiltinActionType.OpenUrl) {
      const url = String(event.params.url ?? "");
      if (/^https?:\/\//.test(url)) window.open(url, "_blank", "noopener");
      return;
    }
    if (event.type !== BuiltinActionType.ContinueConversation) return;
    const message = event.humanFriendlyMessage;
    if (mode() === "replay") return void ask(message, acknowledgement(message, event.formState));
    const context =
      event.formState && Object.keys(event.formState).length
        ? `\n\n[Current UI state: ${JSON.stringify(event.formState)}]`
        : "";
    void ask(message + context);
  }

  const pick = (sample: Sample) => void ask(sample.prompt, sample.answer);

  return (
    <div class="app">
      <header class="app__header">
        <div class="brand">
          <span class="brand__mark" aria-hidden="true" />
          <span class="brand__name">OpenUI</span>
          <span class="brand__x">×</span>
          <span class="brand__name">Solid</span>
        </div>
        <div class="toolbar">
          <div class="segmented" role="radiogroup" aria-label="Answer source">
            <button
              type="button"
              role="radio"
              aria-checked={mode() === "replay" ? "true" : "false"}
              class={{ active: mode() === "replay" }}
              onClick={() => setMode("replay")}
            >
              Replay
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={mode() === "live" ? "true" : "false"}
              class={{ active: mode() === "live" }}
              onClick={() => setMode("live")}
            >
              Live · {liveModel()}
            </button>
          </div>
          <Show when={mode() === "replay"}>
            <label class="speed">
              <span>Speed</span>
              <input
                type="range"
                min="40"
                max="1200"
                step="20"
                value={speed()}
                onInput={(e) => setSpeed(Number(e.currentTarget.value))}
              />
            </label>
          </Show>
          <label class="switch">
            <input
              type="checkbox"
              checked={showSource()}
              onChange={(e) => setShowSource(e.currentTarget.checked)}
            />
            <span>OpenUI Lang</span>
          </label>
          <button
            type="button"
            class="icon-button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
          >
            {theme() === "dark" ? "☀" : "☾"}
          </button>
        </div>
      </header>

      <main class="app__main" ref={(el) => (scroller = el)}>
        <Show
          when={turns().length > 0}
          fallback={
            <section class="welcome">
              <h1>Answers that are interfaces.</h1>
              <p>
                The model writes OpenUI Lang; <code>openui-solid</code> draws it as native Solid
                components while it streams. Pick a prompt, or switch to <strong>Live</strong> and
                ask anything.
              </p>
              <div class="samples">
                <For each={SAMPLES}>
                  {(sample) => (
                    <button type="button" class="sample" onClick={() => pick(sample)}>
                      <span class="sample__prompt">{sample.prompt}</span>
                      <span class="sample__hint">{sample.hint}</span>
                    </button>
                  )}
                </For>
              </div>
            </section>
          }
        >
          <For each={turns()}>
            {(turn) => (
              <article class="turn">
                <div class="bubble">{turn.prompt}</div>
                <div class={["answer", { "answer--with-source": showSource() }]}>
                  <div class="answer__ui" data-theme={theme()}>
                    <Show when={turn.error()}>
                      {(message) => <div class="error">{message()}</div>}
                    </Show>
                    <Renderer
                      response={turn.text()}
                      isStreaming={turn.streaming()}
                      library={openuiLibrary}
                      toolProvider={tools}
                      onAction={onAction}
                    />
                    <Show when={turn.streaming() && !turn.text()}>
                      <div class="thinking" aria-label="Waiting for the first chunk">
                        <span />
                        <span />
                        <span />
                      </div>
                    </Show>
                  </div>
                  <Show when={showSource()}>
                    <aside class="answer__source" aria-label="Streamed OpenUI Lang">
                      <div class="answer__source-head">
                        <span>OpenUI Lang</span>
                        <span>
                          {turn.text().length} chars
                          {turn.streaming() ? " · streaming" : ""}
                          {turn.source === "live" ? ` · ${turn.model}` : " · replay"}
                        </span>
                      </div>
                      <pre>
                        {turn.text()}
                        <Show when={turn.streaming()}>
                          <span class="caret" />
                        </Show>
                      </pre>
                    </aside>
                  </Show>
                </div>
              </article>
            )}
          </For>
        </Show>
      </main>

      <form
        class="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft());
        }}
      >
        <textarea
          rows="1"
          placeholder={
            mode() === "live"
              ? `Ask ${liveModel()} for anything: a dashboard, a form, a comparison…`
              : "Replay mode plays recorded answers; switch to Live for your own prompts"
          }
          value={draft()}
          onInput={(e) => setDraft(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void ask(draft());
            }
          }}
        />
        <Show
          when={busy()}
          fallback={
            <button type="submit" class="send" disabled={!draft().trim()}>
              Send
            </button>
          }
        >
          <button type="button" class="send send--stop" onClick={stop}>
            Stop
          </button>
        </Show>
      </form>
    </div>
  );
}
