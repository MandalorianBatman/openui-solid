import { createSignal, flush, Show, type Element } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";
import { createLibrary, defineComponent } from "../library.js";
import {
  Renderer,
  RendererContent,
  RendererQueryError,
  RendererQueryLoading,
  RendererRetry,
  type RendererProps,
} from "../Renderer.js";
import { Stack } from "./fixtures/components.js";
import { mount, settle as settleRounds } from "./fixtures/render.js";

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
      `"<div class="openui-renderer" style="position: relative;" aria-busy="true"><div role="status" aria-label="Loading data" style="position:absolute;top:8px;right:8px;width:16px;height:16px;border:2px solid #e5e7eb;border-top-color:#3b82f6;border-radius:50%;z-index:10"></div><!----><div style="transition: opacity 0.2s; opacity: 0.7;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div></div>"`,
    );

    pending.resolve({ count: 3 });
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="openui-renderer" style="position: relative;"><!----><div style="transition: opacity 0.2s; opacity: 1;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">3</span></div></div></div>"`,
    );
  });

  it("shows a notice with Retry while a query fails, keeping the answer drawn", async () => {
    let calls = 0;
    let gate = deferred<unknown>();
    const container = mount(() => (
      <Renderer
        response={PROGRAM}
        library={library}
        isStreaming={false}
        toolProvider={{
          listRows: () => {
            calls++;
            return gate.promise;
          },
        }}
      />
    ));
    await settle();
    gate.reject(new Error("boom"));
    await settle();
    const stack = container.querySelector('[data-kind="stack"]');
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="openui-renderer" style="position: relative;"><!----><div role="alert" class="openui-renderer__error" style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: var(--openui-danger);"><span class="openui-renderer__error-message">Some data could not be loaded.</span><button class="openui-renderer__retry" type="button">Retry</button></div><div style="transition: opacity 0.2s; opacity: 1;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div></div>"`,
    );

    const before = calls;
    gate = deferred<unknown>();
    container.querySelector<HTMLButtonElement>(".openui-renderer__retry")!.click();
    await settle();
    expect(calls).toBe(before + 1);

    gate.resolve({ count: 4 });
    await settle();
    expect(container.querySelector('[role="alert"]')).toBeNull();
    // The same answer stayed mounted throughout.
    expect(container.querySelector('[data-kind="stack"]')).toBe(stack);
    expect(stack?.textContent).toBe("hello4");
  });

  describe("spinner", () => {
    afterEach(() => {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
      vi.unstubAllGlobals();
    });

    /** Mounts a Renderer whose query stays pending; returns the spinner's `animate` calls. */
    async function spin(reducedMotion: boolean) {
      // jsdom has neither the Web Animations API nor matchMedia: stand-ins record their use.
      const cancel = vi.fn();
      const animate = vi.fn(() => ({ cancel }));
      Object.defineProperty(HTMLElement.prototype, "animate", {
        value: animate,
        configurable: true,
      });
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: reducedMotion && query === "(prefers-reduced-motion: reduce)",
      }));
      const [show, setShow] = createSignal(true);
      mount(() => (
        <Show when={show()}>
          <Renderer
            response={PROGRAM}
            library={library}
            toolProvider={{ listRows: () => new Promise(() => {}) }}
          />
        </Show>
      ));
      await settle();
      const unmount = () => {
        setShow(false);
        flush();
      };
      return { animate, cancel, unmount };
    }

    it("turns without adding a stylesheet to the document, and stops when unmounted", async () => {
      const styles = document.head.querySelectorAll("style").length;
      const { animate, cancel, unmount } = await spin(false);
      expect(document.head.querySelectorAll("style")).toHaveLength(styles);
      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate).toHaveBeenCalledWith(
        [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
        { duration: 600, iterations: Infinity },
      );
      unmount();
      expect(cancel).toHaveBeenCalledTimes(1);
    });

    it("stands still when the user prefers reduced motion", async () => {
      const { animate } = await spin(true);
      expect(animate).not.toHaveBeenCalled();
    });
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
      `"<div class="content" style="transition: opacity 0.2s; opacity: 0.7;" aria-busy="true"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div><div role="status" aria-label="Loading data" style="position:absolute;top:8px;right:8px;width:16px;height:16px;border:2px solid #e5e7eb;border-top-color:#3b82f6;border-radius:50%;z-index:10"></div><button type="button" disabled="">Retry</button>"`,
    );

    pending.resolve({ count: 5 });
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="content" style="transition: opacity 0.2s; opacity: 1;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">5</span></div></div><button type="button" disabled="">Retry</button>"`,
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
      `"<div class="content" style="transition: opacity 0.2s; opacity: 1;" hidden=""><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div><p class="failed">failed</p><button type="button">Retry</button>"`,
    );

    const retry = container.querySelector("button")!;
    expect(retry.disabled).toBe(false);
    const before = calls;
    gate = deferred<unknown>();
    retry.click();
    await settle();
    expect(calls).toBe(before + 1);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="content" style="transition: opacity 0.2s; opacity: 0.7;" hidden="" aria-busy="true"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div><p class="failed">failed</p><button type="button" disabled="">Retry</button>"`,
    );

    gate.resolve({ count: 9 });
    await settle();
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="content" style="transition: opacity 0.2s; opacity: 1;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">9</span></div></div><button type="button" disabled="">Retry</button>"`,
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
      `"<i class="custom-loading">loading</i><button class="retry" type="button" disabled="">Again</button><div class="openui-renderer extra" style="position: relative;" aria-busy="true"><b class="custom-loader">wait</b><!----><div style="transition: opacity 0.2s; opacity: 0.7;"><div data-kind="stack"><span data-kind="text">hello</span><span data-kind="text">0</span></div></div></div>"`,
    );
  });
});

