# openui-solid

**OpenUI Lang, rendered natively in Solid 2, while it streams.**

[OpenUI](https://www.openui.com) lets a model answer with an interface instead of a wall of text: it writes a few lines of OpenUI Lang, and a renderer turns them into real UI. OpenUI renders in React, Vue, Svelte, Angular, SwiftUI and Compose. This repo adds **Solid**.

```
root = Card([h, s, b])
h = CardHeader("All green")
s = TextContent("188 tests passed", "large-heavy")
b = Button("Ship it", @ToAssistant("Ship it"))
```

↓ streamed into `<Renderer>` ↓ native Solid components, updated in place chunk by chunk.

| Package | What it is |
| --- | --- |
| [`openui-solid`](packages/solid-lang) | The renderer: `<Renderer>`, `defineComponent`, `createLibrary`, `useStateField`, form validation, actions, queries. Built on OpenUI's own runtime (`@openuidev/lang-core`), the same way the official Vue and Svelte packages are. |
| [`openui-solid-ui`](packages/solid-ui) | OpenUI's standard component library (all 82 components: layout, content, forms, tables, charts, card blocks) as Solid components, with **the same schemas and system prompt** as `@openuidev/react-ui`. The same model answer renders here and in React. |
| [`examples/solid-chat`](examples/solid-chat) | A chat whose answers are live interfaces: Claude streams OpenUI Lang, or recorded answers replay at model speed with no API key. |

## Run the example

Requires Node 22.12+ (developed and tested on Node 24.14) and pnpm (`npm i -g pnpm`).

```sh
git clone <this repo> openui-solid
cd openui-solid
pnpm install
pnpm dev
```

Open http://localhost:5173. **Replay** mode works immediately: pick a prompt and watch the answer stream in, with the OpenUI Lang source beside it. For **Live** mode, give the dev server Claude credentials, then restart it:

```sh
cp examples/solid-chat/.env.example examples/solid-chat/.env   # then set ANTHROPIC_API_KEY=...
```

Already use the Anthropic CLI (`ant`)? Run `ant auth login` instead and skip the key.

## Use it in your Solid app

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
  response={text()}            // the model's output so far
  isStreaming={streaming()}    // interactions wait until the answer is complete
  library={openuiLibrary}
  onAction={(e) => {
    if (e.type === BuiltinActionType.OpenUrl) window.open(String(e.params.url), "_blank", "noopener");
    else if (e.type === BuiltinActionType.ContinueConversation) send(e.humanFriendlyMessage);
  }}
  toolProvider={{ list_tickets: async (args) => api.tickets(args) }}  // for Query(...)
/>;
```

### Your own components

```tsx
import { createLibrary, defineComponent, RenderNode } from "openui-solid";
import { z } from "zod/v4";

const Panel = defineComponent({
  name: "Panel",
  props: z.object({ title: z.string(), children: z.array(z.any()) }),
  description: "A titled panel",
  component: (p) => (
    <section>
      <h2>{p.props.title}</h2>
      <RenderNode value={p.props.children} />
    </section>
  ),
});

export const library = createLibrary({ components: [Panel], root: "Panel" });
```

Solid idioms throughout: read `p.props.x` in JSX (never destructure), use `<RenderNode value={...} />` for child slots so streamed children stay mounted, and `useStateField(() => p.props.name, () => p.props.value)` for inputs that may be bound to a `$variable`.

## How it works

```
model ──text chunks──▶ lang-core streaming parser ──▶ evaluated element tree ──▶ Solid components
                         (OpenUI's own runtime:        (state, queries,           (fine-grained:
                          parse, state, actions)        expressions)               only what changed updates)
```

- **Streaming.** Every chunk re-renders through Solid's fine-grained reactivity. Child arrays are drawn by position (`<For keyed={false}>`), an element a chunk leaves unchanged keeps its node (`rendersSame`), and a changed element of the same type updates its props in place. A title streaming from `"Hel"` to `"Hello"` is the same DOM node, updated; nothing above or beside it re-runs.
- **The runtime.** `openui-solid` is a thin view layer over `@openuidev/lang-core/runtime`, which owns parsing, `$state`, `Query`/`Mutation`, actions (`@Set`, `@Reset`, `@Run`, `@ToAssistant`, `@OpenUrl`, custom actions), form state and error reporting. It is the same contract the official Vue and Svelte renderers use, so behaviour matches React's.
- **Solid 2.** Built for Solid 2.0: split effects, `onSettled`, `<Errored>` boundaries per element, contexts as providers, and owned-write rules respected.

## Spec coverage and tests

```sh
pnpm test
```

- **OpenUI's own 1.0 conformance suite**, run through the Solid `<Renderer>`: all 12 interaction cases pass (actions, `$state` bindings, forms, queries, mutations, custom actions), the same runner react-lang uses ([`packages/solid-lang/test`](packages/solid-lang/test)).
- **Every conformance program, streamed** into the renderer in 3-character chunks (and the streaming cases in their own chunks): nothing throws mid-stream, and the final DOM equals a one-shot render.
- **Streaming identity**: elements already drawn stay the same DOM nodes while later chunks land.
- **Same prompt as React, byte for byte**: `openuiLibrary.prompt(openuiPromptOptions)` from `openui-solid-ui` is compared against the prompt generated by `@openuidev/react-ui` 0.20.3 (36,143 characters, identical), so a model answer written for OpenUI's React library renders here unchanged.
- **The standard library**: all 82 components are defined, and all of OpenUI's prompt examples stream into `openui-solid-ui` without render errors.

93 tests in total (`packages/solid-lang`: 71, `packages/solid-ui`: 22).

## Credits

OpenUI, OpenUI Lang, the component schemas, prompt examples and conformance fixtures are by [Thesys](https://github.com/thesysdev/openui) (MIT). This project is MIT.
