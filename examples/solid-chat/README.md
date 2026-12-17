# OpenUI + Solid

A chat app where the assistant answers with live UI (stats, charts, tables, callouts, forms and photos), rendered by [`openui-solid`](../../packages/solid-lang) and [`openui-solid-ui`](../../packages/solid-ui) while the answer streams.

Built with [Solid 2](https://github.com/solidjs/solid) and [Vite](https://vite.dev).

## Run

From the repository root (Node 22.22.2+, 24.15+ or 26+):

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173. **Replay** mode works without a key: pick a prompt and watch a recorded answer stream in at model speed, with the OpenUI Lang source beside it. For **Live** mode, copy `.env.example` to `.env`, set one key and restart the dev server. The Live button stays off until `/api/info` names a model, so it is off without a key and when that route cannot be read (a `vite build` bundle has none). Live mode and the search tools run inside the Vite dev server (`pnpm dev`); a `vite build` / `vite preview` bundle has no `/api` routes and supports Replay only (the [tutor example](../solid-tutor) shows a standalone server that serves the routes). The `/api` routes spend your API key, so do not expose the dev server to a network (`vite --host`) with a key configured.

## Environment

| Variable            | Description                                                                                            |
| :------------------ | :----------------------------------------------------------------------------------------------------- |
| `MINIMAX_API_KEY`   | MiniMax key, used through its Anthropic-compatible API. Default model `MiniMax-M3`.                    |
| `ANTHROPIC_API_KEY` | Claude key, used when `MINIMAX_API_KEY` is empty (or run `ant auth login`). Default `claude-opus-5-5`. |
| `OPENUI_MODEL`      | Optional: another model for whichever provider is active.                                              |
| `OPENUI_MODELS`     | Optional: models the page may pick from, comma-separated. The first is the default.                    |
| `OPENUI_MAX_TOKENS` | Optional: the longest answer the model may write.                                                      |
| `MINIMAX_BASE_URL`  | Optional: another MiniMax endpoint. Default `https://api.minimax.io/anthropic`.                        |

## The part to copy

Everything the library needs from you is in [`src/Answer.tsx`](src/Answer.tsx): hand `<Renderer>` the text received so far and tell it whether more is coming.

```tsx
// <Renderer> turns the OpenUI Lang streamed so far into live components.
// Keep `library` at module scope; a new library object starts a new message.
export function Answer(props: {
  text: string;
  streaming: boolean;
  library: Library;
  onAction: (event: ActionEvent) => void;
  onError: (errors: OpenUIError[]) => void;
  onParseResult: (result: ParseResult | null) => void;
}) {
  return (
    <Renderer
      response={props.text}
      isStreaming={props.streaming}
      library={props.library}
      toolProvider={tools}
      onAction={props.onAction}
      onError={props.onError}
      onParseResult={props.onParseResult}
    />
  );
}
```

`response` is the text so far, `isStreaming` is true until the last chunk, `toolProvider` answers `Query("name", ...)` calls, and `onAction` receives button clicks (open a link, or continue the conversation). `onError` and `onParseResult` are optional extras: the demo uses them for the "N issues" note in the source panel and for the placeholder.

`src/frameBatch.ts` is worth copying too: it passes streamed text on once per animation frame, so the work per frame stays the same however fast the chunks arrive.

## Project structure

```
src/
├── App.tsx         # State and the send / stop flow; takes an Edition
├── edition.ts      # The Edition type: samples, first screen and prompt hint
├── showcase.tsx    # This demo's edition
├── index.ts        # What another app imports (package export ".")
├── Answer.tsx      # The part to copy: the <Renderer> call
├── AnswerWithPlaceholder.tsx # Answer plus a placeholder until the first component draws
├── libraries.ts    # The standard and chat component libraries, created once
├── ChatTurn.tsx    # One question and answer: bubble, Answer, source panel, notes
├── SourcePanel.tsx # The streamed OpenUI Lang with a chars / time / rate read-out
├── Header.tsx      # Replay / Live switch, model picker, speed, source toggle, theme button
├── Welcome.tsx     # First screen: the edition's introduction and samples
├── SampleList.tsx  # The sample prompts (cards on the first screen, a row afterwards)
├── Composer.tsx    # The message box
├── frameBatch.ts   # Flush streamed text once per animation frame
├── followScroll.ts # Keep the chat pinned to the bottom while an answer grows
├── theme.ts        # Light / dark: saved choice, else the system setting
├── media.ts        # A media query as a signal
├── turn.ts         # The Turn type: one question and its streaming answer
├── main.tsx        # Entry point: renders <App edition={showcase} />
├── prompt.ts       # The system prompt: OpenUI's standard prompt plus the search tools
├── samples.ts      # Recorded answers for Replay mode
├── stream.ts       # Replay and live text streams
├── tools.ts        # Tools for Query(...): search_images, web_search, list_tickets
└── app.css
server/
├── chatApi.ts      # The /api routes: POST /api/chat, GET /api/info, POST /api/tools/<name>
├── searchTools.ts  # search_images (Wikimedia Commons) and web_search (MiniMax)
└── index.ts        # What another app's server imports (package export "./server")
```

## Your own edition

The page and its server are also a package, `solid-chat-example`, for apps that only change what the chat is about. `App` takes an `Edition` (the recorded samples, the first screen, the Live prompt hint), and `chatHandler` / `chatApi` take `ChatOptions` (extra prompt instructions, an answer source that may run several model calls and report progress, extra `/api/info` fields). [`examples/solid-tutor`](../solid-tutor) is one, and it runs the public demo.

## How it works

1. `server/chatApi.ts` runs inside the Vite dev server, so keys stay on the server. It streams the model's answer to the browser as plain text, using the prompt from `src/prompt.ts`.
2. `App.tsx` reads that stream (or replays a recorded answer), batches it once per frame with `frameBatch` and stores the text in the turn.
3. `Answer.tsx` passes the text to `<Renderer>`, which parses it on every update and draws the components. Until the first component is drawn, a placeholder shows. Each recorded answer names its library: most use the standard `openuiLibrary` (root `Stack`); the two marked "chat library" use `openuiChatLibrary` (root `Card`, plus `SectionBlock`, `FollowUpBlock` and sources). Their sections are not foldable, so the demo shows sections, a numbered sources strip with inline citations and follow-up suggestions, not sections that open while streaming. Clicking a follow-up sends its text as the next turn. Live mode always uses the standard library, because its prompt is built on the server.
4. Buttons run their action: `@ToAssistant(...)` sends a new user turn with the form values attached, and `@OpenUrl(...)` opens a tab.
5. The model gets two tools through `Query()`: `search_images` and `web_search`. The page runs them once the answer is complete (a rule of the runtime), and the components bound to their results fill in.
