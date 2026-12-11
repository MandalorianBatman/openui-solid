# openui-solid-ui

OpenUI's standard component library as Solid 2 components for [`openui-solid`](../solid-lang): 82 components (layout, content, forms, tables, charts, card blocks) with the same schemas and system prompt as `@openuidev/react-ui`, so one model answer renders here and in React.

**Links:** [OpenUI Lang docs](https://openui.com/docs/openui-lang) | [GitHub repo](https://github.com/MandalorianBatman/openui-solid)

## Install

Not on npm yet: use it from this repo's workspace, as [`examples/solid-chat`](../../examples/solid-chat) does (a `"workspace:*"` dependency; see the [root README](../../README.md#usage)). Once published:

```bash
pnpm add openui-solid openui-solid-ui zod solid-js @solidjs/web
```

**Peer dependencies:** `solid-js ^2.0.0`, `@solidjs/web ^2.0.0`, `zod ^3.25.0 || ^4.0.0`

This package builds on [`openui-solid`](../solid-lang) and `@openuidev/lang-core` 1.3 (OpenUI Lang 1.0).

## Overview

`openui-solid-ui` is the ready-made component set for `openui-solid`:

1. **A library** (`openuiLibrary`) with every standard OpenUI component, ready to pass to `<Renderer>`.
2. **A system prompt** from `openuiLibrary.prompt(openuiPromptOptions)`, identical to the one `@openuidev/react-ui` 0.20.3 generates (36,143 characters).
3. **Styles** in `openui-solid-ui/styles.css`, using the `oui-` class prefix.

## Quick Start

```tsx
import { Renderer } from "openui-solid";
import { openuiLibrary, openuiPromptOptions } from "openui-solid-ui";
import "openui-solid-ui/styles.css";

const systemPrompt = openuiLibrary.prompt(openuiPromptOptions); // server side

<Renderer response={text()} isStreaming={streaming()} library={openuiLibrary} />;
```

## API Reference

### Library

- `openuiLibrary`: the library of all 82 components.
- `openuiComponentGroups`: the components grouped for the prompt.

### Prompt Options

- `openuiPromptOptions`: the options to pass to `openuiLibrary.prompt(...)`.
- `openuiExamples`: OpenUI's prompt examples.
- `openuiAdditionalRules`: the additional rules the prompt carries.

### Rendering Helpers

- `Markdown`: the Markdown renderer the text components use.

### Styles

- `openui-solid-ui/styles.css`: the stylesheet for every component.

## Documentation

- [OpenUI Lang guide](https://openui.com/docs/openui-lang)
- [Language specification 1.0](https://openui.com/docs/openui-lang/specification)
- [Source on GitHub](https://github.com/MandalorianBatman/openui-solid/tree/main/packages/solid-ui)

## Credits

The component schemas, prompt text and examples come from [OpenUI](https://github.com/thesysdev/openui) by Thesys (MIT); their license notice is included in [LICENSE](LICENSE).

## License

[MIT](LICENSE)
