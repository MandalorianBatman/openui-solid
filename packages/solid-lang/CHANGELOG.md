# openui-solid

## Unreleased

### Changes

- `onError` and `onParseResult` may read signals and props. They run untracked, so a callback that reads a reactive value no longer logs `STRICT_READ_UNTRACKED` in development.
- State reads are fine-grained. The runtime's store is reconciled into a Solid store, so `getFieldValue(form, name)`, `useGetFieldValue()`, `useStateField` and `useSetDefaultValue` re-run only when their own field changes: a keystroke in a 20-field form re-runs one field's reader instead of twenty. Two exceptions: a reader also re-runs when its field's stored `componentType` changes, and a reader of a field in a form that has no entry yet re-runs once when any field of that form is first written. Only a tracked read walks the value to follow its nested changes; a read in an event handler does not. Form validation errors are a Solid store too: reading `errors[name]` tracks that field alone. Values are unchanged: they still come from the runtime, not from store proxies.
- `OpenUIContextValue.epoch` is deprecated. It still follows every store and query change; read `getFieldValue`, `storeSnapshot` or `querySnapshot` instead.
- A failed element is tried again when its node changes, when streaming starts or ends, or when the state or the query results really change (no longer on every notification).
- `renderNode` takes an accessor: `p.renderNode(() => p.props.children)` follows streaming updates in place, as `<RenderNode value={...} />` does. A plain value still works and is read once.
- The element error boundary keeps the last good render on screen when a component throws on an update, also through retries that fail again (including a component whose effect throws again on each retry), and reports the error once streaming is over. While it shows, the component is mounted a second time (the failed instance stays alive behind it), so its body and effects run again; nothing is stored or fetched twice.
- Without children, `Renderer` shows a notice with a Retry button when a query fails (`RendererDefaultContent`). Its text is English; compose the slots for other wording.
- The slots (`Renderer.Content`, `Renderer.DefaultContent`, `Renderer.Retry`) forward HTML attributes to their root element. Their prop types are exported: `RendererContentProps`, `RendererDefaultContentProps`, `RendererRetryProps`.
- A host that spreads a new props object into `Renderer` on every change keeps the drawn DOM.
- `Renderer` shows its default content when its children draw nothing (`undefined`, `null`, `false`, an empty array), so a wrapper that forwards `props.children` without being given any, or `{cond() && <X />}` while `cond()` is false, shows the answer. Its children are created once. For a Renderer that draws only its children, use `Renderer.Root`.
- The default spinner turns with the Web Animations API and adds no global stylesheet; it stands still under `prefers-reduced-motion`.
- `onError` and `onParseResult` are delivered after the flush that drew the render, once the DOM shows it (`onStateUpdate` stays synchronous with the write that causes it). On an update they arrive one microtask after the synchronous `flush()`: a host or test that does `set(); flush(); expect(onError)` must await a microtask first. An error thrown by either reaches the app's error boundary around the `Renderer`.
- Types: `getFieldValue` returns `unknown` (was `any`), and a `Library` holds its component renderers with their props type erased (`ComponentRenderer<never>`), with no `any`.

## 0.1.0

### Minor Changes

- First version. A Solid 2 renderer for OpenUI Lang 1.0 on `@openuidev/lang-core` 1.3's renderer runtime (`@openuidev/lang-core/runtime`). It has `<Renderer>` with slots (`RendererRoot`, `RendererContent`, `RendererQueryLoading`, `RendererQueryError`, `RendererRetry`), `defineComponent` and `createLibrary`, `<RenderNode>` for streaming child slots, `useStateField`, form validation, `$state`, queries and mutations, action plans, custom actions, library functions, structured errors through `onError`, and an element error boundary that keeps the last valid render. It passes OpenUI's 1.0 conformance fixtures.
