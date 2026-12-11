# OpenUI 1.0 conformance fixtures

Copied unchanged from [thesysdev/openui](https://github.com/thesysdev/openui/tree/main/spec/fixtures/1.0) (MIT, see `LICENSE-openui`).
They are OpenUI's own test cases for OpenUI Lang 1.0; `packages/solid-lang/src/__tests__/conformance.interactions.test.tsx` runs their interaction cases through the Solid `<Renderer>`, and `conformance.programs.test.tsx` in the same folder streams every program case into it. `OPENUI_FIXTURES` points the runners at another fixture folder.
