# Conformance of openui-solid with OpenUI Lang 1.0

openui-solid passes 59 of 59 program cases and 12 of 12 interaction checks of OpenUI's own 1.0 conformance fixtures. Every case runs through the Solid `<Renderer>` component, not through a parser on its own.

| area       | program cases | interaction checks |
| ---------- | ------------- | ------------------ |
| actions    | 10/10         | 9/9                |
| editing    | 5/5           | -                  |
| entry      | 7/7           | -                  |
| errors     | 12/12         | -                  |
| evaluation | 9/9           | -                  |
| grammar    | 7/7           | -                  |
| state      | 5/5           | 3/3                |
| streaming  | 4/4           | -                  |
| **total**  | **59/59**     | **12/12**          |

The per-case results are in [`conformance-report.json`](./conformance-report.json). Beyond the fixtures, 71 feature tests cover the parts of the written spec that have no fixture; five of them record deviations inherited from `@openuidev/lang-core` 1.3.0 (see the last section).

## What is checked

The fixtures define two levels (`spec/fixtures/1.0/README.md`). A client can claim either.

**Level 1, program.** The case folder has `input.oui` or `chunks.json`, plus `expected.json`; editing cases also have `patch.oui`, and validation cases have `validation.json` instead of a program. The renderer must produce what `expected.json` lists:

- `root`: the tree of components and props the Solid component renderers received, with references, operators and functions evaluated at the end of the stream, and actions summarized as the README describes;
- `errors` (as a multiset of `code` and `statementId`), `unresolved` and `orphans` (as sets), `incomplete`;
- `state` (the state defaults), `statements` (editing cases) and `errorObjects` (structural fields only) when the case lists them.

Errors are compared as the `Renderer` reports them through `onError`, parser errors included. Nothing is filtered out. The `statements` of an editing case are those of the program `mergeStatements` produced, read line by line as lang-core's own conformance runner reads them; a parse result carries only their number, and the `Renderer`'s parse result must count the same. On top of `expected.json`, each run also checks that the DOM drew exactly the component types of the expected tree, and that mounting and every response or streaming change returned without throwing (an exception that escapes later, from a microtask or a timer, is not caught by the case: vitest reports it as an unhandled error and the run fails). A `*-roundtrip-*` case also serializes the tree the root component received with `jsonToOpenUI`, renders that text again, and expects the same tree.

**Level 2, interaction.** The case also has `interactions.json`. The program is mounted with test `Form`, `Input` and `Button` renderers, and the steps are replayed with real DOM events: a `click` event on the button, or a value set on the `<input>` followed by an `input` event. Tool steps change what a tool returns from then on. The host events delivered to `onAction`, the state store and the tool calls are compared with `expected`.

## Modes

Each program case runs twice, as two separate tests named `<area>/<case> (one-shot)` and `<area>/<case> (streamed)`:

- **one-shot**: the whole text is the `response` of a mounted `Renderer`. For a streaming case the text is its chunks joined, so this is the "batch parse of the joined chunks" the README asks for.
- **streamed**: `isStreaming` is on and the text grows chunk by chunk, using the case's `chunks.json` or, when it has none, 3 characters at a time; then the stream ends. The result must match `expected.json` and the DOM must be identical to the one-shot DOM.

An editing case mounts one `Renderer` with `input.oui`, then gives it the program the host produced with `mergeStatements(input, patch)`: at once (one-shot) or streamed in 3-character chunks as a new answer (streamed). A validation case (`state/005-validation-rules`) has no text to stream, so it has only the one-shot test; it runs each check through the binding's `createFormValidation`.

Interaction checks are named `<area>/<case> (interactions)`.

## Test library

The components come from the fixtures' `library.json`: the test library registers every component, action and function it lists, and implements the one function (`@Upper`) the cases call. `Form` scopes its fields, `Input` and `Button` are real form controls, and any other component draws all its props. This is the same kind of library as in react-lang's runner. Where the code lives:

| file                                                                     | role                                                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `packages/solid-lang/src/__tests__/fixtures/conformance.tsx`             | fixture files, library and test renderers                                         |
| `.../conformance/cases.ts`                                               | reads the case folders                                                            |
| `.../conformance/summary.ts`, `compare.ts`                               | the canonical form and the comparison rules of the fixtures README                |
| `.../conformance/mount.tsx`                                              | mounts a `Renderer`, reads back the tree, errors and state; dispatches DOM events |
| `.../conformance/programs.ts`, `interactions.ts`                         | the level 1 and level 2 runners                                                   |
| `.../conformance.programs.test.tsx`, `conformance.interactions.test.tsx` | one vitest test per case and mode                                                 |
| `.../spec/*.test.tsx`                                                    | feature tests, one `describe` per section of the written spec                     |

