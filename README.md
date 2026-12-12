# openui-solid

**OpenUI Lang, rendered natively in Solid 2, while it streams.**

**Demo:** [watch the video](https://youtu.be/Ajjdoav0KUE)

[OpenUI](https://www.openui.com) lets a model answer with an interface instead of a wall of text: it writes a few lines of OpenUI Lang, and a renderer turns them into real UI. OpenUI renders in React, Vue, Svelte, Angular, SwiftUI and Compose. This repo adds **Solid**.

```
root = Card([h, s, b])
h = CardHeader("All green")
s = TextContent("188 tests passed", "large-heavy")
b = Button("Ship it", @ToAssistant("Ship it"))
```

↓ streamed into `<Renderer>` ↓ native Solid components, updated in place chunk by chunk.

## Quick Start

Requires Node 22.12+ (developed and tested on Node 24.14) and pnpm (`npm i -g pnpm`).

```sh
git clone https://github.com/MandalorianBatman/openui-solid.git
cd openui-solid
pnpm install
pnpm dev
```

Open http://localhost:5173. **Replay** mode works immediately: pick a prompt and watch the answer stream in, with the OpenUI Lang source beside it. For **Live** mode, give the dev server a model key, then restart it:

```sh
cp examples/solid-chat/.env.example examples/solid-chat/.env
# then set ONE of:
#   MINIMAX_API_KEY=...    MiniMax via its Anthropic-compatible API (default MiniMax-M3, first text in ~1s)
#   ANTHROPIC_API_KEY=...  Claude (default claude-opus-5-5); or run `ant auth login` instead of a key
```

`OPENUI_MODEL` picks another model for the active provider. Live answers can be interacted with like replayed ones: a form the model writes validates, and submitting it sends the values back to the model, which answers with the next interface.

**Real photos and live web results.** The demo gives the model two tools through OpenUI Lang's `Query()`: `search_images` (freely licensed photos from Wikimedia Commons, no key needed) and `web_search` (current pages via MiniMax search, with a MiniMax key). The model writes, for example, `photos = Query("search_images", { query: "red panda" }, { images: [] })` and binds `ImageGallery(photos.images)` or `ImageBlock(photos.images[0].src, "Red panda")`; the page runs the queries when the answer is complete and the photos fill in. The model never types an image URL itself, so there are no broken invented links. See [`examples/solid-chat/server/searchTools.ts`](examples/solid-chat/server/searchTools.ts) and [`src/prompt.ts`](examples/solid-chat/src/prompt.ts).

## Packages

| Package                                      | What it is                                                                                                                                                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`openui-solid`](packages/solid-lang)        | The renderer: `<Renderer>`, `defineComponent`, `createLibrary`, `useStateField`, form validation, actions, queries. Built on OpenUI's own runtime (`@openuidev/lang-core`), the same way the official Vue and Svelte packages are.                       |
| [`openui-solid-ui`](packages/solid-ui)       | OpenUI's standard component library (all 82 components: layout, content, forms, tables, charts, card blocks) as Solid components, with **the same schemas and system prompt** as `@openuidev/react-ui`. The same model answer renders here and in React. |
| [`examples/solid-chat`](examples/solid-chat) | A chat whose answers are live interfaces: MiniMax or Claude streams OpenUI Lang, or recorded answers replay at model speed with no API key.                                                                                                              |

## Usage

The packages are not on npm yet. Today the dependable way to use them is inside this workspace: copy [`examples/solid-chat`](examples/solid-chat) to `examples/my-app` (any folder under `examples/` is a workspace package), keep its `"openui-solid": "workspace:*"` and `"openui-solid-ui": "workspace:*"` dependencies, and run `pnpm install`. Vite compiles the packages from source, so there is no build step.

Once published, this becomes `pnpm add openui-solid openui-solid-ui zod solid-js @solidjs/web` in any Solid 2 app.

```tsx
import { BuiltinActionType, Renderer } from "openui-solid";
import { openuiLibrary, openuiPromptOptions } from "openui-solid-ui";
import "openui-solid-ui/styles.css";

// Server side: the system prompt that teaches the model these components.
const systemPrompt = openuiLibrary.prompt(openuiPromptOptions);

// Client side: draw the answer while it streams.
<Renderer
  response={text()} // the model's output so far
  isStreaming={streaming()} // interactions wait until the answer is complete
  library={openuiLibrary}
  onAction={(e) => {
    if (e.type === BuiltinActionType.OpenUrl)
      window.open(String(e.params.url), "_blank", "noopener");
    else if (e.type === BuiltinActionType.ContinueConversation) send(e.humanFriendlyMessage);
  }}
  toolProvider={{ list_tickets: async (args) => api.tickets(args) }} // for Query(...)
/>;
```

Define your own components with `defineComponent` and `createLibrary`: see the [`openui-solid` README](packages/solid-lang/README.md#quick-start).

## How it works

```
model ──text chunks──▶ lang-core streaming parser ──▶ evaluated element tree ──▶ Solid components
                         (OpenUI's own runtime:        (state, queries,           (fine-grained:
                          parse, state, actions)        expressions)               only what changed updates)
```

- **Streaming.** Every chunk re-renders through Solid's fine-grained reactivity. Child arrays are drawn by position (`<For keyed={false}>`), an element a chunk leaves unchanged keeps its node (`rendersSame`), and a changed element of the same type updates its props in place. A title streaming from `"Hel"` to `"Hello"` is the same DOM node, updated; nothing above or beside it re-runs.
- **The runtime.** `openui-solid` is a thin view layer over `@openuidev/lang-core/runtime`, which owns parsing, `$state`, `Query`/`Mutation`, actions (`@Set`, `@Reset`, `@Run`, `@ToAssistant`, `@OpenUrl`, custom actions), form state and error reporting. It is the same contract the official Vue and Svelte renderers use, so behaviour matches React's.
- **Solid 2.** Built for Solid 2.0: split effects, `onSettled`, `<Errored>` boundaries per element, contexts as providers, and owned-write rules respected.

## Repository structure

```
openui-solid/
├── packages/
│   ├── solid-lang/       # openui-solid: the Renderer, defineComponent, createLibrary, state, validation
│   └── solid-ui/         # openui-solid-ui: the 82-component standard library and its styles
├── examples/
│   └── solid-chat/       # Chat app: live MiniMax/Claude answers or recorded replays
├── spec/
│   └── fixtures/         # OpenUI's 1.0 conformance fixtures, copied unchanged
├── CONTRIBUTING.md
└── LICENSE
```

## Tests

```sh
pnpm test
```

- **OpenUI's own 1.0 conformance suite**, run through the Solid `<Renderer>`: every interaction case (actions, `$state` bindings, forms, queries, mutations, custom actions) uses the same fixtures and runner design as react-lang. The fixtures live in [`spec/fixtures`](spec/fixtures/README.md), and `OPENUI_FIXTURES` points the runners at another fixture folder.
- **Every conformance program, streamed** into the renderer in 3-character chunks (and the streaming cases in their own chunks): nothing throws mid-stream, and the final DOM equals a one-shot render.
- **Streaming identity**: elements already drawn stay the same DOM nodes while later chunks land.
- **Same prompt as React, byte for byte**: `openuiLibrary.prompt(openuiPromptOptions)` from `openui-solid-ui` is compared against the prompt generated by `@openuidev/react-ui` 0.20.3 (36,143 characters, identical), so a model answer written for OpenUI's React library renders here unchanged.
- **The standard library**: all 82 components are defined, and all of OpenUI's prompt examples stream into `openui-solid-ui` without render errors.

`pnpm run ci` runs lint, format check, tests and the type-check in every package.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License and credits

OpenUI, OpenUI Lang, the component schemas, prompt examples and conformance fixtures are by [Thesys](https://github.com/thesysdev/openui) (MIT). This project is MIT: see [LICENSE](LICENSE).
