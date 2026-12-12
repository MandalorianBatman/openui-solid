// Element error boundaries: a component that throws is reported through onError, on the first
// render and on an update, and the report clears once it renders again.
import type { OpenUIError } from "@openuidev/lang-core";
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { useTriggerAction } from "../context.js";
import { createLibrary, defineComponent } from "../library.js";
import { Renderer } from "../Renderer.js";
import { Stack } from "./fixtures/components.js";
import { mount, settle } from "./fixtures/render.js";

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

describe("element error boundaries", () => {
  it("reports an error thrown on update, and clears it once the element renders again", async () => {
    const reports: OpenUIError[][] = [];
    const container = mount(() => (
      <Renderer
        response={PROGRAM}
        library={library}
        isStreaming={false}
        onError={(errors) => reports.push(errors)}
      />
    ));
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

  it("reports an element that throws on first render", async () => {
    const reports: OpenUIError[][] = [];
    const container = mount(() => (
      <Renderer
        response={PROGRAM.replace("$a = 5", "$a = null")}
        library={library}
        isStreaming={false}
        onError={(errors) => reports.push(errors)}
      />
    ));
    await settle();
    expect(container.querySelector('[data-kind="money"]')).toBeNull();
    expect(reports.at(-1)?.map((e) => e.component)).toEqual(["Money"]);
  });
});
