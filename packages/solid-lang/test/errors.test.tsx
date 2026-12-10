// Element error boundaries: a component that throws is reported through onError, and the report
// clears once it renders again, also when the error came from an update, not the first render.
import type { OpenUIError } from "@openuidev/lang-core";
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { useTriggerAction } from "../src/context.js";
import { createLibrary, defineComponent } from "../src/library.js";
import { Renderer } from "../src/Renderer.js";
import { RenderNode } from "../src/RenderNode.js";

const Stack = defineComponent({
  name: "Stack",
  props: z.object({ children: z.array(z.any()) }),
  description: "Container",
  component: (p) => (
    <div>
      <RenderNode value={p.props.children} />
    </div>
  ),
});

/** Throws when amount is not a number: `null.toFixed` in its JSX. */
const Money = defineComponent({
  name: "Money",
  props: z.object({ amount: z.any() }),
  description: "Amount",
  component: (p) => <span data-kind="money">{(p.props.amount as number).toFixed(2)}</span>,
});

const Btn = defineComponent({
  name: "Btn",
  props: z.object({ label: z.string(), action: z.any().optional() }),
  description: "Button",
  component: (p) => {
    const trigger = useTriggerAction();
    return (
      <button type="button" onClick={() => trigger(p.props.label, undefined, p.props.action)}>
        {p.props.label}
      </button>
    );
  },
});

const library = createLibrary({ components: [Stack, Money, Btn], root: "Stack" });

const PROGRAM = `$a = 5
root = Stack([Money($a), Btn("bad", Action([@Set($a, null)])), Btn("good", Action([@Set($a, 7)]))])`;

let dispose: (() => void) | undefined;
afterEach(() => dispose?.());

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((r) => setTimeout(r, 0));
  }
  flush();
};

describe("element error boundaries", () => {
  it("reports an error thrown on update, and clears it once the element renders again", async () => {
    const reports: OpenUIError[][] = [];
    const container = document.createElement("div");
    dispose = render(
      () => (
        <Renderer
          response={PROGRAM}
          library={library}
          isStreaming={false}
          onError={(errors) => reports.push(errors)}
        />
      ),
      container,
    );
    await settle();
    expect(container.querySelector('[data-kind="money"]')?.textContent).toBe("5.00");

    const click = (label: string) =>
      [...container.querySelectorAll("button")].find((b) => b.textContent === label)!.click();

    click("bad");
    await settle();
    expect(reports.at(-1)?.map((e) => e.component)).toEqual(["Money"]);

    click("good");
    await settle();
    expect(container.querySelector('[data-kind="money"]')?.textContent).toBe("7.00");
    expect(reports.at(-1)).toEqual([]);
  });

  it("draws booleans as text, as react-lang and vue-lang do", async () => {
    const container = document.createElement("div");
    dispose = render(
      () => <Renderer response="root = Stack([true, false])" library={library} />,
      container,
    );
    await settle();
    expect(container.textContent).toBe("truefalse");
  });
});