describe("Renderer props", () => {
  it("keep the drawn nodes when a host spreads a changing props object", async () => {
    const [props, setProps] = createSignal<RendererProps>({
      response: 'root = Stack([Text("a"), Text("b")])',
      library,
    });
    const container = mount(() => <Renderer {...props()} />);
    await settle();
    const nodes = [...container.querySelectorAll("*")];
    // The same element objects, not equal-looking ones.
    const kept = () => [...container.querySelectorAll("*")].every((node, i) => node === nodes[i]);

    setProps({ response: 'root = Stack([Text("a"), Text("b")])', library, isStreaming: false });
    await settle();
    expect(kept()).toBe(true);

    setProps({ response: 'root = Stack([Text("a"), Text("c")])', library });
    await settle();
    expect(container.textContent).toBe("ac");
    expect(kept()).toBe(true);
  });
});

describe("Renderer children", () => {
  const AB = 'root = Stack([Text("a"), Text("b")])';

  it("are created once and drawn in place of the default content", async () => {
    let bodies = 0;
    function Custom() {
      bodies++;
      return <i>custom</i>;
    }
    const container = mount(() => (
      <Renderer response={AB} library={library}>
        <Custom />
      </Renderer>
    ));
    await settle();
    expect(container.innerHTML).toBe("<i>custom</i>");
    expect(bodies).toBe(1);
  });

  it("find the Renderer from the slots among them", async () => {
    const container = mount(() => (
      <Renderer response={AB} library={library}>
        <Renderer.Content class="mine" />
      </Renderer>
    ));
    await settle();
    expect(container.querySelector(".mine")?.textContent).toBe("ab");
  });

  it("show the default content when a wrapper forwards no children", async () => {
    function Wrap(p: { children?: Element }) {
      return (
        <Renderer response={AB} library={library}>
          {p.children}
        </Renderer>
      );
    }
    const container = mount(() => (
      <>
        <Wrap />
        <Renderer {...{ response: AB, library, children: undefined }} />
      </>
    ));
    await settle();
    expect(container.querySelectorAll(".openui-renderer")).toHaveLength(2);
    expect(container.textContent).toBe("abab");
  });

  it("switch with a condition, mounting the default content once per switch", async () => {
    const [custom, setCustom] = createSignal(false);
    let mounts = 0;
    const Counted = defineComponent({
      name: "Counted",
      props: z.object({}),
      description: "Counts its mounts",
      component: () => {
        mounts++;
        return <span>default</span>;
      },
    });
    const counted = createLibrary({ components: [Stack, Counted], root: "Stack" });
    const container = mount(() => (
      <Renderer response="root = Stack([Counted()])" library={counted}>
        {custom() && <i>custom</i>}
      </Renderer>
    ));
    await settle();
    expect(container.textContent).toBe("default");
    expect(mounts).toBe(1);

    setCustom(true);
    await settle();
    expect(container.innerHTML).toBe("<i>custom</i>");

    setCustom(false);
    await settle();
    expect(container.textContent).toBe("default");
    expect(mounts).toBe(2);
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

describe("Renderer slot attributes", () => {
  it("forward HTML attributes to their root element and keep their own", async () => {
    const pending = deferred<unknown>();
    const focused: string[] = [];
    const container = mount(() => (
      <Renderer.Root
        response={PROGRAM}
        library={library}
        toolProvider={{ listRows: () => pending.promise }}
      >
        <RendererContent
          id="answer"
          class="content"
          style={{ color: "red", opacity: 0.2 }}
          aria-label="Answer"
          data-testid="content"
        />
        <Renderer.DefaultContent id="default" class="extra" style={{ margin: "4px" }} data-x="1" />
        <RendererRetry
          id="retry"
          aria-describedby="answer"
          data-testid="retry"
          onFocus={() => focused.push("retry")}
        >
          Again
        </RendererRetry>
      </Renderer.Root>
    ));
    await settle();

    const content = container.querySelector<HTMLElement>("#answer")!;
    expect(content.className).toBe("content");
    expect(content.getAttribute("aria-label")).toBe("Answer");
    expect(content.dataset["testid"]).toBe("content");
    expect(content.getAttribute("aria-busy")).toBe("true");
    // The slot's own dimming wins over the given style; the rest of it applies.
    expect(content.style.color).toBe("red");
    expect(content.style.opacity).toBe("0.7");

    const defaults = container.querySelector<HTMLElement>("#default")!;
    expect(defaults.className).toBe("openui-renderer extra");
    expect(defaults.dataset["x"]).toBe("1");
    expect(defaults.style.margin).toBe("4px");
    expect(defaults.style.position).toBe("relative");

    const retry = container.querySelector<HTMLButtonElement>("#retry")!;
    expect(retry.type).toBe("button");
    expect(retry.disabled).toBe(true);
    expect(retry.getAttribute("aria-describedby")).toBe("answer");
    expect(retry.dataset["testid"]).toBe("retry");
    retry.dispatchEvent(new FocusEvent("focus"));
    expect(focused).toEqual(["retry"]);
  });
});
