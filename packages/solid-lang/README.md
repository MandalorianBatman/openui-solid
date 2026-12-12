# openui-solid

Solid 2 bindings for OpenUI Lang. Define model-renderable Solid components, generate prompts from those definitions, and render streamed OpenUI Lang in a Solid app.

**Links:** [OpenUI Lang docs](https://openui.com/docs/openui-lang) | [GitHub repo](https://github.com/MandalorianBatman/openui-solid)

## Install

Not on npm yet: use it from this repo's workspace, as [`examples/solid-chat`](../../examples/solid-chat) does (a `"workspace:*"` dependency; see the [root README](../../README.md#usage)). Once published:

```bash
pnpm add openui-solid zod solid-js @solidjs/web
```

**Peer dependencies:** `solid-js ^2.0.0`, `@solidjs/web ^2.0.0`, `zod ^3.25.0 || ^4.0.0`

This package runs on `@openuidev/lang-core` 1.3 (OpenUI Lang 1.0). Parsing, state, queries, actions and error collection run in lang-core's renderer runtime (`@openuidev/lang-core/runtime`); this package is the Solid view layer over it.

## Overview

`openui-solid` brings the OpenUI Lang runtime to Solid:

1. **Define Solid components** that a model is allowed to call, with Zod schemas for props.
2. **Generate prompts** from the component library.
3. **Render streamed output** with `<Renderer>` as OpenUI Lang arrives.

## Quick Start

```tsx
import { createLibrary, defineComponent, RenderNode, Renderer } from "openui-solid";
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

// Built once at module scope: every message shares the library and its cached schema.
export const library = createLibrary({ components: [Panel], root: "Panel" });

// Server side: the system prompt that teaches the model these components.
const systemPrompt = library.prompt();

// Client side: draw the answer while it streams.
<Renderer response={text()} isStreaming={streaming()} library={library} onAction={(e) => {}} />;
```

Solid idioms throughout: read `p.props.x` in JSX (never destructure), use `<RenderNode value={...} />` for child slots so streamed children stay mounted, and `useStateField(() => p.props.name, () => p.props.value)` for inputs that may be bound to a `$variable`. For a ready-made component set, use [`openui-solid-ui`](../solid-ui).

## API Reference

### Component Definition

- `defineComponent({ name, props, description, component })`: one component the model may call.
- `createLibrary({ components, root })`: a library, with `.prompt()` for the system prompt, `.extend(...)` to derive a new library and `.toJSONSchema()`.
- `action`, `defineAction`, `defineFunction`, `steps`, `tagSchemaId` and the types `ComponentRenderProps`, `Library`, `PromptOptions`, `ToolDescriptor`.

### Renderer and slots

- `Renderer`: the component to render a streamed response. Props are `RendererProps`: `response`, `isStreaming`, `library`, `onAction`, `toolProvider`, `onError` and more.
- `RendererRoot`, `RendererContent`, `RendererDefaultContent`, `RendererQueryLoading`, `RendererQueryError`, `RendererRetry`: the slots to compose your own loading and error views.
- `useRendererQuery()` reads the query state (`RendererQueryState`).
- `RenderNode`, `ElementRenderer`, `renderNode`: render child slots inside a component.

### Context

- `useOpenUI`, `useTriggerAction`, `useIsStreaming`, `useIsQueryLoading`, `useRenderNode`: read the renderer's state from inside a component.
- `useGetFieldValue`, `useSetFieldValue`, `useSetDefaultValue`, `useFormName`: form state helpers, with `OpenUIContext` and `FormNameContext`.

### State Fields and Reactive Props

- `useStateField(name, value)`: bind an input to a `$variable`.
- `reactive`, `isReactiveAssign`, and the types `ReactiveAssign`, `StateField`.

### Form Validation

- `createFormValidation`, `FormValidationContext`, `useFormValidation`.
- `builtInValidators`, `parseRules`, `parseStructuredRules`, `validate`.

### Actions

- `BuiltinActionType`, `ACTION_STEPS`, and the types `ActionEvent`, `ActionPlan`, `ActionStep`, `LibraryActionEvent`.

### Runtime and Parser Re-exports

- `extractToolResult`, `isElementNode`, `ToolNotFoundError`, and the types `ElementNode`, `ToolProvider`, `OpenUIError`, `ParseResult`.
- `buildMessage`, `parseMessage`, `createParser`, `createStreamingParser`, `mergeStatements`, `generatePrompt`, `generateSystemPrompt`.

## Known differences

- Server rendering: `renderToString` draws the program once. The runtime mounts and commits only on the client, so `$state` defaults and `initialState` are applied there, and no callback (`onAction`, `onStateUpdate`, `onError`, `onParseResult`) is called on the server.
- Server rendering: a component that throws is contained by its element boundary and drawn as nothing; the rest of the program still renders.

## Documentation

- [OpenUI Lang guide](https://openui.com/docs/openui-lang)
- [Language specification 1.0](https://openui.com/docs/openui-lang/specification)
- [Source on GitHub](https://github.com/MandalorianBatman/openui-solid/tree/main/packages/solid-lang)

## License

[MIT](LICENSE)
