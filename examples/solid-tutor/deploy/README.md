# Deploying the public demo

The demo at https://openui-solid.blundertech.com runs on a small Linux host with Docker, behind a
Cloudflare Tunnel, so the host opens no public ports and Cloudflare provides HTTPS.

## Build (on your machine)

```sh
pnpm run build:packages                        # the renderer packages the page uses
pnpm --filter solid-tutor-example build         # the page -> examples/solid-tutor/dist/
pnpm --filter solid-tutor-example build:server  # the server -> examples/solid-tutor/dist-server/
```

## Ship

Copy `examples/solid-tutor/dist/`, `examples/solid-tutor/dist-server/` (all of it: `serve.mjs` and
`assets/`) and the files in this folder to the host (the deploy folder is the
Docker build context), then next to them create:

- `app.env`: `MINIMAX_API_KEY=...`, `OPENUI_MODELS=MiniMax-M4,MiniMax-M3` (the page's model
  picker; the first is the default) and `OPENUI_TUTOR_NAME=austere-axi`
- `austere-axi/`: the repository the tutor reads, `git clone --depth 1
https://github.com/MandalorianBatman/austere-axi`. Update it with `git -C austere-axi pull` and
  restart the app (`docker compose restart app`); it is mounted read-only.

## Tutor mode

With `OPENUI_TUTOR_REPO` set (compose sets it to the mounted clone), Live answers explain or quiz AI
engineering topics. Before answering, the model searches and reads the clone with three server-side
tools (`server/tutor.ts`), and the page shows what it is reading. Off-topic questions get a redirect.
The page (`src/main.tsx`) replays recorded lessons and quizzes (`src/samples.ts`).

Then create the tunnel. The first command prints a Cloudflare link: open it, sign in, and authorize
the domain. `tunnel-setup.sh` waits for that, creates the tunnel and its DNS record, writes its token
to `tunnel.env` and starts everything.

```sh
mkdir -p cloudflared && sudo chown 65532:65532 cloudflared
docker run -d --name cf-login -v "$PWD/cloudflared:/home/nonroot/.cloudflared" cloudflare/cloudflared:latest tunnel login
docker logs -f cf-login     # the authorization link
sh tunnel-setup.sh
```

To redeploy later:

```sh
chmod 600 app.env
docker compose up -d --build
```

## Limits

The key-spending routes are limited in memory (they reset when the server restarts). Set any of
these in `app.env`:

| Variable            | Default | What it limits                                    |
| ------------------- | ------- | ------------------------------------------------- |
| `CHAT_PER_IP_HOUR`  | 15      | Live answers per visitor per hour                 |
| `CHAT_PER_DAY`      | 300     | Live answers for the whole site per day           |
| `TOOLS_PER_IP_HOUR` | 60      | Image and web searches per visitor per hour       |
| `TOOLS_PER_DAY`     | 1000    | Image and web searches for the whole site per day |
| `MAX_CHAT_BYTES`    | 98304   | Largest conversation one chat request may send    |
| `OPENUI_MAX_TOKENS` | model's | Longest answer the model may write                |

An IPv6 visitor is counted by their /64 prefix, since one visitor usually holds a whole /64.

A visitor over a limit gets a message that points them to Replay mode, which needs no model.
