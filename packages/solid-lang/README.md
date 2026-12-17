# openui-solid

Solid 2 bindings for [OpenUI Lang](https://openui.com/docs/openui-lang). Define the Solid components a model may use, generate the system prompt that teaches them, and draw the model's answer with `<Renderer>` while it streams.

Parsing, evaluation, `$state`, queries, mutations and actions run in OpenUI's own runtime, `@openuidev/lang-core` 1.3 (`@openuidev/lang-core/runtime`). This package is the Solid view layer over it, built the same way as the official Vue, Svelte and Angular bindings, with the same public API (`src/index.ts`, checked by `src/__tests__/exports.test.ts`). For a ready-made component set, use [`openui-solid-ui`](../solid-ui).

**Links:** [OpenUI Lang docs](https://openui.com/docs/openui-lang) | [Specification 1.0](https://openui.com/docs/openui-lang/specification) | [Conformance report](../../spec/CONFORMANCE.md) | [Repository](https://github.com/MandalorianBatman/openui-solid)

## Install

```bash
pnpm add openui-solid zod solid-js@^2 @solidjs/web@^2
```

pnpm 11 and later install the packages and then exit with code 1 and `ERR_PNPM_IGNORED_BUILDS`: they do not run the `postinstall` script of `@openuidev/lang-core` (OpenUI's install telemetry), and the packages work without it. pnpm 9 and 10 exit 0. To leave the script off and exit 0, put this in `pnpm-workspace.yaml` (a new file is fine) and run `pnpm install`:

```yaml
allowBuilds:
  "@openuidev/lang-core": false
```

For a single install, add `--ignore-scripts` to the `pnpm add` command instead.

Requirements: `solid-js` ^2.0 and `@solidjs/web` ^2.0 (Solid 1.x is not supported), `zod` ^3.25 or ^4. Its one dependency is `@openuidev/lang-core`. For the ready-made components, add [`openui-solid-ui`](../solid-ui). To use the package from a clone of this repository instead, see [Use it in your app](../../README.md#use-it-in-your-app) in the root README.

## Define components and a library

A component has a name, a Zod schema for its props, a description for the model, and a Solid component that draws it. The schema's key order is the positional argument order in OpenUI Lang (`Metric("Revenue", 12, "k")`).

```tsx
import { createLibrary, defineComponent, RenderNode } from "openui-solid";
import { z } from "zod/v4";

const Metric = defineComponent({
  name: "Metric",
  props: z.object({
    label: z.string().describe("What is measured"),
    value: z.number(),
    unit: z.string().optional(),
  }),
  description: "One number with its label",
  component: (p) => (
    <div class="metric">
      <span>{p.props.label}</span>
      <strong>
        {p.props.value ?? "…"} {p.props.unit ?? ""}
      </strong>
    </div>
  ),
});

const Note = defineComponent({
  name: "Note",
  props: z.object({ text: z.string() }),
  description: "A short remark",
  component: (p) => <p class="note">{p.props.text}</p>,
});

const Panel = defineComponent({
  name: "Panel",
  props: z.object({
    title: z.string(),
    children: z.array(z.union([Metric.ref, Note.ref])),
  }),
  description: "A titled group of metrics and notes",
  component: (p) => (
    <section>
      <h2>{p.props.title ?? ""}</h2>
      <RenderNode value={p.props.children} />
    </section>
  ),
});

// At module scope: build it once (see "Rules for apps").
export const library = createLibrary({ components: [Panel, Metric, Note], root: "Panel" });
```

`library.extend(...)` derives a new library and leaves the base untouched. It can `add`, `override` and `remove` components, and `add` functions and actions. An added component can join a parent's slot, which must be a union of components:

```tsx
const Badge = defineComponent({
  name: "Badge",
  props: z.object({ text: z.string() }),
  description: "A short status label",
  component: (p) => <span class="badge">{p.props.text}</span>,
});

export const withBadges = library.extend({
  components: { add: [{ component: Badge, slots: ["Panel.children"] }] },
});
```

### What a component receives

The component is called with one object, `p`:

- `p.props`: the element's evaluated props. Read them where they are used (`{p.props.title}` in JSX, or inside a memo or effect); never destructure them, because a read in the component body happens once.
- `p.renderNode`: draws a parsed value (see the next section).
- `p.statementId`: the statement the element came from (`"header"` for `header = CardHeader(...)`), or `undefined` for an inline element.

**Props are partial while the answer streams,** whatever the schema says. Any prop may still be `undefined`, a string may be half-written and an array may be missing its last items. Draw what is there and do not throw on what is not (`p.props.title ?? ""`). Once streaming ends, the props are complete. A component runs once per mount: later chunks update its props in place, they do not call the component again.

## Draw children

Use `<RenderNode value={...} />` for a slot. It draws an element, a string, number or boolean, or an array of those, and keeps every child mounted while chunks arrive: an array is drawn by position, so a chunk that appends a child mounts only that child.

```tsx
component: (p) => (
  <section>
    <RenderNode value={p.props.children} />
  </section>
);
```

Where a function call suits better, pass an **accessor** to `renderNode`:

```tsx
export const Row = defineComponent({
  name: "Row",
  props: z.object({ children: z.array(Metric.ref) }),
  description: "Metrics side by side",
  component: (p) => <div class="row">{p.renderNode(() => p.props.children)}</div>,
});
```

The plain-value form, `p.renderNode(p.props.children)` (the React and Vue form), also works, but it reads the value once: in JSX the whole call runs again whenever the value changes, which re-creates every child on each chunk. `src/__tests__/renderNode.test.tsx` streams ten leaves through each form: `<RenderNode value>` and `renderNode(() => value)` mount each leaf once, the plain-value form re-creates them on every chunk.

## Generate the system prompt and JSON Schema

```ts
export const systemPrompt = library.prompt({
  preamble: "You are a reporting assistant.",
  additionalRules: ["Use one Panel per topic."],
});

export const schema = library.toJSONSchema();
```

`prompt()` writes the component signatures, descriptions and the OpenUI Lang rules; options add a preamble, rules, examples, tools and more (`PromptOptions`). Call it on the server, where you call the model. Plain Node can import the package for this: the `node`, `worker` and `deno` export conditions point at a server build. `toJSONSchema()` describes the library for `createParser(schema, rootName)` and `createStreamingParser`, re-exported from lang-core.

## Render with `<Renderer>`

```tsx
export function Answer(props: { text: string; streaming: boolean }) {
  return (
    <Renderer
      response={props.text}
      isStreaming={props.streaming}
      library={library}
      initialState={saved}
      onStateUpdate={save}
      onAction={(event) => send(event.humanFriendlyMessage)}
      onError={(errors) => console.warn(errors)}
      onParseResult={(result) => console.log(result?.meta.incomplete)}
      class="answer"
    />
  );
}
```

| Prop            | Type                              | What it does                                                                                                                           |
| --------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `response`      | `string \| null`                  | The text received so far: OpenUI Lang, or a stored message with protocol markers.                                                      |
| `library`       | `Library`                         | From `createLibrary()`. A different library object starts a new message.                                                               |
| `isStreaming`   | `boolean`                         | `true` until the last chunk. Default `false`. While it is true, interactions are off and queries wait.                                 |
| `onAction`      | `(event) => void`                 | A component ran an action: continue the conversation, open a URL, or a custom action. Typed by the library's custom actions.           |
| `onStateUpdate` | `(state) => void`                 | State changed (a user edit or an action). Not called on mount or for declared defaults. Persist it and pass it back as `initialState`. |
| `initialState`  | `Record<string, unknown>`         | State to restore: `$`-prefixed keys are bindings, the others form state.                                                               |
| `onParseResult` | `(result) => void`                | The raw parse result, once per result, following the answer as it streams. `null` without a response.                                  |
| `onError`       | `(errors: OpenUIError[]) => void` | Structured errors, and `[]` once they are resolved. Without it, the renderer logs one `console.error`.                                 |
| `toolProvider`  | function map or MCP client        | Answers `Query(...)` and `Mutation(...)` calls.                                                                                        |
| `queryLoader`   | `Element`                         | Replaces the default spinner shown while queries load.                                                                                 |
| `class`         | `string`                          | Class of the default content's root element.                                                                                           |
| `children`      | `Element`                         | Your own layout from the slots (next section). Without children, `Renderer` draws `Renderer.DefaultContent`.                           |

**When callbacks fire.** `onError` and `onParseResult` are delivered after the flush that drew the render, once the DOM shows it (`src/__tests__/commitTiming.test.tsx`); an error thrown by either reaches the app's error boundary around the `Renderer`. `onStateUpdate` runs synchronously with the write that causes it; lang-core calls it twice per user edit with the same state, as in the Vue and Svelte bindings ([`spec/CONFORMANCE.md`](../../spec/CONFORMANCE.md#known-behaviour-inherited-from-lang-core-130)). `onAction` runs on the user's click. A new callback prop is picked up without starting the message again (`src/__tests__/callbacks.test.tsx`).

## Compose your own layout

`Renderer` without children draws `Renderer.DefaultContent`: the answer, dimmed under a spinner while queries load, and above it, when a query fails, a `role="alert"` notice that reads "Some data could not be loaded." with a Retry button. The text is English. For other wording, or another arrangement, compose the slots under `Renderer.Root`:

```tsx
export function CustomAnswer(props: { text: string; streaming: boolean }) {
  return (
    <Renderer.Root response={props.text} isStreaming={props.streaming} library={library}>
      <Renderer.QueryError>
        <p role="alert">
          The data could not be loaded. <Renderer.Retry>Try again</Renderer.Retry>
        </p>
      </Renderer.QueryError>
      <Renderer.QueryLoading>
        <p>Loading data…</p>
      </Renderer.QueryLoading>
      <Renderer.Content class="answer" />
    </Renderer.Root>
  );
}
```

| Slot                      | What it draws                                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `Renderer.Root`           | The runtime, without presentation. Takes every `Renderer` prop and renders its children.                          |
| `Renderer.Content`        | The answer. Dimmed while queries load, hidden while a query failure shows. Keeps mounted components through both. |
| `Renderer.DefaultContent` | The default layout described above, to place inside your own.                                                     |
| `Renderer.QueryLoading`   | Its children (default: the spinner or `queryLoader`) while queries load, unless a failure is showing.             |
| `Renderer.QueryError`     | Its children while a query has failed; nothing without children.                                                  |
| `Renderer.Retry`          | A `<button>` that retries the failed queries; disabled while loading or when nothing failed.                      |

`Content`, `DefaultContent` and `Retry` forward HTML attributes to their root element. Inside the root, `useRendererQuery()` returns an accessor of `{ isLoading, errors, retry, isRetrying }` for a view of your own. Each slot is also exported by name (`RendererRoot`, `RendererContent`, ...).

## A stateful input, with validation

`useStateField(name, value)` gives a component its field. When the model binds the prop to a variable (`TextField("email", "Email", $email)`) and the schema wraps it in `reactive()`, the field reads and writes `$email`; otherwise it is a form field under the enclosing form. Reading `field.value` tracks this field alone: a keystroke in one field of a 20-field form re-runs that field's reader, not twenty (`src/__tests__/typingCost.test.tsx`).

```tsx
const TextField = defineComponent({
  name: "TextField",
  props: z.object({
    name: z.string(),
    label: z.string(),
    value: reactive(z.string().optional()),
    rules: z
      .object({ required: z.boolean().optional(), minLength: z.number().optional() })
      .optional(),
  }),
  description: "A text input",
  component: (p) => {
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const validation = useFormValidation();
    const isStreaming = useIsStreaming();
    const rules = createMemo(() => parseStructuredRules(p.props.rules));

    // Register the rules once the answer is complete, so the form's submit can validate.
    createEffect(
      () => ({ streaming: isStreaming(), name: field.name, rules: rules() }),
      ({ streaming, name, rules }) => {
        if (streaming || !validation || rules.length === 0) return;
        validation.registerField(name, rules, () => field.value);
        return () => validation.unregisterField(name);
      },
    );

    return (
      <label>
        {p.props.label}
        <input
          name={field.name}
          value={(field.value as string | undefined) ?? ""}
          disabled={isStreaming()}
          onInput={(e) => field.setValue(e.currentTarget.value)}
          onBlur={(e) => validation?.validateField(field.name, e.currentTarget.value, rules())}
        />
        <Show when={validation?.errors[field.name]}>{(error) => <small>{error()}</small>}</Show>
      </label>
    );
  },
});
```

The submit button validates the form, then runs its action with `useTriggerAction()`: a label, the form's name, and optionally an action plan from an `action()` prop. Without a plan, the action continues the conversation with the label.

```tsx
const SubmitButton = defineComponent({
  name: "SubmitButton",
  props: z.object({ label: z.string() }),
  description: "Sends the form to the assistant",
  component: (p) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const validation = useFormValidation();
    const isStreaming = useIsStreaming();
    return (
      <button
        type="button"
        disabled={isStreaming()}
        onClick={() => {
          if (validation && !validation.validateForm()) return;
          void triggerAction(p.props.label, formName());
        }}
      >
        {p.props.label}
      </button>
    );
  },
});
```

The form provides the name its fields are stored under and a validator. `createFormValidation()` wraps lang-core's field validator with its errors in a Solid store, so `validation.errors[name]` tracks one field:

```tsx
export const SimpleForm = defineComponent({
  name: "SimpleForm",
  props: z.object({ name: z.string(), fields: z.array(TextField.ref), submit: SubmitButton.ref }),
  description: "A form with fields and a submit button",
  component: (p) => {
    const validation = createFormValidation();
    return (
      <FormValidationContext value={validation}>
        <FormNameContext value={() => p.props.name}>
          <form onSubmit={(e) => e.preventDefault()}>
            <RenderNode value={p.props.fields} />
            <RenderNode value={p.props.submit} />
          </form>
        </FormNameContext>
      </FormValidationContext>
    );
  },
});
```

With `required: true` and an empty field, the form shows "This field is required" and `onAction` is not called; once the field is filled, `onAction` receives `formState` with the form's values. `builtInValidators`, `parseRules`, `parseStructuredRules` and `validate` are re-exported from lang-core. Components that only need a default value persisted once streaming ends can call `useSetDefaultValue`.

## Actions

A component runs an action with `useTriggerAction()`, as `SubmitButton` above does. The runtime runs the plan's steps (`@Set`, `@Reset`, `@Run`, `@ToAssistant`, `@OpenUrl`) and hands host events to `onAction`: `BuiltinActionType.ContinueConversation` (send `event.humanFriendlyMessage`, with `event.formState`) and `BuiltinActionType.OpenUrl` (`event.params.url`). To give the model an action of your own, define it and add it to the library; `onAction` is then typed by it:

```tsx
const copy = defineAction({
  name: "Copy",
  description: "Copy text to the clipboard",
  params: z.object({ text: z.string() }),
});

export const actionLibrary = createLibrary({
  components: [Panel, Metric, Note],
  root: "Panel",
  actions: [copy],
});

function onAction(event: LibraryActionEvent<typeof actionLibrary>) {
  if (event.type === "Copy") void navigator.clipboard.writeText(event.params.text);
}
```

The prompt lists it as `@Copy(text: string)`. Library functions (`defineFunction`, called as `@Name(...)` in programs) are added the same way with `functions: [...]`; they must be pure.

## Tools for `Query` and `Mutation`

`toolProvider` answers the tool calls in a program, either as a map of async functions or as an MCP client (anything with `callTool`, the `McpClientLike` type):

```tsx
export const tools = {
  list_orders: async (args: Record<string, unknown>) => {
    const response = await fetch(`/api/orders?status=${String(args.status ?? "")}`);
    return response.json();
  },
};

<Renderer response={text()} library={library} toolProvider={tools} />;
<Renderer response={text()} library={library} toolProvider={mcpClient} />;
```

Queries run once the answer has finished streaming (a lang-core rule); until then a query's reference reads `null`, and components bound to it draw what they can. A failed query shows the query-error view (above) and reaches `onError` with `source: "query"`. A tool missing from the provider is a `tool-not-found` error.

## Errors and the correction loop

`onError` receives `OpenUIError[]`: `{ source, code, message, statementId?, component?, path?, toolName?, hint?, severity? }`, with `source` one of `"parser" | "runtime" | "query" | "mutation"`. `statementId` names the statement to fix and `hint` carries the fix context for the model. It is called again with `[]` when the errors are resolved. To let the model repair its answer, send the errors back once streaming is over:

```tsx
export function Corrected(props: { text: string; streaming: boolean; ask: (m: string) => void }) {
  const [errors, setErrors] = createSignal<OpenUIError[]>([]);
  const fix = () =>
    props.ask(
      "Fix these errors in your last answer:\n" +
        errors()
          .map(
            (e) =>
              `- ${e.statementId ?? "?"}: ${e.code}: ${e.message}${e.hint ? ` (${e.hint})` : ""}`,
          )
          .join("\n"),
    );
  return (
    <>
      <Renderer
        response={props.text}
        isStreaming={props.streaming}
        library={library}
        onError={setErrors}
      />
      <Show when={!props.streaming && errors().length > 0}>
        <button type="button" onClick={fix}>
          Ask the model to fix {errors().length} issue(s)
        </button>
      </Show>
    </>
  );
}
```

OpenUI's [reliability guide](https://www.openui.com/docs/openui-lang/reliability) describes the loop in more detail.

## The element error boundary

Every element has its own boundary. When a component throws on an update, its last good render stays on screen; an element that never rendered draws nothing, and the rest of the answer is unaffected. Failures are not reported while streaming, when partial props are expected; once streaming ends they reach `onError` as `render-error`. The failed element is tried again when its node changes, when streaming starts or ends, or when the state or query results change, and recovers when it renders. While the last good render shows, the component is mounted a second time (the failed instance stays alive behind it), so its body and effects run again; nothing is stored or fetched twice. Errors thrown in event handlers are left to the app. Tests: `src/__tests__/errorBoundary.test.tsx`.

## Parser, prompt and message helpers

Re-exported from lang-core for hosts that work with the text directly: `createParser`, `createStreamingParser`, `mergeStatements` (apply an edit to a program), `buildMessage` / `parseMessage` (the message protocol with markers), `generatePrompt`, `generateSystemPrompt`, `extractToolResult`, `isElementNode`, `ToolNotFoundError`, and their types.

## Rules for apps

- **Keep the library at module scope.** A new library object starts a new message: its state resets and its queries run again.
- **Pass props one by one** (`response={text()}`). Spreading a props object built afresh on every change works and keeps the drawn DOM, but every prop is read again on every change.
- **Give each component its own schema object.** The library tells components apart by their schema, so do not share one `z.object(...)` between two definitions.
- **Write components for partial props,** and read props in JSX, memos or effects, never once in the body.
- **Streaming model.** Every chunk is a new `response`. lang-core re-parses and re-evaluates the whole program, and the renderer updates only what changed: an unchanged element keeps its node, a changed element of the same type updates its props in place. The cost per chunk grows with the size of the answer; for ordinary answers this is not noticeable. The example app passes text on once per animation frame ([`frameBatch.ts`](../../examples/solid-chat/src/frameBatch.ts)), so the work per frame does not depend on how fast chunks arrive.

## Server rendering

`renderToString` of a `<Renderer>` draws the program once (`src/__tests__/ssr.test.tsx`, run by `vitest.ssr.config.ts`). The runtime mounts only on the client, so `$state` defaults and `initialState` are applied there, and no callback is called on the server; an unknown component is dropped, and errors are reported on the client. A component that throws is contained by its element boundary and the rest renders.

**Hydration.** The `dist` builds are not compiled for hydration: an app that server-renders and hydrates should compile the package from source through the `solid` export condition (Solid's Vite plugin resolves it). We checked this in Chromium on six answers, in a scratch harness that is not part of the test suite: `hydrate()` on a page compiled with `hydratable: true` completes without warnings and reuses the server's nodes. Two things differ from a client-only render until the client takes over. Markdown arrives from the server as escaped text and is drawn as HTML once the page has settled after hydration, so it can show as plain text for a moment. `$state` defaults and `initialState` are applied only on the client, so the server HTML shows empty values until the client mounts.

It works in plain Node with the packages installed:

```js
import { renderToString } from "@solidjs/web";
import { createComponent } from "solid-js";
import { Renderer } from "openui-solid";
import { openuiLibrary } from "openui-solid-ui";

const html = renderToString(() => createComponent(Renderer, { response, library: openuiLibrary }));
```

A TypeScript project without the DOM lib needs `lib: ["DOM"]` or `skipLibCheck` to type-check this, because Solid's own types reference DOM types.

## Differences from `@openuidev/react-lang`

- `renderNode` also takes an accessor, and `<RenderNode value>` is the recommended form (see [Draw children](#draw-children)).
- Context hooks return accessors: `useIsStreaming()()`, `useIsQueryLoading()()`, `useFormName()()`.
- `Renderer` takes `class` for its default content, and its slots forward HTML attributes.
- Not included, as in the Vue and Svelte bindings: provenance (`readSourceTarget`, `bindSource`), `useDataSources`, the preview renderer and observability publishing.
- Language behaviour is lang-core's: five spec deviations of lang-core 1.3.0 apply to every binding ([`spec/CONFORMANCE.md`](../../spec/CONFORMANCE.md#known-deviations-inherited-from-lang-core-130)).

## API reference

**Component definition:** `defineComponent`, `createLibrary` (`.prompt()`, `.toJSONSchema()`, `.toSpec()`, `.extend()`), `defineAction`, `defineFunction`, `action`, `steps`, `tagSchemaId`. Types: `ComponentRenderProps`, `ComponentRenderer`, `DefinedComponent`, `Library`, `LibraryDefinition`, `LibraryExtension`, `ComponentGroup`, `PromptOptions`, `SubComponentOf`, `ToolDescriptor`, `ActionRef`, `DefinedAction`, `DefinedFunction`.

**Rendering:** `Renderer` (with `.Root`, `.Content`, `.DefaultContent`, `.QueryLoading`, `.QueryError`, `.Retry`), the same slots by name (`RendererRoot`, ...), `useRendererQuery`, `RenderNode`, `renderNode`, `ElementRenderer`. Types: `RendererProps`, `RendererQueryState`, `RendererContentProps`, `RendererDefaultContentProps`, `RendererRetryProps`, `ActionConfig`, `ToolProviderInput`.

**Inside components:** `useOpenUI`, `useTriggerAction`, `useIsStreaming`, `useIsQueryLoading`, `useRenderNode`, `useGetFieldValue`, `useSetFieldValue`, `useSetDefaultValue`, `useFormName`, `OpenUIContext`, `FormNameContext`, `useStateField`, `reactive`, `isReactiveAssign`. Types: `OpenUIContextValue`, `ReactiveAssign`, `StateField`.

**Form validation:** `createFormValidation`, `FormValidationContext`, `useFormValidation`, `builtInValidators`, `parseRules`, `parseStructuredRules`, `validate`. Types: `FormValidationContextValue`, `ParsedRule`, `ValidatorFn`.

**Actions:** `BuiltinActionType`, `ACTION_STEPS`. Types: `ActionEvent`, `ActionPlan`, `ActionStep`, `LibraryActionEvent`.

**lang-core re-exports:** `extractToolResult`, `isElementNode`, `ToolNotFoundError`, `buildMessage`, `parseMessage`, `createParser`, `createStreamingParser`, `mergeStatements`, `generatePrompt`, `generateSystemPrompt`. Types: `ElementNode`, `EvaluationContext`, `LibraryJSONSchema`, `McpClientLike`, `OpenUIError`, `ParseResult`, `ToolProvider`, `BuildMessageInput`, `ComponentPromptSpec`, `ParseMessageOptions`, `ParsedMessage`, `PromptSpec`, `SystemPromptOptions`, `SystemPromptSpec`, `ToolSpec`.

## License

[MIT](LICENSE)
