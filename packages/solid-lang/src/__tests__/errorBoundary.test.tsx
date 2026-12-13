// Element error boundaries (react-lang ElementErrorBoundary; vue-lang errorBoundary.test.ts and
// svelte-lang boundary.test.ts): a component that throws keeps its element's last good render on
// screen, is reported through onError once streaming is over, and is tried again when the
// element, the streaming flag or the store and query results change.
import type { OpenUIError } from "@openuidev/lang-core";
import { reactive, type ToolProviderInput } from "@openuidev/lang-core/runtime";
import { createEffect, createSignal, flush, onCleanup } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { useSetDefaultValue, useTriggerAction } from "../context.js";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { RenderNode } from "../RenderNode.js";
import { useStateField } from "../useStateField.js";
import { Stack, Text } from "./fixtures/components.js";
import { mount, settle } from "./fixtures/render.js";

// Fragile throws for the text "boom", while `failing` is set unless its text is "new", and while
// `outside` is set. `outside` is a plain variable: Solid does not see it change, so only the
// boundary's own triggers try the element again. A signal it read re-runs it by itself.
const [failing, setFailing] = createSignal(false);
let outside = false;
const check = (text: string) => {
  if (text === "boom") throw new Error("bad text");
  if (failing() && text !== "new") throw new Error("bad state");
  if (outside) throw new Error("bad outside state");
  return text;
};
const Fragile = defineComponent({
  name: "Fragile",
  props: z.object({ text: z.string() }),
  description: "Fragile",
  component: (p) => <b>{check(p.props.text)}</b>,
});

/** Throws from an effect, not from its JSX, when its text is "boom". */
const Effectful = defineComponent({
  name: "Effectful",
  props: z.object({ text: z.string() }),
  description: "Throws in an effect",
  component: (p) => {
    createEffect(
      () => p.props.text,
      (text) => {
        if (text === "boom") throw new Error("effect failed");
      },
    );
    return <b>{p.props.text}</b>;
  },
});

/** Throws while `broken` is truthy: `broken` is a state value, so state changes break it. */
const Gauge = defineComponent({
  name: "Gauge",
  props: z.object({ label: z.string(), broken: z.any() }),
  description: "Breaks on state",
  component: (p) => (
    <b>
      {(() => {
        if (p.props.broken) throw new Error("broken");
        return p.props.label;
      })()}
    </b>
  ),
});

/** Joins its rows: throws when they are missing. */
const Rows = defineComponent({
  name: "Rows",
  props: z.object({ rows: z.any() }),
  description: "Rows",
  component: (p) => <i>{(p.props.rows as number[]).join(",")}</i>,
});

const Box = defineComponent({
  name: "Box",
  props: z.object({ label: z.string(), children: z.array(z.any()).optional() }),
  description: "Box",
  component: (p) => (
    <div data-label={p.props.label}>
      {p.props.label}
      <RenderNode value={p.props.children} />
    </div>
  ),
});

const Field = defineComponent({
  name: "Field",
  props: z.object({ name: z.string(), value: reactive(z.any().optional()) }),
  description: "Field",
  component: (p) => {
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    return (
      <input
        name={field.name}
        value={String(field.value ?? "")}
        onInput={(e) => field.setValue(e.currentTarget.value)}
      />
    );
  },
});

/** A button whose click handler throws. */
const Clicky = defineComponent({
  name: "Clicky",
  props: z.object({ label: z.string() }),
  description: "Throws when clicked",
  component: (p) => {
    useTriggerAction();
    return (
      <button
        type="button"
        onClick={() => {
          throw new Error("click failed");
        }}
      >
        {p.props.label}
      </button>
    );
  },
});

/** Live instances of Sidecar, and how often its mount effect ran. */
const sidecar = { live: 0, mounts: 0 };

