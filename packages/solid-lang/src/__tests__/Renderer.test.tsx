import { render } from "@solidjs/web";
import type { Element } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import {
  Renderer,
  RendererContent,
  RendererQueryError,
  RendererQueryLoading,
  RendererRetry,
} from "../Renderer.js";
import { RenderNode } from "../RenderNode.js";
import { settle as settleRounds } from "./fixtures/render.js";

const Stack = defineComponent({
  name: "Stack",
  props: z.object({ children: z.array(z.any()) }),
  description: "Container",
  component: (p) => (
    <div data-kind="stack">
      <RenderNode value={p.props.children} />
    </div>
  ),
});

const Text = defineComponent({
  name: "Text",
  props: z.object({ value: z.any() }),
  description: "Text",
  component: (p) => <span data-kind="text">{String(p.props.value)}</span>,
});

const library = createLibrary({ components: [Stack, Text], root: "Stack" });

const PROGRAM = `root = Stack([Text("hello"), Text(rows.count)])
rows = Query("listRows", {}, {count: 0})`;

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const settle = () => settleRounds(4);

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
});

function mount(ui: () => Element): HTMLDivElement {
  const container = document.createElement("div");
  document.body.append(container);
  const stop = render(ui, container);
  dispose = () => {
    stop();
    container.remove();
  };
  return container;
}

describe("Renderer default content", () => {
  it("dims the content under a spinner while a query is pending", async () => {
    const pending = deferred<unknown>();
    const container = mount(() => (
      <Renderer
        response={PROGRAM}
        library={library}
        isStreaming={false}
        toolProvider={{ listRows: () => pending.promise }}
      />
    ));
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div style="position:relative" class="openui-renderer" aria-busy="true"><div role="status" aria-label="Loading data" style="position:absolute;top:8px;right:8px;width:16px;height:16px;border:2px solid #e5e7eb;border-top-color:#3b82f6;border-radius:50%;animation:openui-solid-spin 0.6s linear infinite;z-index:10"></div><div style="transition: opacity 0.2s; opacity: 0.7;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div></div>"`,
    );
    const dimmed = container.querySelector<HTMLElement>(".openui-renderer > div:last-child")!;
    expect(dimmed.style.opacity).toBe("0.7");
    expect(dimmed.style.transition).toBe("opacity 0.2s");

    const spinStyles = [...document.head.querySelectorAll("style")].filter((s) =>
      s.textContent?.includes("openui-solid-spin"),
    );
    expect(spinStyles).toHaveLength(1);
    expect(spinStyles[0]!.textContent).toBe(
      "@keyframes openui-solid-spin { to { transform: rotate(360deg); } }",
    );

    pending.resolve({ count: 3 });
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div style="position:relative" class="openui-renderer"><div style="transition: opacity 0.2s; opacity: 1;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">3</span></div></div></div>"`,
    );
  });

  it("injects the spinner keyframes only once per document", async () => {
    const pending = deferred<unknown>();
    const container = mount(() => (
      <>
        <Renderer
          response={PROGRAM}
          library={library}
          toolProvider={{ listRows: () => pending.promise }}
        />
        <Renderer
          response={PROGRAM}
          library={library}
          toolProvider={{ listRows: () => pending.promise }}
        />
      </>
    ));
    await settle();
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(2);
    const spinStyles = [...document.head.querySelectorAll("style")].filter((s) =>
      s.textContent?.includes("openui-solid-spin"),
    );
    expect(spinStyles).toHaveLength(1);
  });
});

describe("Renderer slots with default children", () => {
  function composed(toolProvider: Record<string, () => Promise<unknown>>) {
    return mount(() => (
      <Renderer.Root response={PROGRAM} library={library} toolProvider={toolProvider}>
        <RendererContent class="content" />
        <RendererQueryLoading />
        <RendererQueryError>
          <p class="failed">failed</p>
        </RendererQueryError>
        <RendererRetry />
      </Renderer.Root>
    ));
  }

  it("shows the content, the default loader and a disabled Retry while loading", async () => {
    const pending = deferred<unknown>();
    const container = composed({ listRows: () => pending.promise });
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div style="transition: opacity 0.2s; opacity: 0.7;" class="content" aria-busy="true"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div><div role="status" aria-label="Loading data" style="position:absolute;top:8px;right:8px;width:16px;height:16px;border:2px solid #e5e7eb;border-top-color:#3b82f6;border-radius:50%;animation:openui-solid-spin 0.6s linear infinite;z-index:10"></div><button type="button" disabled="">Retry</button>"`,
    );

    pending.resolve({ count: 5 });
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div style="transition: opacity 0.2s; opacity: 1;" class="content"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">5</span></div></div><button type="button" disabled="">Retry</button>"`,
    );
  });

  it("hides the content, shows the error slot and enables Retry when a query fails", async () => {
    let calls = 0;
    let gate = deferred<unknown>();
    const container = composed({
      listRows: () => {
        calls++;
        return gate.promise;
      },
    });
    await settle();
    gate.reject(new Error("boom"));
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div style="transition: opacity 0.2s; opacity: 1;" class="content" hidden=""><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div><p class="failed">failed</p><button type="button">Retry</button>"`,
    );

    const retry = container.querySelector("button")!;
    expect(retry.disabled).toBe(false);
    const before = calls;
    gate = deferred<unknown>();
    retry.click();
    await settle();
    expect(calls).toBeGreaterThan(before);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div style="transition: opacity 0.2s; opacity: 0.7;" class="content" hidden="" aria-busy="true"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div><p class="failed">failed</p><button type="button" disabled="">Retry</button>"`,
    );

    gate.resolve({ count: 9 });
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div style="transition: opacity 0.2s; opacity: 1;" class="content"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">9</span></div></div><button type="button" disabled="">Retry</button>"`,
    );
  });

  it("uses the given children for QueryLoading, Retry and the Renderer's queryLoader", async () => {
    const pending = deferred<unknown>();
    const container = mount(() => (
      <>
        <Renderer.Root
          response={PROGRAM}
          library={library}
          toolProvider={{ listRows: () => pending.promise }}
        >
          <RendererQueryLoading>
            <i class="custom-loading">loading</i>
          </RendererQueryLoading>
          <RendererRetry class="retry">Again</RendererRetry>
        </Renderer.Root>
        <Renderer
          response={PROGRAM}
          library={library}
          class="extra"
          queryLoader={<b class="custom-loader">wait</b>}
          toolProvider={{ listRows: () => pending.promise }}
        />
      </>
    ));
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<i class="custom-loading">loading</i><button type="button" class="retry" disabled="">Again</button><div style="position:relative" class="openui-renderer extra" aria-busy="true"><b class="custom-loader">wait</b><div style="transition: opacity 0.2s; opacity: 0.7;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div></div>"`,
    );
  });
});

describe("Renderer values", () => {
  it("draws booleans as text, as react-lang and vue-lang do", async () => {
    const container = mount(() => (
      <Renderer response="root = Stack([true, false])" library={library} />
    ));
    await settle();
    expect(container.textContent).toBe("truefalse");
  });
});
