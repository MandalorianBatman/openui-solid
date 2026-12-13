// Solid's dev diagnostics stay silent through a whole message's life: mount, stream, a state
// write and a query result. The vite plugin enables the attribution engine in `vite dev`, which
// is what prints re-run diagnostics such as EFFECT_WRITES_OWN_SOURCE; here the test enables it.
import { reactive } from "@openuidev/lang-core/runtime";
import { createSignal, flush } from "solid-js";
import { attribution } from "solid-js/attribution";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { useStateField } from "../useStateField.js";
import { Stack, Text } from "./fixtures/components.js";
import { mount, settle } from "./fixtures/render.js";

const Field = defineComponent({
  name: "Field",
  props: z.object({ name: z.string(), value: reactive(z.string().optional()) }),
  description: "Text field",
  component: (p) => {
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    return (
      <input
        name={field.name}
        value={(field.value as string | undefined) ?? ""}
        onInput={(e) => field.setValue(e.currentTarget.value)}
      />
    );
  },
});

const library = createLibrary({ components: [Stack, Text, Field], root: "Stack" });

const ANSWER = `root = Stack([Field("q", $q), Text("Query: " + $q), Text("Rows: " + rows.count)])
$q = "start"
rows = Query("listRows", {}, {count: 0})
`;

describe("Solid dev diagnostics", () => {
  let release: () => void;
  let warn: MockInstance;
  let error: MockInstance;
  beforeEach(() => {
    // The two time-based cost checks are left out: their budgets measure this machine's speed
    // under load, not the code. Re-run counts, unstable memos and every correctness diagnostic
    // (EFFECT_WRITES_OWN_SOURCE among them) stay on.
    release = attribution.enable({ log: false, hotTime: false, wastedRecompute: false });
    warn = vi.spyOn(console, "warn");
    error = vi.spyOn(console, "error");
  });
  afterEach(() => {
    release();
    vi.restoreAllMocks();
  });

  it("prints nothing while a message mounts, streams, writes state and loads a query", async () => {
    let resolveRows!: (value: unknown) => void;
    const [response, setResponse] = createSignal("");
    const [streaming, setStreaming] = createSignal(true);
    const container = mount(() => (
      <Renderer
        response={response()}
        isStreaming={streaming()}
        library={library}
        toolProvider={{ listRows: () => new Promise((r) => (resolveRows = r)) }}
      />
    ));
    flush();
    let text = "";
    // Token-sized chunks, as a model streams them.
    for (const chunk of ANSWER.match(/[\s\S]{1,4}/g)!) {
      text += chunk;
      setResponse(text);
      flush();
    }
    setStreaming(false);
    await settle();

    const input = container.querySelector("input")!;
    input.value = "abc";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
    resolveRows({ count: 3 });
    await settle();

    expect(container.textContent).toBe("Query: abcRows: 3");
    expect(warn.mock.calls).toEqual([]);
    expect(error.mock.calls).toEqual([]);
  });

  it("prints nothing when the host's callbacks read signals and props", async () => {
    const [response, setResponse] = createSignal("");
    const [streaming, setStreaming] = createSignal(true);
    const [label, setLabel] = createSignal("host");
    const reads: string[] = [];
    const Host = (props: { stoppedAt: number }) => (
      <Renderer
        response={response()}
        isStreaming={streaming()}
        library={library}
        onError={(errors) => reads.push(`${label()}:${props.stoppedAt}:${errors.length}`)}
        onParseResult={() => reads.push(`${label()}:${props.stoppedAt}`)}
      />
    );
    mount(() => <Host stoppedAt={streaming() ? 0 : 1} />);
    flush();
    let text = "";
    // An unknown component is reported through onError once streaming is over.
    for (const chunk of `root = Stack([Nope("x")])`.match(/[\s\S]{1,4}/g)!) {
      text += chunk;
      setResponse(text);
      flush();
    }
    setStreaming(false);
    await settle();

    expect(reads.some((read) => /^host:1:[1-9]/.test(read))).toBe(true);
    expect(warn.mock.calls).toEqual([]);
    expect(error.mock.calls).toEqual([]);
  });
});