/** Saves a default through onStateUpdate, counts its effect and instances, and draws its text. */
const Sidecar = defineComponent({
  name: "Sidecar",
  props: z.object({ name: z.string(), value: z.string(), text: z.string() }),
  description: "Side effects",
  component: (p) => {
    sidecar.live++;
    onCleanup(() => sidecar.live--);
    useSetDefaultValue({
      name: () => p.props.name,
      defaultValue: () => p.props.value,
      shouldTriggerSaveCallback: true,
    });
    createEffect(
      () => undefined,
      () => {
        sidecar.mounts++;
      },
    );
    return <b>{check(p.props.text)}</b>;
  },
});

const library = createLibrary({
  components: [Stack, Text, Fragile, Effectful, Gauge, Rows, Box, Field, Clicky, Sidecar],
  root: "Stack",
});

beforeEach(() => {
  setFailing(false);
  outside = false;
  flush();
});

function view(
  response: string,
  options: { isStreaming?: boolean; toolProvider?: ToolProviderInput } = {},
) {
  const errors: OpenUIError[][] = [];
  const [text, setText] = createSignal(response);
  const [streaming, setStreaming] = createSignal(options.isStreaming ?? false);
  const container = mount(() => (
    <Renderer
      response={text()}
      isStreaming={streaming()}
      library={library}
      toolProvider={options.toolProvider}
      onError={(e) => errors.push(e)}
    />
  ));
  return {
    container,
    errors,
    /** The codes of the latest onError call. */
    codes: () => (errors.at(-1) ?? []).map((e) => e.code),
    async update(next: { response?: string; isStreaming?: boolean }) {
      if (next.response !== undefined) setText(next.response);
      if (next.isStreaming !== undefined) setStreaming(next.isStreaming);
      await settle();
    },
    async type(name: string, value: string) {
      const input = container.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
    },
    bold: () => container.querySelector("b")?.textContent,
  };
}

