import { render } from "@solidjs/web";
import type { OpenUIError, ToolProviderInput } from "openui-solid";
import { Renderer } from "openui-solid";
import { createSignal } from "solid-js";
import { afterEach } from "vitest";
import { openuiLibrary } from "../../../index";

export interface RenderAnswerOptions {
  isStreaming?: boolean;
  toolProvider?: ToolProviderInput;
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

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
