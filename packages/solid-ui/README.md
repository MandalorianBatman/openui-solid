# openui-solid-ui

OpenUI's standard component library (82 components: layout, content, forms, tables, charts, card blocks) as Solid 2 components for [`openui-solid`](../solid-lang). It uses the same schemas and system prompt as `@openuidev/react-ui`, so one model answer renders here and in React.

Not on npm yet: use it from this repo's workspace, as [`examples/solid-chat`](../../examples/solid-chat) does (`"workspace:*"` dependency; see the [root README](../../README.md#use-it-in-your-solid-app)). Once published: `pnpm add openui-solid openui-solid-ui zod solid-js @solidjs/web`.

```tsx
import { Renderer } from "openui-solid";
import { openuiLibrary, openuiPromptOptions } from "openui-solid-ui";
import "openui-solid-ui/styles.css";

const systemPrompt = openuiLibrary.prompt(openuiPromptOptions); // server side

<Renderer response={text()} isStreaming={streaming()} library={openuiLibrary} />;
```

## Credits

The component schemas, prompt text and examples come from [OpenUI](https://github.com/thesysdev/openui) by Thesys (MIT); their license notice is included in [LICENSE](LICENSE).

Full documentation: see the [root README](../../README.md).
