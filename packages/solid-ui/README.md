# openui-solid-ui

OpenUI's component libraries as Solid 2 components, for [`openui-solid`](../solid-lang). The schemas, names, descriptions, examples and generated system prompts are those of `@openuidev/react-ui` 0.20.3, byte for byte, so an answer a model writes for OpenUI's React components renders here unchanged.

- `openuiLibrary`: the standard library, 82 components (layout, content, forms, tables, charts, card blocks), root `Stack`.
- `openuiChatLibrary`: the chat library, root `Card`, which adds `SectionBlock`, `FollowUpBlock` and Card `sources` with inline `[n]` citations.
- Every component definition exported by name, to compose a library of your own.
- One stylesheet, `openui-solid-ui/styles.css`, themed with `--openui-*` custom properties, light and dark.

**Links:** [OpenUI Lang docs](https://openui.com/docs/openui-lang) | [`openui-solid`](../solid-lang) | [Repository](https://github.com/MandalorianBatman/openui-solid)

## Install

```bash
pnpm add openui-solid openui-solid-ui zod solid-js@^2 @solidjs/web@^2
```

pnpm 11 and later install the packages and then exit with code 1 and `ERR_PNPM_IGNORED_BUILDS`: they do not run the `postinstall` script of `@openuidev/lang-core` (OpenUI's install telemetry), and the packages work without it. pnpm 9 and 10 exit 0. To leave the script off and exit 0, put this in `pnpm-workspace.yaml` (a new file is fine) and run `pnpm install`:

```yaml
allowBuilds:
  "@openuidev/lang-core": false
```

For a single install, add `--ignore-scripts` to the `pnpm add` command instead.

It needs `openui-solid`, `solid-js` ^2.0, `@solidjs/web` ^2.0 and `zod` ^3.25 or ^4. Its own dependencies are `marked`, `dompurify` and `lucide`. To use it from a clone of this repository instead, see [Use it in your app](../../README.md#use-it-in-your-app) in the root README.

## The standard and the chat library

Generate the system prompt where you call the model, and render with the same library:

```tsx
import { Renderer } from "openui-solid";
import {
  openuiChatLibrary,
  openuiChatPromptOptions,
  openuiLibrary,
  openuiPromptOptions,
} from "openui-solid-ui";
import "openui-solid-ui/styles.css";

// On the server (plain Node can import the package for this; leave out the CSS import there).
export const standardPrompt = openuiLibrary.prompt(openuiPromptOptions);
export const chatPrompt = openuiChatLibrary.prompt(openuiChatPromptOptions);

// In the app: the library that matches the prompt the model was given.
export function ChatAnswer(props: { text: string; streaming: boolean }) {
  return (
    <Renderer response={props.text} isStreaming={props.streaming} library={openuiChatLibrary} />
  );
}
```

The standard prompt is 36,143 characters and the chat prompt 53,382; both equal the official React prompts (`src/genui-lib/__tests__/openuiLibrary.test.tsx`, `chatPrompt.test.ts`; fixtures and how to regenerate them: [`src/genui-lib/__tests__/fixtures/README.md`](src/genui-lib/__tests__/fixtures/README.md)). The prompt options are exported for both libraries (`openuiExamples`, `openuiAdditionalRules`, `openuiChatExamples`, `openuiChatAdditionalRules`, and the component groups), so you can add your own preamble or rules to them.

**Chat library.** The root `Card` stacks its children vertically. `SectionBlock` draws foldable sections that open while the answer streams and collapse to the first one at the end; a section the user opened or closed is never overridden (`chatLibrary.test.tsx`). The demo's two chat recordings use non-foldable sections (`SectionBlock([...], false)`), so this is not visible there; the demo shows sections, a numbered sources strip with inline citations and follow-up suggestions. `FollowUpBlock` draws suggested next questions: a click calls `onAction` with `BuiltinActionType.ContinueConversation` and the suggestion as `humanFriendlyMessage`, so your send function handles it like typed text. The buttons are inert while the answer streams.

**Citations and sources.** A chat `Card` may carry `sources: [{ title, sourceName, url? }]`. They render as a numbered strip at the bottom of the card, and `[n]` in the card's text becomes a superscript link to source n (a plain number when the source has no safe URL). An `[n]` outside a card with sources, in code, or without a matching source stays as written. Tests: `src/genui-lib/__tests__/citations.test.tsx`.

## Compose a library of your own

Every definition is exported by name (`src/index.ts`; the `Chat…` definitions are the chat library's variants of Card, Tabs, Accordion, Carousel and SectionBlock). A library with fewer components gives a shorter prompt:

```tsx
import { createLibrary } from "openui-solid";
import { Card, CardHeader, Table, TextContent } from "openui-solid-ui";

export const reportLibrary = createLibrary({
  root: "Card",
  components: [Card, CardHeader, TextContent, Table],
});
```

Generate its prompt with `reportLibrary.prompt()` (pass your own examples: OpenUI's examples use the full library). A subset, or an extended library, no longer produces the official prompt, which is expected.

## Styles and theming

Import `openui-solid-ui/styles.css` once in the app. Every class starts with `oui-`, and every colour, space, radius and font is a custom property on `:root`:

- Light by default. Dark under `prefers-color-scheme: dark`, unless the root element has `data-theme="light"`.
- `data-theme="dark"` or `data-theme="light"` on any element sets the theme of that subtree. On the root element, `data-theme="light"` also turns the automatic dark mode off.
- Tokens: `--openui-font`, `--openui-font-mono`, `--openui-space-{xs,s,m,l,xl,2xl}`, `--openui-radius-{s,m,l}`, surfaces and text (`--openui-bg`, `--openui-surface`, `--openui-surface-sunk`, `--openui-surface-hover`, `--openui-border`, `--openui-border-strong`, `--openui-text`, `--openui-text-muted`, `--openui-text-subtle`), accent and status colours (`--openui-accent`, `--openui-accent-hover`, `--openui-accent-soft`, `--openui-accent-text`, `--openui-success`, `--openui-warning`, `--openui-danger`, `--openui-info` and their `-soft` variants), `--openui-shadow`, `--openui-focus`, chart colours `--openui-chart-1` to `--openui-chart-8`, and code colours `--openui-code-{comment,string,number,keyword,punct}`.

```css
:root {
  --openui-accent: #0f766e;
  --openui-accent-hover: #115e59;
  --openui-radius-m: 4px;
}
```

The full list, with the light and dark values, is in [`src/styles/base.css`](src/styles/base.css).

## Components in detail

**Markdown.** Text components render model-written markdown with `marked` and sanitise it with an allow-list (`src/components/_shared/Markdown.tsx`): headings, paragraphs, lists, tables, code, emphasis, `details`, links and images; no scripts, styles, forms, iframes, media or SVG, and no event handlers. The only input is the disabled checkbox of a task list. Each top-level block is its own element and is parsed again only when its own text changes, so finished paragraphs keep their DOM nodes (and a text selection) while the answer grows (`markdown.test.tsx`). Fenced code blocks are highlighted with the same tokenizer as `CodeBlock` (see Code below). An app's `marked.use()` does not affect it.

**Images.** `Image`, `ImageBlock`, `ImageGallery` and the card background images (`ContextCardBlock`, `VisualCardBlock`) load a URL only once it can be complete: while the answer streams, an absolute `http(s)` URL that has stopped changing for 300 ms; after the stream, any URL `safeUrl` accepts. A failed load is retried after 1.5 s and 4 s, then the image shows an "Image unavailable" box with its alt text as the label. `Image` is cropped to 3:2 (`object-fit: cover`). Tests: `images.test.tsx`.

**Forms.** Inputs bind to `$variables` or form state through `useStateField`, validate with the `rules` the model writes, and are disabled while the answer streams. Every field gets an id unique to the answer, so labels and `aria-describedby` point at the right element even when two answers use the same field name (`fieldIds.test.tsx`). `Select` is a native `<select>`. `OptionCards` is a radio group with arrow-key navigation (single choice) or a set of toggle buttons (multiple choice); `Slider` is labelled by its form control and is marked invalid when its rule fails.

**Tables.** `Table` prints cell values as written, marks header cells as column headers, and shows a skeleton while a `Query` it is bound to loads and has no rows yet.

**Tabs and accordions.** While the answer streams, `Tabs` shows the tab being written and returns to the first tab when the stream ends; a tab the user picked always wins. `Accordion` opens the newest item until the user opens one.

**Charts.** Bar, line, area, pie, radar, radial, scatter and stacked-bar charts are drawn as SVG by this package, without a chart library. Each chart is a focusable group with a label naming its type, axes and series; the arrow keys, Home and End step through the data points and show their tooltips, Escape hides them, and a polite live region reads the focused point. A visually hidden table carries the data for screen readers (`chartA11y.test.tsx`). While a bound `Query` loads, the chart shows a skeleton.

**Icons.** Icons are Lucide's, by name (`"circle-check"`, `"CircleCheck"` and `"circle_check"` are the same icon). The model may name any of them, so the set is loaded with one dynamic import on first use and lives in its own chunk (about 487 kB, 108 kB gzipped, in the example app's `vite build`), not in your main bundle. If the import fails, icons draw nothing and one warning is logged.

**Code.** `CodeBlock` highlights with a small built-in tokenizer (`src/components/_shared/highlight.ts`, no dependency): JavaScript, TypeScript, JSON and JSONC, Python, shell (bash, sh, zsh), HTML, XML and SVG markup, CSS, SCSS, SQL, Go, Rust, Java and YAML. Other languages are drawn as plain text. Fenced code in markdown text is highlighted the same way (blocks over 20,000 characters stay plain). It produces DOM text, never HTML, and code cut off mid-stream highlights as far as it goes. Colours come from the `--openui-code-*` tokens.

**Callouts.** A finished `Callout` is announced once: as `role="alert"` for errors and warnings, `role="status"` otherwise. While it streams it is not a live region.

## Security

Everything the model writes is treated as untrusted:

- Markdown goes through the allow-list above. Links keep only `http:`, `https:`, `mailto:` and `#fragment` targets, and every link that leaves the page gets `target="_blank" rel="noopener noreferrer"`, whatever the model wrote. Markdown images load only from absolute `http(s)` URLs, lazily and with `referrerpolicy="no-referrer"`; others are replaced by their alt text.
- Every other model-controlled URL (sources, images, card images) goes through `safeUrl`: `http(s)` and paths on the page's own origin are accepted, plus `mailto:` for links and raster `data:image/` URLs (not SVG) for images. `javascript:` and other schemes, and forms a browser may read as another origin (`//host`), are refused, also when written with tabs or control characters.
- `@OpenUrl` actions are not opened by the library: they reach your `onAction`, which decides.

What remains: **any `https` image the model names is requested by the user's browser.** A model that has seen private data in its context could put it into an image URL and so send it to that host. If your answers can contain sensitive context, proxy images through your own server or allow only known image hosts (for example in your tool results and a Content-Security-Policy `img-src`).

## Server rendering

The package's `node`, `worker` and `deno` export conditions point at a server build. On the server, markdown-backed components send the escaped text instead of HTML (there is no DOM to sanitise with); the client draws the markdown (`markdownServer.test.tsx`). After `hydrate()` the markdown is drawn as HTML once the page has settled, so it can show as plain text for a moment. For hydration in general, see [server rendering](../solid-lang/README.md#server-rendering) in `openui-solid`.

## Differences from `@openuidev/react-ui`

The prompts and schemas are the same. What a user will notice:

- `Select` is a native `<select>` (the React library uses Radix Select), and Tabs and Accordion are built here rather than on Radix.
- Charts are this package's own SVG, with the keyboard and table support described above.
- Code highlighting is the built-in tokenizer above, with a fixed set of languages and colours from the theme tokens; the React library uses Prism through `react-syntax-highlighter`.
- Markdown is rendered with `marked` and an allow-list sanitiser.
- `Image` has a fixed 3:2 crop.
- Icons load lazily from `lucide` instead of being imported from `lucide-react`.

## Write a component in the same style

Use the `--openui-*` tokens and an `oui-` class prefix, read props where they are used, and draw partial props without throwing:

```tsx
import { defineComponent, useIsStreaming } from "openui-solid";
import { openuiLibrary } from "openui-solid-ui";
import { For, Show } from "solid-js";
import { z } from "zod/v4";

export const KeyValue = defineComponent({
  name: "KeyValue",
  props: z.object({
    title: z.string().optional(),
    rows: z.array(z.object({ key: z.string(), value: z.string() })),
  }),
  description: "A short list of labelled values",
  component: (p) => {
    const isStreaming = useIsStreaming();
    return (
      <section class="oui-key-value" aria-busy={isStreaming() ? "true" : undefined}>
        <Show when={p.props.title}>
          {(title) => <h3 class="oui-key-value__title">{title()}</h3>}
        </Show>
        <dl class="oui-key-value__list">
          <For each={p.props.rows ?? []} keyed={false}>
            {(row) => (
              <>
                <dt>{row().key}</dt>
                <dd>{row().value ?? ""}</dd>
              </>
            )}
          </For>
        </dl>
      </section>
    );
  },
});

// Allowed inside a Card, next to the standard components.
export const myLibrary = openuiLibrary.extend({
  components: { add: [{ component: KeyValue, slots: ["Card.children"] }] },
});
```

```css
.oui-key-value__list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--openui-space-xs) var(--openui-space-l);
  color: var(--openui-text);
}
.oui-key-value__list dt {
  color: var(--openui-text-muted);
}
```

`<For keyed={false}>` draws rows by position, so a row that streams in mounts only itself and a row whose text grows updates in place.

## Credits

The component schemas, descriptions, prompt text and examples come from [OpenUI](https://github.com/thesysdev/openui) by Thesys (MIT); their licence notice is included in [LICENSE](LICENSE).

## License

[MIT](LICENSE)
