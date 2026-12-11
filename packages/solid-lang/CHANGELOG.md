# openui-solid

## 0.1.0

### Minor Changes

- Initial release. A Solid 2 renderer for OpenUI Lang 1.0 on `@openuidev/lang-core` 1.3's renderer runtime (`@openuidev/lang-core/runtime`). It has `<Renderer>` with slots (`RendererRoot`, `RendererContent`, `RendererQueryLoading`, `RendererQueryError`, `RendererRetry`), `defineComponent` and `createLibrary`, `<RenderNode>` for streaming child slots, `useStateField`, form validation, `$state`, queries and mutations, action plans, custom actions, library functions, structured errors through `onError`, and an element error boundary that keeps the last valid render. It passes OpenUI's 1.0 conformance fixtures.
