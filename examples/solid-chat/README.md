# OpenUI + Solid

A chat app where the assistant answers with live UI (stats, charts, tables, callouts, forms and photos), rendered by [`openui-solid`](../../packages/solid-lang) and [`openui-solid-ui`](../../packages/solid-ui) while the answer streams.

Built with [Solid 2](https://github.com/solidjs/solid) and [Vite](https://vite.dev).

## Run

From the repository root (Node 22.12+):

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173. **Replay** mode works without a key: pick a prompt and watch a recorded answer stream in at model speed, with the OpenUI Lang source beside it. For **Live** mode, copy `.env.example` to `.env`, set one key and restart the dev server. Live mode and the search tools run inside the Vite dev server (`pnpm dev`); a `vite build` / `vite preview` bundle has no `/api` routes and supports Replay only.

## Environment

| Variable            | Description                                                                                            |
| :------------------ | :----------------------------------------------------------------------------------------------------- |
| `MINIMAX_API_KEY`   | MiniMax key, used through its Anthropic-compatible API. Default model `MiniMax-M3`.                    |
| `ANTHROPIC_API_KEY` | Claude key, used when `MINIMAX_API_KEY` is empty (or run `ant auth login`). Default `claude-opus-5-5`. |
| `OPENUI_MODEL`      | Optional: another model for whichever provider is active.                                              |
| `MINIMAX_BASE_URL`  | Optional: another MiniMax endpoint. Default `https://api.minimax.io/anthropic`.                        |

## Project structure

```
src/
├── App.tsx        # The chat page; each assistant message renders a <Renderer>
├── main.tsx       # Entry point (imports openui-solid-ui/styles.css)
├── prompt.ts      # The system prompt: OpenUI's standard prompt plus the search tools
├── samples.ts     # Recorded answers for Replay mode
├── stream.ts      # Replay and live text streams
├── tools.ts       # Tools for Query(...): search_images, web_search, list_tickets
└── app.css
server/
├── chatApi.ts     # Dev-server middleware: POST /api/chat, GET /api/info, POST /api/tools/<name>
└── searchTools.ts # search_images (Wikimedia Commons) and web_search (MiniMax)
```

## How it works

1. `server/chatApi.ts` runs inside the Vite dev server, so keys stay on the server. It streams the model's answer to the browser as plain text, using the prompt from `src/prompt.ts`.
2. The model writes OpenUI Lang; `<Renderer>` in each assistant message parses it on every chunk and draws the components from `openuiLibrary`.
3. Buttons run their action: `@ToAssistant(...)` sends a new user turn with the form values attached, and `@OpenUrl(...)` opens a tab.
4. The model gets two tools through `Query()`: `search_images` and `web_search`. The page runs them once the answer is complete, and the components bound to their results fill in.
