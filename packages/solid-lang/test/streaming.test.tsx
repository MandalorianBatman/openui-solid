// Streaming quality: the answer draws while it arrives, and what is already on screen stays
// mounted (the same DOM nodes) as later chunks land.
import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../src/library.js";
import { Renderer } from "../src/Renderer.js";
import { RenderNode } from "../src/RenderNode.js";
import { useIsStreaming, useTriggerAction } from "../src/context.js";
import type { ActionEvent } from "@openuidev/lang-core";

const Stack = defineComponent({
  name: "Stack",
  props: z.object({ children: z.array(z.any()) }),
  description: "Vertical container",
  component: (p) => (
    <div data-kind="stack">
      <RenderNode value={p.props.children} />
    </div>
  ),
});

const Text = defineComponent({
  name: "Text",
  props: z.object({ text: z.string() }),
  description: "Text",
  component: (p) => <p data-kind="text">{p.props.text}</p>,
});

const Button = defineComponent({
  name: "Button",
  props: z.object({ label: z.string(), action: z.any().optional() }),
  description: "Button",
  component: (p) => {
    const trigger = useTriggerAction();
    const isStreaming = useIsStreaming();
    return (
      <button
        type="button"
        disabled={isStreaming()}
        onClick={() => trigger(p.props.label, undefined, p.props.action)}>
        {p.props.label}
      </button>
    );
  },
});

const library = createLibrary({ components: [Stack, Text, Button], root: "Stack" });

const ANSWER = [
  "root = Stack([title, body, ok])\n",
  'title = Text("Hel',
  'lo")\n',
  'body = Text("Streaming in Solid")\n',
  'ok = Button("Ship it", Action([@ToAssistant("ship")]))\n',
];

let dispose: (() => void) | undefined;
afterEach(() => dispose?.());

function mount(onAction?: (e: ActionEvent) => void) {
  const [response, setResponse] = createSignal("");
  const [streaming, setStreaming] = createSignal(true);
  const container = document.createElement("div");
  dispose = render(
    () => (
      <Renderer
        response={response()}
        isStreaming={streaming()}
        library={library}
        onAction={onAction}
      />
    ),
    container,
  );
  flush();
  let text = "";
  return {
    container,
    push(chunk: string) {
      text += chunk;
      setResponse(text);
      flush();
    },
    end() {
      setStreaming(false);
      flush();
    },
  };
}

const texts = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-kind="text"]')].map((n) => n.textContent);

describe("streaming", () => {
  it("draws each element as its statement arrives", () => {
    const s = mount();
    s.push(ANSWER[0]!);
    // The root is known, its children are not yet: an empty stack.
    expect(s.container.querySelector('[data-kind="stack"]')).not.toBeNull();
    expect(texts(s.container)).toEqual([]);

    s.push(ANSWER[1]!);
    // A string still being written shows what has arrived so far.
    expect(texts(s.container)).toEqual(["Hel"]);

    s.push(ANSWER[2]!);
    expect(texts(s.container)).toEqual(["Hello"]);

    s.push(ANSWER[3]!);
    expect(texts(s.container)).toEqual(["Hello", "Streaming in Solid"]);

    s.push(ANSWER[4]!);
    s.end();
    expect(s.container.querySelector("button")?.textContent).toBe("Ship it");
  });

  it("keeps mounted elements as the same DOM nodes while later chunks land", () => {
    const s = mount();
    s.push(ANSWER[0]!);
    const stack = s.container.querySelector('[data-kind="stack"]');
    s.push(ANSWER[1]!);
    const title = s.container.querySelector('[data-kind="text"]');
    s.push(ANSWER[2]!);
    s.push(ANSWER[3]!);
    s.push(ANSWER[4]!);
    s.end();

    // Nothing was re-created: the stack and the title are the nodes first drawn,
    // and the title's text was updated in place from "Hel" to "Hello".
    expect(s.container.querySelector('[data-kind="stack"]')).toBe(stack);
    expect(s.container.querySelector('[data-kind="text"]')).toBe(title);
    expect(title?.textContent).toBe("Hello");
  });

  it("disables interactions while streaming, then runs actions", () => {
    const onAction = vi.fn();
    const s = mount(onAction);
    for (const chunk of ANSWER) s.push(chunk);
    // While the model is still writing, components see isStreaming and disable their controls.
    expect(s.container.querySelector("button")!.disabled).toBe(true);
    s.container.querySelector("button")!.click();
    flush();
    expect(onAction).not.toHaveBeenCalled();

    s.end();
    expect(s.container.querySelector("button")!.disabled).toBe(false);
    s.container.querySelector("button")!.click();
    flush();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0]![0]).toMatchObject({
      type: "continue_conversation",
      humanFriendlyMessage: "ship",
    });
  });

  it("renders the same tree when the answer arrives one character at a time", () => {
    const full = ANSWER.join("");
    const whole = mount();
    whole.push(full);
    whole.end();
    const expected = whole.container.innerHTML;
    dispose?.();

    const s = mount();
    for (const ch of full) s.push(ch);
    s.end();
    expect(s.container.innerHTML).toBe(expected);
  });
});
