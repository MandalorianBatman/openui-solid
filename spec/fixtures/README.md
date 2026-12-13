# OpenUI 1.0 conformance fixtures

Copied unchanged from [thesysdev/openui](https://github.com/thesysdev/openui/tree/main/spec/fixtures/1.0) (MIT, see `LICENSE-openui`). They are OpenUI's own test cases for OpenUI Lang 1.0. Do not edit them.

`packages/solid-lang/src/__tests__/conformance.programs.test.tsx` renders every program case through the Solid `<Renderer>`, once with the whole text and once streamed, and `conformance.interactions.test.tsx` in the same folder replays the interaction cases with real DOM events. `pnpm conformance` runs both and prints the results; `OPENUI_FIXTURES` points the runners at another fixture folder. Method and results: [`../CONFORMANCE.md`](../CONFORMANCE.md).
