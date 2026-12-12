import { render } from "@solidjs/web";
import type { OpenUIError, ToolProviderInput } from "openui-solid";
import { Renderer } from "openui-solid";
import { createSignal, flush } from "solid-js";
import { afterEach } from "vitest";
import { openuiLibrary } from "../../../index.js";

export interface RenderAnswerOptions {
  isStreaming?: boolean;
  toolProvider?: ToolProviderInput;
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

/** Runs `fn` after the current test, with the rendered answers' own cleanup. */
export function onCleanup(fn: () => void) {
  cleanups.push(fn);
}

/** The messages of the runtime (render) errors among `errors`. */
export const runtimeErrors = (errors: OpenUIError[]) =>
  errors.filter((e) => e.source === "runtime").map((e) => e.message);

/** Lets queued Solid updates, effects, timers, tool promises and query refetches run. */
export async function settle(rounds = 3) {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise((r) => setTimeout(r, 0));
  }
  flush();
}

/**
 * Mounts the standard library in a Renderer. It never flushes: each test flushes and settles
 * as its own scenario needs.
 */
export function renderAnswer(initial: string, options: RenderAnswerOptions = {}) {
  const [response, setResponse] = createSignal(initial);
  const [streaming, setStreaming] = createSignal(options.isStreaming ?? false);
  const errors: OpenUIError[] = [];
  const actions: unknown[] = [];
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => (
      <Renderer
        response={response()}
        isStreaming={streaming()}
        library={openuiLibrary}
        toolProvider={options.toolProvider}
        onAction={(event) => actions.push(event)}
        onError={(e) => errors.splice(0, errors.length, ...e)}
      />
    ),
    container,
  );
  cleanups.push(() => {
    dispose();
    container.remove();
  });
  return { container, errors, actions, setResponse, setStreaming };
}

/** `renderAnswer`, flushed once so the first render is in the DOM. */
export function renderAnswerNow(initial: string, options: RenderAnswerOptions = {}) {
  const s = renderAnswer(initial, options);
  flush();
  return s;
}
