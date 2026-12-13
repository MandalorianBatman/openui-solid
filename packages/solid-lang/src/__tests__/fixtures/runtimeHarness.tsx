// A small form library and a mount helper for the runtime tests: props are driven by a signal, as
// a host app would, and the user types through real DOM events.
import { action, type ActionPlan, type OpenUIError, type ParseResult } from "@openuidev/lang-core";
import { reactive } from "@openuidev/lang-core/runtime";
import { render } from "@solidjs/web";
import { createSignal, flush, untrack } from "solid-js";
import { onTestFinished, vi } from "vitest";
import * as z from "zod/v4";
import {
  FormNameContext,
  useFormName,
  useGetFieldValue,
  useOpenUI,
  useSetDefaultValue,
  useSetFieldValue,
  useTriggerAction,
  type OpenUIContextValue,
} from "../../context.js";
import { createLibrary, defineComponent } from "../../library.js";
import { Renderer, type RendererProps } from "../../Renderer.js";
import { RenderNode } from "../../RenderNode.js";
import { useStateField } from "../../useStateField.js";
import { Stack, Text } from "./components.js";
import { settle } from "./render.js";

/** A form: its fields are stored under its name. */
export const Form = defineComponent({
  name: "Form",
  props: z.object({ name: z.string(), children: z.array(z.any()) }),
  description: "Form",
  component: (p) => (
    <FormNameContext value={() => p.props.name}>
      <form data-kind="form" data-name={p.props.name}>
        <RenderNode value={p.props.children} />
      </form>
    </FormNameContext>
  ),
});

/** A text input bound to a `$variable` or a form field. */
export const Field = defineComponent({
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

/**
 * Persists `value` as its field's default and shows the field's current value ("unset" while
 * there is none). The button empties the field.
 */
export const Defaulted = defineComponent({
  name: "Defaulted",
  props: z.object({
    name: z.string(),
    value: z.string().optional(),
    save: z.boolean().optional(),
  }),
  description: "Field with a default",
  component: (p) => {
    const getFieldValue = useGetFieldValue();
    const setFieldValue = useSetFieldValue();
    const formName = useFormName();
    useSetDefaultValue({
      formName,
      componentType: "Defaulted",
      name: () => p.props.name,
      defaultValue: () => p.props.value,
      shouldTriggerSaveCallback: untrack(() => p.props.save),
    });
    return (
      <>
        <output data-name={p.props.name}>
          {String(getFieldValue(formName(), p.props.name) ?? "unset")}
        </output>
        <button
          type="button"
          onClick={() => setFieldValue(formName(), "Defaulted", p.props.name, undefined)}
        >
          Empty
        </button>
      </>
    );
  },
});

/** A button that triggers its action, or just its label. */
export const Btn = defineComponent({
  name: "Btn",
  props: z.object({ label: z.string(), action: action().optional() }),
  description: "Button",
  component: (p) => {
    const trigger = useTriggerAction();
    const formName = useFormName();
    return (
      <button
        type="button"
        onClick={() => trigger(p.props.label, formName(), p.props.action as ActionPlan | undefined)}
      >
        {p.props.label}
      </button>
    );
  },
});

/** The context of the last Probe drawn. */
export const probed: { ctx?: OpenUIContextValue } = {};

/** Captures the context it is drawn under. */
export const Probe = defineComponent({
  name: "Probe",
  props: z.object({}),
  description: "Captures the OpenUI context",
  component: () => {
    probed.ctx = useOpenUI();
    return <i data-kind="probe" />;
  },
});

export const library = createLibrary({
  root: "Stack",
  components: [Stack, Text, Form, Field, Defaulted, Btn, Probe],
});

const HOST_KEYS = [
  "response",
  "library",
  "isStreaming",
  "initialState",
  "toolProvider",
  "queryLoader",
  "onAction",
  "onStateUpdate",
  "onError",
  "onParseResult",
] as const;

/** What a host app passes to the Renderer, driven from the test. */
export type HostProps = Pick<RendererProps, (typeof HOST_KEYS)[number]>;

/**
 * Mounts a Renderer whose props the test changes with `set`, and records what it calls. Passing
 * no `isStreaming` leaves it at the Renderer's default.
 */
export function mountHost(response: string | null, initial: Partial<HostProps> = {}) {
  const onStateUpdate = vi.fn<(state: Record<string, unknown>) => void>();
  const onError = vi.fn<(errors: OpenUIError[]) => void>();
  const onParseResult = vi.fn<(result: ParseResult | null) => void>();
  const onAction = vi.fn();
  const initialProps: Partial<HostProps> = {
    response,
    library,
    onStateUpdate,
    onError,
    onParseResult,
    onAction,
    ...initial,
  };
  // One signal per prop, as separate JSX attributes would give: changing one leaves the others'
  // readers alone.
  const signals = new Map(
    HOST_KEYS.map((key) => [key, createSignal<unknown>(() => initialProps[key])]),
  );
  const read = <K extends keyof HostProps>(key: K) => signals.get(key)![0]() as HostProps[K];
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => (
      <Renderer
        response={read("response")}
        library={read("library") ?? library}
        isStreaming={read("isStreaming")}
        initialState={read("initialState")}
        toolProvider={read("toolProvider")}
        queryLoader={read("queryLoader")}
        onAction={read("onAction")}
        onStateUpdate={read("onStateUpdate")}
        onError={read("onError")}
        onParseResult={read("onParseResult")}
      />
    ),
    container,
  );
  let mounted = true;
  /** Removes the message, as a host does when it leaves the page. */
  const unmount = () => {
    if (!mounted) return;
    mounted = false;
    dispose();
    container.remove();
  };
  onTestFinished(unmount);

  /** Changes props the way a host re-renders: the rest stay as they were. */
  const set = async (patch: Partial<HostProps>) => {
    for (const key of Object.keys(patch) as (keyof HostProps)[]) {
      signals.get(key)![1](() => patch[key]);
    }
    flush();
    await settle();
  };
  const input = (name: string) =>
    container.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  /** The user types `text` into an input. */
  const type = async (name: string, text: string) => {
    const el = input(name);
    el.value = text;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  };
  const click = async (label: string) => {
    const button = [...container.querySelectorAll("button")].find((b) => b.textContent === label);
    if (!button) throw new Error(`no button labelled ${label}`);
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await settle();
  };
  const output = (name: string) =>
    container.querySelector(`output[data-name="${name}"]`)?.textContent;
  /** The texts drawn by Text components. */
  const texts = () =>
    [...container.querySelectorAll('[data-kind="text"]')].map((t) => t.textContent);
  const lastErrors = () => onError.mock.lastCall?.[0];
  return {
    container,
    unmount,
    set,
    input,
    type,
    click,
    output,
    texts,
    lastErrors,
    onStateUpdate,
    onError,
    onParseResult,
    onAction,
  };
}

export type Host = ReturnType<typeof mountHost>;