describe("an element whose component throws", () => {
  it("keeps the last good render, and recovers when the element changes", async () => {
    const v = view('root = Stack([Fragile("ok"), Text("sibling")])', { isStreaming: true });
    await settle();
    expect(v.bold()).toBe("ok");

    await v.update({ response: 'root = Stack([Fragile("boom"), Text("sibling")])' });
    expect(v.bold()).toBe("ok");
    expect(v.container.querySelector('[data-kind="text"]')?.textContent).toBe("sibling");

    await v.update({ response: 'root = Stack([Fragile("fine"), Text("sibling")])' });
    expect(v.bold()).toBe("fine");

    // The last good render is now "fine".
    await v.update({ response: 'root = Stack([Fragile("boom"), Text("sibling")])' });
    expect(v.bold()).toBe("fine");
  });

  it("shows the last good element with its own component when the new one has another type", async () => {
    const v = view('root = Stack([Box("one")])');
    await settle();
    await v.update({ response: 'root = Stack([Fragile("boom")])' });
    expect(v.container.querySelector('[data-label="one"]')?.textContent).toBe("one");
    expect(v.bold()).toBeUndefined();
    expect(v.codes()).toEqual(["render-error"]);
  });

  it("keeps the last good render when the component throws in an effect", async () => {
    const v = view('root = Stack([Effectful("one")])');
    await settle();
    await v.update({ response: 'root = Stack([Effectful("boom")])' });
    expect(v.bold()).toBe("one");
    expect(v.codes()).toEqual(["render-error"]);
  });

  it("keeps the last good render of an effect that throws through retries, then recovers", async () => {
    const program = (text: string) =>
      `$q = ""\nroot = Stack([Effectful("${text}"), Field("q", $q)])`;
    const v = view(program("one"));
    await settle();
    await v.update({ response: program("boom") });
    expect(v.bold()).toBe("one");
    expect(v.codes()).toEqual(["render-error"]);

    // Each keystroke retries the element: its body renders, then its effect throws again.
    for (const text of ["a", "ab"]) {
      await v.type("q", text);
      expect(v.bold()).toBe("one");
      expect(v.codes()).toEqual(["render-error"]);
    }

    await v.update({ response: program("two") });
    expect(v.bold()).toBe("two");
    expect(v.codes()).toEqual([]);
  });

  it("reports a failure on first render, and draws nothing for it", async () => {
    const v = view('root = Stack([Fragile("boom"), Text("sibling")])');
    await settle();
    expect(v.bold()).toBeUndefined();
    expect(v.container.textContent).toBe("sibling");
    expect(v.errors.at(-1)).toEqual([
      {
        source: "runtime",
        code: "render-error",
        component: "Fragile",
        message: "Component Fragile render failed: bad text",
      },
    ]);
  });

  it("does not report while streaming, and retries and reports when the stream ends", async () => {
    const v = view('root = Stack([Fragile("boom")])', { isStreaming: true });
    await settle();
    expect(v.errors.flat()).toEqual([]);
    await v.update({ isStreaming: false });
    expect(v.codes()).toEqual(["render-error"]);
  });

  it("reports a failure on its own update, without a gap while retried, until it renders again", async () => {
    const v = view('$q = ""\nroot = Stack([Fragile("ok"), Field("q", $q)])');
    await settle();
    setFailing(true);
    await settle();
    expect(v.codes()).toEqual(["render-error"]);
    const failedAt = v.errors.length;

    // A state change retries it: still failing, so no onError([]) in between.
    await v.type("q", "a");
    expect(v.codes()).toEqual(["render-error"]);
    expect(v.errors.slice(failedAt - 1).every((e) => e.length > 0)).toBe(true);

    // Solid re-runs what threw when a signal it read changes: fixed, it renders again.
    setFailing(false);
    await settle();
    expect(v.codes()).toEqual([]);
    expect(v.bold()).toBe("ok");
  });

  it("tries a failed element again when a query result arrives, whose props do not change", async () => {
    let resolve: (value: unknown) => void = () => {};
    outside = true;
    const v = view(
      'd = Query("load", {}, {n: 0})\nroot = Stack([Fragile("ok"), Text("n=" + d.n)])',
      {
        toolProvider: { load: () => new Promise((r) => (resolve = r)) },
      },
    );
    await settle();
    expect(v.codes()).toEqual(["render-error"]);
    // Fixed outside Solid's sight: nothing tries it again yet.
    outside = false;
    await settle();
    expect(v.codes()).toEqual(["render-error"]);
    expect(v.bold()).toBeUndefined();

    resolve({ n: 1 });
    await settle();
    expect(v.codes()).toEqual([]);
    expect(v.bold()).toBe("ok");
    expect(v.container.querySelector('[data-kind="text"]')?.textContent).toBe("n=1");
  });

  it("renders a new element after it failed on its own update", async () => {
    const v = view('root = Stack([Fragile("ok")])');
    await settle();
    setFailing(true);
    await settle();
    expect(v.codes()).toEqual(["render-error"]);
    await v.update({ response: 'root = Stack([Fragile("new")])' });
    expect(v.bold()).toBe("new");
    expect(v.codes()).toEqual([]);
  });

  it("keeps reporting a broken element when only a sibling changes", async () => {
    const v = view('root = Stack([Fragile("boom"), Box("a")])');
    await settle();
    await v.update({ response: 'root = Stack([Fragile("boom"), Box("b")])' });
    expect(v.container.textContent).toBe("b");
    expect(v.codes()).toEqual(["render-error"]);
  });

  it("keeps reporting a broken element while the user types", async () => {
    const v = view('$q = ""\nroot = Stack([Fragile("boom"), Field("q", $q)])');
    await settle();
    await v.type("q", "hello");
    expect(v.container.querySelector("input")?.value).toBe("hello");
    expect(v.codes()).toEqual(["render-error"]);
  });

  it("keeps the same last good render through retries that fail again, then recovers", async () => {
    const v = view('$q = ""\nroot = Stack([Fragile("ok"), Field("q", $q)])');
    await settle();
    await v.update({ response: '$q = ""\nroot = Stack([Fragile("boom"), Field("q", $q)])' });
    const shown = v.container.querySelector("b");
    expect(shown?.textContent).toBe("ok");
    expect(v.codes()).toEqual(["render-error"]);

    // Each keystroke retries the element, which throws again.
    for (const text of ["a", "ab"]) {
      await v.type("q", text);
      expect(v.container.querySelector("b")).toBe(shown);
      expect(shown?.textContent).toBe("ok");
      expect(v.codes()).toEqual(["render-error"]);
    }

    await v.update({ response: '$q = ""\nroot = Stack([Fragile("fine"), Field("q", $q)])' });
    expect(v.bold()).toBe("fine");
    expect(v.codes()).toEqual([]);
  });

  it("keeps the last good render when state breaks the element, and renders once it is fixed", async () => {
    const v = view('$broken = ""\nroot = Stack([Gauge("ok", $broken), Field("b", $broken)])');
    await settle();
    // The last good node carries the props it was drawn with, so it draws as before.
    await v.type("b", "yes");
    expect(v.bold()).toBe("ok");
    expect(v.codes()).toEqual(["render-error"]);
    await v.type("b", "");
    expect(v.bold()).toBe("ok");
    expect(v.codes()).toEqual([]);
  });

  it("mounts its last good render as a second instance, which repeats no write or tool call", async () => {
    sidecar.live = 0;
    sidecar.mounts = 0;
    const load = vi.fn(async () => ({ t: "ok" }));
    const onStateUpdate = vi.fn();
    const program = (text: string) =>
      `d = Query("load", {}, {t: "..."})\nroot = Stack([Sidecar("s", "x", ${text})])`;
    const [response, setResponse] = createSignal(program("d.t"));
    const container = mount(() => (
      <Renderer
        response={response()}
        library={library}
        toolProvider={{ load }}
        onStateUpdate={onStateUpdate}
      />
    ));
    await settle();
    const bold = () => [...container.querySelectorAll("b")].map((b) => b.textContent);
    expect(bold()).toEqual(["ok"]);
    expect(sidecar).toEqual({ live: 1, mounts: 1 });
    expect(onStateUpdate.mock.calls).toEqual([[{ s: { value: "x", componentType: undefined } }]]);
    expect(load).toHaveBeenCalledTimes(1);

    // The failed instance stays mounted behind the fallback, which mounts the last good node
    // afresh: its body and effects run again. Its default is already stored, so nothing is
    // saved again, and the query belongs to the program, so the tool is not called again.
    setResponse(program('"boom"'));
    await settle();
    expect(bold()).toEqual(["ok"]);
    expect(sidecar).toEqual({ live: 2, mounts: 2 });
    expect(onStateUpdate).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);

    // Recovered: the fallback's instance is disposed, and the failed one renders again.
    setResponse(program('"fine"'));
    await settle();
    expect(bold()).toEqual(["fine"]);
    expect(sidecar).toEqual({ live: 1, mounts: 2 });
    expect(onStateUpdate).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("draws nothing when its last good render throws too, and leaves its parent drawn", async () => {
    const v = view('root = Stack([Box("parent", [Fragile("ok")])])');
    await settle();
    expect(v.bold()).toBe("ok");
    // The signal that breaks the element breaks its last good node as well.
    setFailing(true);
    await settle();
    expect(v.bold()).toBeUndefined();
    expect(v.container.querySelector('[data-label="parent"]')?.textContent).toBe("parent");
    expect(v.codes()).toEqual(["render-error"]);
    setFailing(false);
    await settle();
    expect(v.bold()).toBe("ok");
    expect(v.codes()).toEqual([]);
  });

  it("drops its error when it is removed", async () => {
    const v = view('root = Stack([Fragile("boom")])');
    await settle();
    expect(v.codes()).toEqual(["render-error"]);
    await v.update({ response: 'root = Stack([Box("gone")])' });
    expect(v.container.textContent).toBe("gone");
    expect(v.codes()).toEqual([]);
  });

  it("drops an old error when a streamed response fails on the way and ends valid", async () => {
    const v = view('root = Stack([Fragile("boom")])');
    await settle();
    expect(v.codes()).toEqual(["render-error"]);
    await v.update({ isStreaming: true, response: 'root = Stack([Fragile("boom")])' });
    const beforeEnd = v.errors.length;
    await v.update({ isStreaming: false, response: 'root = Stack([Fragile("valid")])' });
    expect(v.bold()).toBe("valid");
    expect(
      v.errors
        .slice(beforeEnd)
        .flat()
        .map((e) => e.code),
    ).not.toContain("render-error");
  });

  it("forgets a failure when the element loses its component, and renders it again later", async () => {
    // A new library starts a new message, so the component is taken from the same library.
    const own = library.extend({});
    const fragile = own.components["Fragile"]!;
    const components = own.components as Record<string, unknown>;
    const errors: OpenUIError[][] = [];
    const [text, setText] = createSignal('root = Stack([Fragile("boom")])');
    const container = mount(() => (
      <Renderer response={text()} library={own} onError={(e) => errors.push(e)} />
    ));
    await settle();
    expect(errors.at(-1)?.map((e) => e.code)).toEqual(["render-error"]);

    components["Fragile"] = { ...fragile, component: undefined };
    setText('root = Stack([Fragile("boom!")])');
    await settle();
    expect(container.textContent).toBe("");
    expect(errors.at(-1)).toEqual([]);

    components["Fragile"] = fragile;
    setText('root = Stack([Fragile("back")])');
    await settle();
    expect(container.querySelector("b")?.textContent).toBe("back");
    expect(errors.at(-1)).toEqual([]);
  });
});

describe("errors outside rendering", () => {
  let uncaught: unknown[];
  const onWindowError = (event: ErrorEvent) => {
    uncaught.push(event.error);
    event.preventDefault();
  };
  beforeEach(() => {
    uncaught = [];
    window.addEventListener("error", onWindowError);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    window.removeEventListener("error", onWindowError);
    vi.restoreAllMocks();
  });

  it("leaves an error thrown in an event handler to the app, and keeps the element", async () => {
    const v = view('root = Stack([Clicky("press")])');
    await settle();
    v.container.querySelector("button")!.click();
    await settle();
    expect(uncaught).toEqual([new Error("click failed")]);
    expect(v.container.querySelector("button")?.textContent).toBe("press");
    expect(v.errors.flat()).toEqual([]);
  });
});

describe("an element reading a query result after a stream", () => {
  const program = (field: string) =>
    `root = Stack([Rows(q.${field})])\nq = Query("load", {}, {rows: []})`;
  const renderErrors = (errors: OpenUIError[][]) =>
    errors.flat().filter((e) => e.code === "render-error");

  it("reports nothing when it fails only until its query registers", async () => {
    let resolve!: (value: unknown) => void;
    const v = view(program("rows"), {
      isStreaming: true,
      toolProvider: { load: () => new Promise((r) => (resolve = r)) },
    });
    await settle();
    await v.update({ isStreaming: false });
    expect(v.container.textContent).toBe("");
    resolve({ rows: [1, 2] });
    await settle();
    expect(v.container.textContent).toBe("1,2");
    expect(renderErrors(v.errors)).toEqual([]);
    expect(v.errors.at(-1)).toEqual([]);
  });

  it("reports a failure that lasts once its query registered", async () => {
    const v = view(program("missing"), {
      isStreaming: true,
      toolProvider: { load: () => new Promise(() => {}) },
    });
    await settle();
    await v.update({ isStreaming: false });
    expect(v.codes()).toEqual(["render-error"]);
  });
});