## Reproduce

From the repository root:

```
pnpm conformance
```

This runs the conformance tests and the spec feature tests with vitest's JSON reporter, prints the table above, and rewrites `spec/conformance-report.json`. The exit code is 1 when anything fails. The plain test run, `pnpm --filter openui-solid exec vitest run`, includes the same tests.

To run the suite against other fixtures, for example a fresh checkout of upstream `main`, set `OPENUI_FIXTURES` to the folder that holds `library.json`:

```
OPENUI_FIXTURES=/path/to/openui/spec/fixtures/1.0 pnpm conformance
```

## Source of the fixtures

`spec/fixtures/1.0/` is copied unchanged from [thesysdev/openui](https://github.com/thesysdev/openui/tree/main/spec/fixtures/1.0) (`main`, MIT; the licence is in `spec/fixtures/LICENSE-openui`). The repository does not record the upstream commit; the 144 files were compared byte for byte with `main` when they were vendored.

## Feature tests beyond the fixtures

`packages/solid-lang/src/__tests__/spec/` tests rules of the written spec that no fixture covers: fences and source text, lexical details, operators, the built-in functions (`@Filter`, `@Sort`, `@Round`, ...), `@Each`, query dependencies, cycles, stale results and refresh, the mutation lifecycle, tool providers, the error object, and the message markers of the prompt spec. Each `describe` is a section of the spec (`1.2 Source text`, `6.1 Queries`, ...) and each test name states the rule. They drive the same `Renderer` and use real DOM events for user input. A rule that one of the upstream cases already checks is not repeated.

## Known deviations inherited from lang-core 1.3.0

openui-solid parses and evaluates with `@openuidev/lang-core` 1.3.0, the same engine as the React, Vue and Svelte bindings. Five rules of the written spec behave differently there. They are not Solid bugs and the fixtures do not exercise them. Each is a test of the form `it.fails("known deviation (lang-core 1.3.0): <rule>", ...)` that asserts the spec's behaviour, so it starts failing, and `vitest` reports that, when lang-core fixes the behaviour.

**1. A function name without `@` is a reference (spec 1.5).** `Count(x)` is the reference `Count` followed by a parenthesized expression, so `Count` is unresolved and the call arguments are not an element.

```
root = Stack([Table([c])])
c = Col("p", [Count([1, 2]), 9])
```

Expected: data `[9]`, `Count` in `unresolved`. Observed: data `[[1, 2], 9]`; the arguments survive as an extra element.

**2. An unresolved reference in a computed array is not counted (spec 2.3).** An unresolved element is left out of an array, so `@Count` sees one element.

```
root = Stack([Table([c])])
c = Col("p", [@Count([a, b])])
a = 1
```

Expected: `[1]`. Observed: `[2]`.

**3. A nested `@Each` may reuse the variable name (spec 3.5).** The inner loop variable shadows the outer one.

```
root = Stack([@Each(outer, "x", Stack(@Each(x.kids, "x", Text(x))))])
outer = [{kids: ["a", "b"]}, {kids: ["c"]}]
```

Expected: the text `abc`. Observed: nothing is drawn; the inner variable is bound to the outer element.

**4. An argument that is invalid only at run time is a `runtime-error` (spec 3.6).** The static check passes (`n` is a reference), the value is wrong when the function is called.

```
root = Stack([Table([c])])
c = Col("p", [@Upper(n), 1])
n = {a: 1}
```

Expected: the value `null` and the error code `runtime-error`. Observed: the value `null` and `type-mismatch`.

**5. A query reads its declared defaults while the answer streams (spec 4.6).** Until the stream ends no tool is called, and the reference reads the defaults given in the third argument of `Query`.

```
root = Stack([Text(q.a)])
q = Query("t", {}, {a: "d"})
```

With `isStreaming` on, expected: the text `d`. Observed: nothing is drawn, since `q.a` reads `null`. (After the stream ends and the tool answers, the text is the result; that part conforms.)

## Known behaviour inherited from lang-core 1.3.0

Not a deviation from the written spec, which does not say how often the host hears of a change, but worth knowing: **each user edit calls `onStateUpdate` twice with the same state.** lang-core's renderer runtime calls it from `setFieldValue`, then its store listener calls it again for the same write. The Vue and Svelte bindings hand their callbacks to the same runtime (`createRendererRuntime`), so they behave the same; openui-solid passes it through unchanged rather than de-duplicating it in one binding. A test pins it (`callbacks.test.tsx`, "is called twice per user edit with the same state, as in vue-lang and svelte-lang").
