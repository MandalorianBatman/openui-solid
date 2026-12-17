# openui-solid-ui

## 0.2.0 - 2026-12-17

### Fixed

- `InlineHeader` (heading and description) and `OptionCards` (title and subtitle) draw inline markdown (`**bold**`, `code`, links), as `@openuidev/react-ui` 0.20.3 does and as `ContextCardBlock` and `EntityList` here already did; before, a model's `**bold**` showed its asterisks. An option card is still named by its title as plain text.
- The README's install section explains why pnpm 11 and later exit with code 1 and `ERR_PNPM_IGNORED_BUILDS` after installing (they do not run the `postinstall` script of `@openuidev/lang-core`, OpenUI's install telemetry) and gives a setting that exits 0 and keeps the script off.
- Images (`Image`, `ImageBlock`, `ImageGallery`, `ImageText`, `ImageTextLarge`, image lists and the card blocks with images) and `Accordion` no longer print Solid's `STRICT_READ_UNTRACKED` development warning while an answer streams. In a Solid development build it was printed 24 times for a short streamed answer with one image and one accordion.

### Changed

- Internal cleanup with no change to the schemas, the prompts or the drawn output. The `RefComponent` type of the `CheckBoxGroup`, `Select` and `SwitchGroup` schemas has no `any`. The package entry never exported the 23 types that no file imported (such as `InlineHeaderProps`), and they are deleted. `SwitchGroup` reads its items with the same helper as `CheckBoxGroup`. An unused parameter in the radar chart is renamed.

## 0.1.0 - 2026-12-14

First release on npm.

OpenUI's component libraries as Solid 2 components for `openui-solid`, with the same schemas, names, descriptions and prompt examples as `@openuidev/react-ui`. Styles ship as `openui-solid-ui/styles.css`.

### Libraries

- The standard library: 82 components (layout, content, forms, tables, charts, card blocks). `openuiLibrary.prompt(openuiPromptOptions)` writes the same system prompt as `@openuidev/react-ui` 0.20.3.
- The chat library: `openuiChatLibrary` (root `Card`) with `openuiChatPromptOptions`, `openuiChatExamples`, `openuiChatAdditionalRules` and `openuiChatComponentGroups`. It adds `SectionBlock` (sections that open as they arrive and never override the user's choice), `FollowUpBlock` (suggestions that continue the conversation, inert while streaming) and Card `sources`, drawn as a numbered strip, with inline `[n]` citations in the card's text linking to them. `openuiChatLibrary.prompt(openuiChatPromptOptions)` writes the same system prompt as `@openuidev/react-ui` 0.20.3.
- Every component definition is exported by name, including the chat library's `Chat…` variants, so a library of your own can be composed with `createLibrary`.
- A server build: the `node`, `worker` and `deno` export conditions point at `dist/server.js`, so plain Node can import the package to generate the system prompt and `renderToString` works. On the server, markdown-backed components send escaped text; the client draws the markdown.
- Dark mode follows `prefers-color-scheme` automatically unless the root element has `data-theme="light"`; `data-theme="dark"` still works on any element.

### Markdown and code

- Markdown renders block by block: each top-level block is parsed and written to the DOM only when its own text changes, so finished paragraphs keep their nodes and a text selection while the answer streams.
- Markdown is sanitised with an allow-list of tags and attributes on a private DOMPurify instance: no scripts, styles, forms, iframes, media or SVG. Links keep only `http(s)`, `mailto` and `#fragment` targets and always open with `target="_blank" rel="noopener noreferrer"`; images load only from absolute `http(s)` URLs, lazily and without a referrer. A private `marked` instance means an app's `marked.use()` does not change what the library renders.
- `CodeBlock` highlights code with a built-in, dependency-free tokenizer (JavaScript, TypeScript, JSON, Python, shell, HTML/XML, CSS, SCSS, SQL, Go, Rust, Java, YAML), coloured by the `--openui-code-*` tokens.
- Fenced code in markdown text, streaming or finished, is highlighted with the same tokenizer when its language is one of those (up to 20,000 characters per block; anything else stays plain). The spans are written after sanitising, from escaped text, so the sanitiser allow-list is unchanged.
- Hydration: markdown that the server sent as escaped text is drawn as HTML once the page has settled after `hydrate()`, so a hydrated answer matches a client-only one (headings, lists, tables, highlighted code). Client-only renders are unchanged.
- `safeUrl` accepts only `http(s)` and same-origin paths, plus raster `data:image/` URLs for images and `mailto:` for links, and refuses forms a browser reads as another origin (`//host`).

### Components

- Images load once their URL can be complete (while streaming, an absolute `http(s)` URL that has not changed for 300 ms), retry a failed load twice, then show an "Image unavailable" state. `Image` is cropped to 3:2.
- Form fields get ids unique to the answer, so labels and `aria-describedby` point at the right element when two answers use the same field name; the submitted `name` is unchanged.
- `Table` prints cell values as written (no locale formatting), and shows a skeleton while a bound `Query` loads with no rows yet; charts do the same.
- `Tabs` follows the tab being written while streaming and returns to the first tab when the stream ends; a tab the user picked always wins.
- Lucide icons load through one dynamic import on first use, in their own chunk instead of the app's main bundle. Icon names are matched in kebab, Pascal or snake case.

### Accessibility

- `Slider` is labelled by its form control and marked invalid when its rule fails.
- `OptionCards` is a radio group with arrow-key navigation (single choice) or toggle buttons (multiple choice).
- A finished `Callout` is announced once as `alert` or `status`.
- Charts are focusable, navigable with the arrow keys, Home and End, read the focused point through a live region, and carry a visually hidden data table. Table header cells are column headers.
