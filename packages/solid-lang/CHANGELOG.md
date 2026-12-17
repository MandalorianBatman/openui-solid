# openui-solid

## 0.2.0 - 2026-12-17

### Removed

- **Breaking:** `OpenUIContextValue.epoch`, deprecated in 0.1.0, is removed. Read `getFieldValue` (one field), `storeSnapshot` (any state) or `querySnapshot` (query results) instead.

### Fixed

- The action type that `Library`, `LibraryDefinition` and `LibraryExtension` default to is lang-core's `DefinedAction` (its `$ZodObject` params and string name) instead of `DefinedAction<any, string>`, so the package's types contain no `any`.
- The README's install section explains why pnpm 11 and later exit with code 1 and `ERR_PNPM_IGNORED_BUILDS` after installing (they do not run the `postinstall` script of `@openuidev/lang-core`, OpenUI's install telemetry) and gives a setting that exits 0 and keeps the script off.

## 0.1.0 - 2026-12-14

First release on npm.

A Solid 2 renderer for OpenUI Lang 1.0 on `@openuidev/lang-core` 1.3's renderer runtime (`@openuidev/lang-core/runtime`). It passes OpenUI's 1.0 conformance fixtures.

### Features

- `<Renderer>` with slots (`RendererRoot`, `RendererContent`, `RendererQueryLoading`, `RendererQueryError`, `RendererRetry`), `defineComponent` and `createLibrary`, `<RenderNode>` for streaming child slots, `useStateField`, form validation, `$state`, queries and mutations, action plans, custom actions, library functions and structured errors through `onError`.
- Without children, `Renderer` shows a notice with a Retry button when a query fails (`RendererDefaultContent`). Its text is English; compose the slots for other wording.
- The slots (`Renderer.Content`, `Renderer.DefaultContent`, `Renderer.Retry`) forward HTML attributes to their root element. Their prop types are exported: `RendererContentProps`, `RendererDefaultContentProps`, `RendererRetryProps`.
- `Renderer` shows its default content when its children draw nothing (`undefined`, `null`, `false`, an empty array), so a wrapper that forwards `props.children` without being given any, or `{cond() && <X />}` while `cond()` is false, shows the answer. Its children are created once. For a Renderer that draws only its children, use `Renderer.Root`.
- A host that spreads a new props object into `Renderer` on every change keeps the drawn DOM.
- The default spinner turns with the Web Animations API and adds no global stylesheet; it stands still under `prefers-reduced-motion`.
- `renderNode` takes an accessor: `p.renderNode(() => p.props.children)` follows streaming updates in place, as `<RenderNode value={...} />` does. A plain value still works and is read once.

### Reactivity and errors

- State reads are fine-grained. The runtime's store is reconciled into a Solid store, so `getFieldValue(form, name)`, `useGetFieldValue()`, `useStateField` and `useSetDefaultValue` re-run only when their own field changes: a keystroke in a 20-field form re-runs one field's reader instead of twenty. Two exceptions: a reader also re-runs when its field's stored `componentType` changes, and a reader of a field in a form that has no entry yet re-runs once when any field of that form is first written. Only a tracked read walks the value to follow its nested changes; a read in an event handler does not. Form validation errors are a Solid store too: reading `errors[name]` tracks that field alone. Values are unchanged: they still come from the runtime, not from store proxies.
- `OpenUIContextValue.epoch` is deprecated. It still follows every store and query change; read `getFieldValue`, `storeSnapshot` or `querySnapshot` instead.
- `onError` and `onParseResult` may read signals and props. They run untracked, so a callback that reads a reactive value does not log `STRICT_READ_UNTRACKED` in development.
- `onError` and `onParseResult` are delivered after the flush that drew the render, once the DOM shows it (`onStateUpdate` stays synchronous with the write that causes it). On an update they arrive one microtask after the synchronous `flush()`: a host or test that does `set(); flush(); expect(onError)` must await a microtask first. An error thrown by either reaches the app's error boundary around the `Renderer`.
- The element error boundary keeps the last good render on screen when a component throws, also on an update and through retries that fail again (including a component whose effect throws again on each retry), and reports the error once streaming is over. While it shows, the component is mounted a second time (the failed instance stays alive behind it), so its body and effects run again; nothing is stored or fetched twice.
- A failed element is tried again when its node changes, when streaming starts or ends, or when the state or the query results really change (not on every notification).

### Types

- `getFieldValue` returns `unknown`, and a `Library` holds its component renderers with their props type erased (`ComponentRenderer<never>`), with no `any`.
