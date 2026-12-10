# openui-solid

A Solid 2 renderer for [OpenUI Lang](https://www.openui.com): stream a model's answer into `<Renderer>` and get native Solid components, updated in place chunk by chunk.

Not on npm yet: use it from this repo's workspace, as [`examples/solid-chat`](../../examples/solid-chat) does (`"workspace:*"` dependency; see the [root README](../../README.md#use-it-in-your-solid-app)). Once published: `pnpm add openui-solid zod solid-js @solidjs/web`.

```tsx
import { Renderer } from "openui-solid";

<Renderer response={text()} isStreaming={streaming()} library={library} onAction={(e) => {}} />;
```

Build your own components with `defineComponent` and `createLibrary`, or use the standard set from [`openui-solid-ui`](../solid-ui).

Full documentation, the example app and test coverage: see the [root README](../../README.md).
