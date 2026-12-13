// Mounts the conformance library in a Solid <Renderer> and reads back what it received, drew and
// reported. Everything goes through the public component, as an application would use it.
import {
  evaluate,
  type ActionEvent,
  type OpenUIError,
  type ParseResult,
} from "@openuidev/lang-core";
import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { onTestFinished } from "vitest";
import type { ToolProviderInput } from "../../index.js";
import { Renderer } from "../../Renderer.js";
import { library, SinkContext, type Dict, type Sink } from "../fixtures/conformance.js";
import { json, summarizeElement } from "./summary.js";

export { settle } from "../fixtures/render.js";

export interface Mounted {
  container: HTMLDivElement;
  sink: Sink;
  setResponse: (text: string) => void;
  setStreaming: (streaming: boolean) => void;
  /** The last list passed to `onError`. */
  errors: () => OpenUIError[];
  /** Every list passed to `onError`, in order. */
  errorEmits: OpenUIError[][];
  parse: () => ParseResult | null;
  events: ActionEvent[];
  /** Every state passed to `onStateUpdate`. */
  states: Dict[];
  /** Exceptions that escaped the Renderer: a conforming one reports instead of throwing. */
  thrown: unknown[];
}

export interface MountOptions {
  response?: string;
  streaming?: boolean;
  tools?: ToolProviderInput;
  initialState?: Dict;
}

/** Program cases are read at stream end before any query returns: every tool exists and never answers. */
const PENDING_TOOLS = new Proxy({} as Record<string, () => Promise<unknown>>, {
  get: (_target, name) => (typeof name === "string" ? () => new Promise(() => {}) : undefined),
  has: () => true,
});

/** The Renderer is disposed, and its container removed, when the current test finishes. */
export function mountRenderer(options: MountOptions = {}): Mounted {
  const [response, setResponse] = createSignal(options.response ?? "");
  const [streaming, setStreaming] = createSignal(options.streaming ?? false);
  const container = document.createElement("div");
  document.body.append(container);
  const sink: Sink = {};
  let parseResult: ParseResult | null = null;
  const mounted: Mounted = {
    container,
    sink,
    setResponse: (text) => attempt(() => setResponse(text)),
    setStreaming: (value) => attempt(() => setStreaming(value)),
    errors: () => mounted.errorEmits.at(-1) ?? [],
    errorEmits: [],
    parse: () => parseResult,
    events: [],
    states: [],
    thrown: [],
  };

  function attempt(update: () => void) {
    try {
      update();
      flush();
    } catch (error) {
      mounted.thrown.push(error);
    }
  }

  let dispose = () => {};
  attempt(() => {
    dispose = render(
      () => (
        <SinkContext value={sink}>
          <Renderer
            response={response()}
            isStreaming={streaming()}
            library={library}
            toolProvider={options.tools ?? PENDING_TOOLS}
            initialState={options.initialState}
            onError={(errors) => mounted.errorEmits.push(errors)}
            onParseResult={(result) => (parseResult = result)}
            onAction={(event) => mounted.events.push(event)}
            onStateUpdate={(state) => mounted.states.push(json(state) as Dict)}
          />
        </SinkContext>
      ),
      container,
    );
  });
  onTestFinished(() => {
    dispose();
    container.remove();
  });
  return mounted;
}

/** What a mounted Renderer produced, in the canonical form of the fixtures. */
export function canonical(mounted: Mounted) {
  const parse = mounted.parse();
  const root = mounted.sink.root?.();
  const ctx = mounted.sink.ctx;
  const domTypes = [...mounted.container.querySelectorAll("[data-oui]")].map((el) =>
    el.getAttribute("data-oui")!,
  );
  return {
    root: root
      ? summarizeElement(root.type, root.props, (ast) =>
          ctx ? evaluate(ast, ctx.evaluationContext) : null,
        )
      : null,
    errors: mounted.errors().map(({ code, statementId }) => ({ code, statementId })),
    errorObjects: mounted.errors().map((error) => ({ ...error, path: error.path || undefined })),
    unresolved: parse?.meta.unresolved ?? [],
    orphans: parse?.meta.orphaned ?? [],
    incomplete: parse?.meta.incomplete ?? false,
    state: json(parse?.stateDeclarations ?? {}),
    domTypes,
  };
}

// ─── The user's side: real DOM events on the rendered controls ───

function control<T extends HTMLElement>(mounted: Mounted, attribute: string, id: string): T {
  const el = mounted.container.querySelector<T>(`[${attribute}="${id}"]`);
  if (!el) throw new Error(`nothing rendered for ${id}`);
  return el;
}

export function clickButton(mounted: Mounted, id: string) {
  control(mounted, "data-click", id).dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

export function typeInto(mounted: Mounted, id: string, text: string) {
  const input = control<HTMLInputElement>(mounted, "data-input", id);
  input.value = text;
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
}
