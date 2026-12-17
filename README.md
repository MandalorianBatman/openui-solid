# openui-solid

[![openui-solid on npm](https://img.shields.io/npm/v/openui-solid?label=openui-solid)](https://www.npmjs.com/package/openui-solid)
[![openui-solid-ui on npm](https://img.shields.io/npm/v/openui-solid-ui?label=openui-solid-ui)](https://www.npmjs.com/package/openui-solid-ui)
[![CI](https://github.com/MandalorianBatman/openui-solid/actions/workflows/ci.yml/badge.svg)](https://github.com/MandalorianBatman/openui-solid/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/MandalorianBatman/openui-solid)](LICENSE)

**OpenUI Lang, rendered by Solid 2 while it streams.**

[OpenUI](https://www.openui.com) lets a model answer with an interface instead of text: it writes a few lines of OpenUI Lang, and a renderer turns them into components. OpenUI has renderers for React, Vue, Svelte, Angular, SwiftUI and Compose; this repository adds Solid 2. `openui-solid` draws the answer with native Solid components on OpenUI's own runtime, and `openui-solid-ui` provides OpenUI's standard and chat component libraries with the same system prompts as the React library.

**Demo:** [try it live](https://openui-solid.blundertech.com), an AI engineering tutor whose recorded lessons and quizzes replay without a key (Live answers are rate-limited), or [watch the video](https://youtu.be/Ajjdoav0KUE).

```
root = Card([h, s, b])
h = CardHeader("Release check")
s = TextContent("All checks passed.", "large-heavy")
b = Button("Ship it", Action([@ToAssistant("Ship it")]))
```

Streamed into `<Renderer>`, each statement appears as it arrives, and elements already drawn stay in place while the rest of the answer comes in.

## Install

```sh
pnpm add openui-solid openui-solid-ui zod solid-js@^2 @solidjs/web@^2
```

pnpm 11 and later install the packages and then exit with code 1 and `ERR_PNPM_IGNORED_BUILDS`: they do not run the `postinstall` script of `@openuidev/lang-core` (OpenUI's install telemetry), and the packages work without it. pnpm 9 and 10 exit 0. To leave the script off and exit 0, put this in `pnpm-workspace.yaml` (a new file is fine) and run `pnpm install`:

```yaml
allowBuilds:
  "@openuidev/lang-core": false
```

For a single install, add `--ignore-scripts` to the `pnpm add` command instead.

`openui-solid` needs `solid-js` ^2.0, `@solidjs/web` ^2.0 and `zod` ^3.25 or ^4; its one dependency is `@openuidev/lang-core` ^1.3.0. `openui-solid-ui` needs `openui-solid` and the same three, and depends on `marked`, `dompurify` and `lucide`. Then see [Use it in your app](#use-it-in-your-app).

## Run the examples

With Node `^22.22.2 || ^24.15.0 || >=26` and pnpm (`npm i -g pnpm`):

```sh
git clone https://github.com/MandalorianBatman/openui-solid.git && cd openui-solid
pnpm install && pnpm dev
```

Open http://localhost:5173. This is [`examples/solid-chat`](examples/solid-chat/README.md), the renderer demo. **Replay** mode needs no API key: pick a prompt and a recorded answer streams in at model speed, with the OpenUI Lang source beside the rendered UI (two of the recordings use the chat library). **Live** mode needs a model key in `examples/solid-chat/.env`; see the [example's README](examples/solid-chat/README.md).

[`examples/solid-tutor`](examples/solid-tutor/README.md) is a second example, built on the chat demo's page and server: the AI engineering tutor that runs the public demo. See its README to run it.

## Evidence

Every row can be checked with the command or test named.

| Area          | Fact                                                                                                                                          | Check                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Spec coverage | 59/59 program cases and 12/12 interaction checks of OpenUI's own 1.0 conformance fixtures, each program run one-shot and streamed             | `pnpm conformance`; [`spec/CONFORMANCE.md`](spec/CONFORMANCE.md)      |
| Spec coverage | 71 further tests for spec sections without a fixture; 5 of them document deviations inherited from `@openuidev/lang-core` 1.3.0               | `packages/solid-lang/src/__tests__/spec/`                             |
| Spec coverage | The standard library (82 components) and the chat library generate system prompts byte-equal to `@openuidev/react-ui` 0.20.3                  | `openuiLibrary.test.tsx`, `chatPrompt.test.ts` in `packages/solid-ui` |
| Streaming     | Elements already drawn keep their DOM nodes while later chunks arrive                                                                         | `streaming.test.tsx`, `streamingIdentity.test.tsx`                    |
| Streaming     | A streamed list of 10 children mounts each child once                                                                                         | `renderNode.test.tsx`                                                 |
| Streaming     | Typing in one field of a 20-field form re-runs one field reader, not twenty; focus and caret survive later chunks                             | `typingCost.test.tsx`                                                 |
| Streaming     | Markdown is rendered block by block: finished paragraphs keep their nodes                                                                     | `markdown.test.tsx`                                                   |
| Code          | 788 tests: 331 `openui-solid`, 5 server-render, 448 `openui-solid-ui`, 4 `solid-chat`; plus 5 expected failures that pin lang-core deviations | `pnpm test`                                                           |
| Code          | Same architecture and public API as the official Vue, Svelte and Angular bindings: a Solid view layer over lang-core's renderer runtime       | `packages/solid-lang/src/index.ts`, `exports.test.ts`                 |
| Code          | No Solid dev warnings while mounting, streaming, writing state, loading a query and calling host callbacks that read signals                  | `devDiagnostics.test.tsx` in `packages/solid-lang`                    |
| Code          | No Solid dev warnings while an answer with an image and an accordion streams and a reader opens a section                                     | `devDiagnostics.test.tsx` in `packages/solid-ui`                      |

## Use it in your app

Install the packages as shown in [Install](#install). To work on them from a clone instead, copy `examples/solid-chat` to `examples/my-app`. Every folder under `examples/` is a workspace package. Change `name` in the copy's `package.json`. Otherwise two workspace packages share the name `solid-chat-example`, and the root `pnpm dev` filter matches both. Keep its `"openui-solid": "workspace:*"` and `"openui-solid-ui": "workspace:*"` dependencies, then run `pnpm install`. Vite compiles the packages from source.

### The code

On the server, build the system prompt and send it with each request to your model. Plain Node can import the package for this:

```ts
import { openuiLibrary, openuiPromptOptions } from "openui-solid-ui";

export const systemPrompt = openuiLibrary.prompt(openuiPromptOptions);
```

In the app, give `<Renderer>` the text received so far and say whether more is coming:

```tsx
import { BuiltinActionType, Renderer, type ActionEvent } from "openui-solid";
import { openuiLibrary } from "openui-solid-ui";
import "openui-solid-ui/styles.css";
import { createSignal } from "solid-js";

export function Chat() {
  const [text, setText] = createSignal("");
  const [streaming, setStreaming] = createSignal(false);

  // Append each chunk of the model's answer to `text`; the Renderer draws it as it grows.
  async function ask(question: string) {
    setText("");
    setStreaming(true);
    const response = await fetch("/api/chat", { method: "POST", body: question });
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      const value = chunk.value;
      setText((previous) => previous + value);
    }
    setStreaming(false);
  }

  function onAction(event: ActionEvent) {
    if (event.type === BuiltinActionType.OpenUrl) {
      // The URL is the model's: open web links only, never `javascript:` or `data:`.
      const url = String(event.params.url ?? "");
      if (/^https?:\/\//.test(url)) window.open(url, "_blank", "noopener");
    } else if (event.type === BuiltinActionType.ContinueConversation) {
      void ask(event.humanFriendlyMessage); // a button, form or follow-up asked the assistant
    }
  }

  return (
    <Renderer
      response={text()}
      isStreaming={streaming()}
      library={openuiLibrary}
      onAction={onAction}
      toolProvider={tools}
    />
  );
}

// Answers `Query("list_tickets", ...)` calls in the model's program.
const tools = {
  list_tickets: (args: Record<string, unknown>) =>
    fetch("/api/tools/list_tickets", { method: "POST", body: JSON.stringify(args) }).then((r) =>
      r.json(),
    ),
};
```

The example app's version of this is [`examples/solid-chat/src/Answer.tsx`](examples/solid-chat/src/Answer.tsx). To define your own components, see [`openui-solid`](packages/solid-lang/README.md); for the component libraries, theming and the security model, see [`openui-solid-ui`](packages/solid-ui/README.md).

## What is specific to Solid

- **Components run once.** A component's body runs when the element mounts; later chunks update its props through Solid's fine-grained reactivity, and elements already drawn keep their DOM nodes (`streaming.test.tsx`, `streamingIdentity.test.tsx`).
- **Children stay mounted.** `<RenderNode value>` and `renderNode(() => value)` draw child lists by position, so a chunk that appends a child mounts only that child; the plain-value form used in React re-creates the children on every chunk (`renderNode.test.tsx`).
- **State is read per key.** The runtime's state is reconciled into a Solid store, so a field reader re-runs only when its own field changes (`typingCost.test.tsx`).
- **Errors stay local.** Each element has an `Errored` boundary: a component that throws keeps its last good render on screen and is retried when its input changes (`errorBoundary.test.tsx`).
- **Callbacks follow the DOM.** `onError` and `onParseResult` are delivered once the DOM shows the render they describe (`commitTiming.test.tsx`).

## How it works

```
model text ──▶ lang-core runtime ─────────────────▶ openui-solid ─────────────▶ openui-solid-ui
 (chunks)      parse, evaluate, $state,              <Renderer>: Solid memos,     components drawn
               queries, actions, errors              store, element boundaries    with Solid
```

`@openuidev/lang-core` is OpenUI's framework-independent runtime: on every chunk it parses and evaluates the program and returns the element tree, and it owns state, `Query`/`Mutation`, actions and error reporting. `openui-solid` (`packages/solid-lang`) binds it to Solid in about 1,300 lines of TypeScript. `useRendererRuntime.ts` turns the runtime's notifications into Solid signals and memos, `RenderNode.tsx` draws the tree, keeping unchanged elements and updating changed ones in place, and `context.ts` gives components the state and actions. `openui-solid-ui` (`packages/solid-ui`) is the component set the model's prompt describes.

## Conformance

`pnpm conformance` runs OpenUI's 1.0 conformance fixtures through `<Renderer>` and prints:

```
area       | program cases | interaction checks
-----------|---------------|-------------------
actions    | 10/10         | 9/9
editing    | 5/5           | -
entry      | 7/7           | -
errors     | 12/12         | -
evaluation | 9/9           | -
grammar    | 7/7           | -
state      | 5/5           | 3/3
streaming  | 4/4           | -
-----------|---------------|-------------------
total      | 59/59         | 12/12

spec feature tests: 71/71 pass (5 are known lang-core 1.3.0 deviations)
```

Each program case is rendered once with the whole text and once streamed (3 characters at a time, or the case's own `chunks.json`), and both are compared with the case's `expected.json`; the streamed DOM must equal the one-shot DOM. Interaction checks dispatch real DOM events. The fixtures are copied unchanged from [thesysdev/openui](https://github.com/thesysdev/openui/tree/main/spec/fixtures/1.0). The report is checked in as [`spec/conformance-report.json`](spec/conformance-report.json) and CI fails when it is out of date; a weekly workflow runs the suite against upstream's current fixtures. Method, details and the five inherited deviations: [`spec/CONFORMANCE.md`](spec/CONFORMANCE.md).

## Known limits

- **Hydration needs the packages compiled from source.** `renderToString` works, but the published `dist` builds are not compiled for hydration; an app that server-renders and hydrates should compile the packages from source (the `solid` export condition). We checked this in Chromium on six answers, in a scratch harness that is not part of the test suite: `hydrate()` on a page compiled with `hydratable: true` completes without warnings and reuses the server's nodes. Markdown is sent by the server as escaped text and drawn as HTML once the page has settled after hydration, so it can show as plain text for a moment. `$state` defaults and `initialState` are applied only on the client, so server HTML shows empty values until the client mounts.
- **Not included:** the React-only extras of `@openuidev/react-lang` (provenance, `useDataSources`, the preview renderer, observability hooks). The Vue and Svelte bindings omit them too.
- **Queries wait for the end of the answer.** `Query(...)` tool calls run only once the answer has finished streaming (a lang-core rule); until then, tables and charts bound to them show a skeleton.
- **A statement redefined mid-stream** is blank for a few chunks until its new definition is complete (lang-core).
- **Inherited from lang-core 1.3.0:** five deviations from the written spec, and `onStateUpdate` firing twice per user edit ([`spec/CONFORMANCE.md`](spec/CONFORMANCE.md#known-deviations-inherited-from-lang-core-130)).
- **Cost per chunk grows with the answer.** lang-core re-parses and re-evaluates the whole program on every chunk. Ordinary answers are not affected; very large answers render more slowly.

## Repository structure

```
packages/solid-lang/    openui-solid: Renderer, defineComponent, createLibrary, state, validation
packages/solid-ui/      openui-solid-ui: the standard and chat component libraries, styles
examples/solid-chat/    the demo chat (Replay and Live modes)
examples/solid-tutor/   the public demo: an edition of solid-chat, the AI engineering tutor
spec/fixtures/          OpenUI's 1.0 conformance fixtures, copied unchanged
spec/CONFORMANCE.md     conformance method and results; conformance-report.json is the per-case report
```

## Development

```sh
pnpm install
pnpm build          # build both packages (dist/)
pnpm test           # every test in both packages and the chat example
pnpm typecheck
pnpm conformance    # conformance table; rewrites spec/conformance-report.json
pnpm run ci         # lint, format check, tests and type-check in every package
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding components and regenerating fixtures.

## License and credits

MIT, see [LICENSE](LICENSE). OpenUI, OpenUI Lang, the component schemas, prompt text and examples, and the conformance fixtures are by [Thesys](https://github.com/thesysdev/openui) (MIT); [NOTICE](NOTICE) names them, and their full notice is in [`packages/solid-ui/LICENSE`](packages/solid-ui/LICENSE) and [`spec/fixtures/LICENSE-openui`](spec/fixtures/LICENSE-openui).
