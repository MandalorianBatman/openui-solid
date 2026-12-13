# OpenUI + Solid: AI engineering tutor

The public demo at https://openui-solid.blundertech.com. Every answer is a lesson or a quiz, written in OpenUI Lang and drawn by [`openui-solid`](../../packages/solid-lang). Before a Live answer, the model reads a real repository ([austere-axi](https://github.com/MandalorianBatman/austere-axi)) with three server-side tools, and the page shows what it is reading.

It is an edition of [`examples/solid-chat`](../solid-chat): the same page and `/api` routes, imported from the `solid-chat-example` package, with this example's own parts plugged in.

## Run

From the repository root, after `pnpm install` and `pnpm run build:packages`:

```bash
pnpm --filter solid-tutor-example dev
```

**Replay** plays the recorded lessons and quizzes without a key. For **Live** mode, create `examples/solid-tutor/.env` with a model key as in [`examples/solid-chat`](../solid-chat#environment), plus `OPENUI_TUTOR_REPO` (the path to a local clone of the repository to teach from) and optionally `OPENUI_TUTOR_NAME`. Without `OPENUI_TUTOR_REPO`, Live answers are the plain chat's.

The public demo runs a standalone server instead of the dev server: it serves the built page and the same `/api` routes, with per-visitor and site-wide limits on the routes that spend the key.

```bash
pnpm --filter solid-tutor-example build         # the page -> dist/
pnpm --filter solid-tutor-example build:server  # the server -> dist-server/serve.mjs
pnpm --filter solid-tutor-example serve         # http://127.0.0.1:8787
```

[`deploy/README.md`](deploy/README.md) covers the limits and the Docker and Cloudflare Tunnel deployment.

## How it builds on solid-chat

```
src/
├── main.tsx      # Renders solid-chat's <App> with the tutor's Edition: samples, first screen, prompt hint
└── samples.ts    # Recorded lessons and quizzes
server/
├── tutor.ts      # tutorMode(): ChatOptions with the tutor prompt and the repository tool loop
└── serve.ts      # Standalone server: chatHandler(prompt, tutorMode()) plus static files and limits
deploy/           # Docker and Cloudflare Tunnel files for the public demo
vite.config.ts    # Dev server: chatApi(tutorMode())
```
