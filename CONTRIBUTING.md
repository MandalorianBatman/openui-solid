# Contributing

Contributions are easiest to review when they are focused and come with an issue that explains the change.

## Setup

This is a pnpm workspace: the packages are in `packages/` (`solid-lang` is `openui-solid`, `solid-ui` is `openui-solid-ui`) and the examples are in `examples/`: `solid-chat` (the renderer demo) and `solid-tutor` (the public demo, an edition built on `solid-chat`). It needs Node `^22.22.2 || ^24.15.0 || >=26` (CI runs Node 22 and 24) and pnpm. The repository pins pnpm 9.15.9 through `packageManager`; a newer global pnpm switches to it automatically.

```sh
pnpm install
pnpm dev            # the solid-chat demo on http://localhost:5173; Replay mode needs no API key
```

## Commands

Run from the repository root:

| Command             | What it does                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm build`        | Builds both packages into `dist/`: the browser build, the server build (`dist/server.js`) and the type declarations. |
| `pnpm test`         | Every test in both packages, including `openui-solid`'s server-render tests (`vitest.ssr.config.ts`).                |
| `pnpm typecheck`    | Type-checks every package and the example.                                                                           |
| `pnpm lint:check`   | ESLint in every workspace package.                                                                                   |
| `pnpm format:check` | Prettier in every workspace package.                                                                                 |
| `pnpm conformance`  | Runs the conformance suite, prints the per-area table and rewrites `spec/conformance-report.json`.                   |
| `pnpm run ci`       | Lint, format check, tests and the test type-check in every package, and the example's checks.                        |

For one package, use `pnpm --filter openui-solid <script>` or `pnpm --filter openui-solid-ui <script>`; for one test file, `npx vitest run <path>` in the package folder.

**Two TypeScript versions are installed on purpose.** The packages type-check with TypeScript 7. `typescript-eslint` and `prettier-plugin-organize-imports` need TypeScript's JavaScript API, which TypeScript 7 does not ship, so they use the TypeScript 5.9 installed at the root (see the top of `eslint.config.cjs`).

## Before opening a pull request

- Keep the change focused; add or update tests when behaviour changes. A bug fix comes with a test that fails without it.
- `pnpm run ci` passes.
- If a change affects conformance, run `pnpm conformance` and commit the updated `spec/conformance-report.json`: CI runs it and fails when the file differs.
- Update the READMEs or the example when public behaviour changes, and add a line to the package's `CHANGELOG.md` under "Unreleased".

## Adding or changing a component in `openui-solid-ui`

The libraries mirror `@openuidev/react-ui`, and **the text the model sees is frozen**: `openuiLibrary.prompt(openuiPromptOptions)` and `openuiChatLibrary.prompt(openuiChatPromptOptions)` must stay byte-equal to the React library's prompts. Do not change a component's `name` or `description`, any prop name, order, type or `.describe()` text in a `schema.ts`, `rules.ts`, or the prompt options. Only the Solid component that draws a definition is free to change.

To port a component from the React library:

1. Create `src/genui-lib/<Name>/schema.ts` with the upstream schema unchanged, and `index.tsx` with `defineComponent`. Follow the existing components: read props where they are used, draw partial props without throwing, use `<RenderNode value>` for child slots, `oui-` classes and `--openui-*` tokens, and disable interaction while `useIsStreaming()` is true.
2. Add it to the library (`openuiLibrary.ts` or `openuiChatLibrary.tsx`) and its component group, as upstream does.
3. Export it by name from `src/genui-lib/components.ts`, and add the name to the list in `src/__tests__/exports.test.ts`.
4. Add a test for its behaviour next to the existing ones in `src/genui-lib/__tests__/`.

These must pass: `openuiLibrary.test.tsx` (every component defined, the prompt byte-equal, every official example streamed without render errors), `chatPrompt.test.ts` and `chatLibrary.test.tsx` for the chat library, and `exports.test.ts`.

A component that is not in the React library does not belong in `openuiLibrary` (it would change the prompt). Add it to your own library with `library.extend(...)`, as shown in the [`openui-solid-ui` README](packages/solid-ui/README.md#write-a-component-in-the-same-style).

## Regenerating fixtures

**Prompt fixtures** (`packages/solid-ui/src/genui-lib/__tests__/fixtures/`) are the prompts written by `@openuidev/react-ui` 0.20.3. To regenerate them, follow [the fixtures README](packages/solid-ui/src/genui-lib/__tests__/fixtures/README.md).

**Conformance fixtures** (`spec/fixtures/1.0/`) are copied unchanged from [thesysdev/openui](https://github.com/thesysdev/openui/tree/main/spec/fixtures/1.0). Do not edit them. To check against upstream's current fixtures without replacing them, point the suite at a checkout:

```sh
OPENUI_FIXTURES=/path/to/openui/spec/fixtures/1.0 pnpm conformance
```

The weekly "Upstream drift" workflow does this. After the fixtures or the renderer change, `pnpm conformance` rewrites `spec/conformance-report.json`; commit it with the change.

## Releasing

Both packages are published from the repository root with pnpm, not npm, because pnpm rewrites the `workspace:` ranges in `package.json` to real versions when it packs. Publish `openui-solid` first: `openui-solid-ui` depends on it.

1. Set the new version in both `package.json` files, turn "Unreleased" in each `CHANGELOG.md` into the release heading with its date, and run `pnpm run ci`.
2. `pnpm build`. (Each package's `prepack` script builds it again when you publish.)
3. `pnpm --filter openui-solid publish`
4. `pnpm --filter openui-solid-ui publish`

Both packages have `publishConfig.access` set to `public`.

## Bug reports

Use GitHub Issues. Include what you did, what you expected and what happened, the package and component or API involved, and versions (Node, Solid, browser). For a rendering problem, the OpenUI Lang text of the answer is the most useful thing to attach.
