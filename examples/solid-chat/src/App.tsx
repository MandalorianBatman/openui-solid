// The chat page: owns the conversation state and the send / stop flow. The pieces live beside it.
// What changes between editions of the page (samples, first screen, prompt hint) comes in as
// `edition`; src/showcase.tsx is this demo's.
import { BuiltinActionType, type ActionEvent } from "openui-solid";
import "openui-solid-ui/styles.css";
import { createSignal, createStore, For, onSettled, Show } from "solid-js";
import "./app.css";
import { ChatTurn } from "./ChatTurn";
import { Composer } from "./Composer";
import type { Edition } from "./edition";
import { createFollowScroll } from "./followScroll";
import { frameBatch } from "./frameBatch";
import { Header } from "./Header";
import type { LibraryName } from "./libraries";
import { SampleList } from "./SampleList";
import { acknowledgement, sampleFor, type Sample } from "./samples";
import { live, replay, type ChatMessage } from "./stream";
import { createTheme } from "./theme";
import type { Mode, Turn } from "./turn";
import { Welcome } from "./Welcome";

let nextId = 0;

/** GET /api/info: the live model, or no provider when the server has no credentials. */
type ServerInfo = { provider: null } | { provider: string; model: string; models?: string[] };

export function App(props: { edition: Edition }) {
  const [turns, setTurns] = createSignal<Turn[]>([]);
  const [mode, setMode] = createSignal<Mode>("replay");
  const [speed, setSpeed] = createSignal(180);
  const [showSource, setShowSource] = createSignal(true);
  // Which model Live mode streams from (configured on the server, see server/chatApi.ts), the
  // others the server lets the page pick, and whether the server named a provider: Live stays off
  // until /api/info says so, and when it cannot be read.
  const [liveModel, setLiveModel] = createSignal("Claude");
  const [models, setModels] = createSignal<string[]>([]);
  const [liveAvailable, setLiveAvailable] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const { theme, toggle: toggleTheme } = createTheme();
  const follow = createFollowScroll();
  let controller: AbortController | null = null;

  onSettled(() => {
    fetch("/api/info")
      .then((r) => {
        if (!r.ok) throw new Error(`/api/info answered ${r.status}`);
        return r.json() as Promise<ServerInfo>;
      })
      .then((info) => {
        if (typeof info.provider !== "string") return;
        setLiveAvailable(true);
        if (info.models && info.models.length > 1) {
          setModels(info.models);
          setLiveModel(info.models.includes(info.model) ? info.model : info.models[0]!);
        } else setLiveModel(info.provider === "Claude" ? "Claude" : info.model);
      })
      .catch((error: unknown) =>
        console.warn("Live mode is off: /api/info could not be read.", error),
      );
  });

  const history = (): ChatMessage[] =>
    turns().flatMap((t) => [
      { role: "user" as const, content: t.prompt },
      ...(t.text ? [{ role: "assistant" as const, content: t.text }] : []),
    ]);

  /** Ask: stream an answer (recorded or live) into a new turn. */
  async function ask(prompt: string, recorded?: Pick<Sample, "answer" | "library">) {
    if (busy() || !prompt.trim()) return;
    const source = mode();
    // Live answers follow the standard prompt (src/prompt.ts); recordings name their own library.
    const recording =
      source === "replay" ? (recorded ?? sampleFor(props.edition.samples, prompt)) : undefined;
    const library: LibraryName = recording?.library ?? "standard";
    const model = liveModel();
    const [turn, setTurn] = createStore<Turn>({
      id: ++nextId,
      prompt,
      source,
      library,
      model,
      startedAt: performance.now(),
      text: "",
      streaming: true,
      error: null,
      status: null,
      endedAt: null,
      stoppedAt: null,
    });
    const messages = [...history(), { role: "user" as const, content: prompt }];
    setTurns((all) => [...all, turn]);
    setBusy(true);
    follow.pin();
    const { signal } = (controller = new AbortController());

    // The text received so far, kept here because signal and store reads lag behind their writes.
    let received = "";
    const batch = frameBatch((chunk) => {
      received += chunk;
      setTurn((t) => {
        t.text = received;
      });
    });
    let failure: string | null = null;

    try {
      const chunks = recording
        ? replay(recording.answer, signal, speed)
        : live(messages, signal, {
            model: models().length ? model : undefined,
            onStatus: (status) =>
              setTurn((t) => {
                t.status = status;
              }),
          });
      for await (const chunk of chunks) batch.push(chunk);
    } catch (e) {
      if (!signal.aborted) failure = e instanceof Error ? e.message : String(e);
    } finally {
      batch.flush();
      setTurn((t) => {
        t.streaming = false;
        t.endedAt = performance.now();
        if (signal.aborted) t.stoppedAt = received.length;
        if (failure) {
          t.error = received
            ? `${failure} The answer stops after ${received.length} characters and is incomplete.`
            : failure;
        }
      });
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
    // A follow-up suggestion (FollowUpBlock) arrives here too, with its text as the message.
    if (mode() === "replay") {
      const answer = acknowledgement(message, event.formState);
      return void ask(message, { answer, library: "standard" });
    }
    const context =
      event.formState && Object.keys(event.formState).length
        ? `\n\n[Current UI state: ${JSON.stringify(event.formState)}]`
        : "";
    void ask(message + context);
  }

  const pick = (sample: Sample) => void ask(sample.prompt, sample);

  return (
    <div class="app">
      <Header
        mode={mode()}
        onMode={setMode}
        liveModel={liveModel()}
        liveAvailable={liveAvailable()}
        models={models()}
        onLiveModel={setLiveModel}
        busy={busy()}
        speed={speed()}
        onSpeed={setSpeed}
        showSource={showSource()}
        onShowSource={setShowSource}
        theme={theme()}
        onToggleTheme={toggleTheme}
      />

      <div class="app__stage">
        <main class="app__main" ref={follow.scroller} onScroll={follow.onScroll}>
          <div class="app__content" ref={follow.content}>
            <Show when={turns().length === 0}>
              <Welcome samples={props.edition.samples} onPick={pick}>
                {props.edition.welcome()}
              </Welcome>
            </Show>
            <div class="turns" role="log" aria-live="polite" aria-busy={busy() ? "true" : "false"}>
              <For each={turns()}>
                {(turn) => <ChatTurn turn={turn} showSource={showSource()} onAction={onAction} />}
              </For>
            </div>
          </div>
        </main>
        <Show when={turns().length > 0 && !follow.following()}>
          <button type="button" class="jump" onClick={follow.jump}>
            ↓ Jump to latest
          </button>
        </Show>
      </div>

      <footer class="app__footer">
        <Show when={turns().length > 0}>
          <div class="try-another">
            <span>Try another</span>
            <SampleList samples={props.edition.samples} compact disabled={busy()} onPick={pick} />
          </div>
        </Show>
        <Composer
          mode={mode()}
          liveModel={liveModel()}
          livePlaceholder={props.edition.livePlaceholder}
          busy={busy()}
          onSend={(prompt) => void ask(prompt)}
          onStop={stop}
        />
      </footer>
    </div>
  );
}
