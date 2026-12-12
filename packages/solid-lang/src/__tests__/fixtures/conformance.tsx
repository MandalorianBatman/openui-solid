// The test library of OpenUI's 1.0 conformance fixtures (library.json), with the same test
// renderers react-lang's conformance runner uses: Form scopes its fields, Input and Button
// register their handlers by statement id, any other component renders all its props.
import { defineAction, markReactive, type Store } from "@openuidev/lang-core";
import fs from "node:fs";
import path from "node:path";
import { createEffect, For } from "solid-js";
import * as z from "zod/v4";
import { FormNameContext, useFormName, useOpenUI, type OpenUIContextValue } from "../../context.js";
import {
  createLibrary,
  defineComponent,
  type ComponentRenderer,
  type Library,
} from "../../library.js";
import { RenderNode } from "../../RenderNode.js";
import { useStateField } from "../../useStateField.js";

type Dict = Record<string, unknown>;
type Params = { properties?: Dict };

// OPENUI_FIXTURES points the runners at another fixture folder.
export const FIXTURES = path.resolve(
  process.env["OPENUI_FIXTURES"] ?? path.join(__dirname, "../../../../../spec/fixtures/1.0"),
);
export const read = (...p: string[]) => fs.readFileSync(path.join(FIXTURES, ...p), "utf8");
export const exists = (...p: string[]) => fs.existsSync(path.join(FIXTURES, ...p));
export const dirs = (...p: string[]) =>
  fs
    .readdirSync(path.join(FIXTURES, ...p), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

const spec = JSON.parse(read("library.json")) as {
  root: string;
  schema: { $defs: Record<string, Params>; actions?: Record<string, { params: Params }> };
  components: Record<string, { signature: string; description: string }>;
};

/** What the test renderers registered, and the live context (for reading state at the end). */
export const handlers = {
  clicks: new Map<string, () => unknown>(),
  inputs: new Map<string, (text: string) => void>(),
  ctx: null as OpenUIContextValue | null,
  reset() {
    this.clicks = new Map();
    this.inputs = new Map();
    this.ctx = null;
  },
  get store(): Store | null {
    return this.ctx?.store ?? null;
  },
};

const Generic: ComponentRenderer<Dict> = (p) => {
  handlers.ctx = useOpenUI();
  return (
    <div>
      <For each={Object.values(p.props)} keyed={false}>
        {(value) => <RenderNode value={value()} />}
      </For>
    </div>
  );
};

const RENDERERS: Record<string, ComponentRenderer<Dict>> = {
  Form: (p) => (
    <FormNameContext value={() => p.props["name"] as string}>
      <form>
        <RenderNode value={p.props["children"]} />
      </form>
    </FormNameContext>
  ),
  Input: (p) => {
    const ctx = useOpenUI();
    handlers.ctx = ctx;
    const formName = useFormName();
    const field = useStateField(
      () => p.props["name"] as string,
      () => p.props["value"],
    );
    // A form field records its componentType; a bound $variable takes the plain value.
    createEffect(
      () => p.statementId,
      (id) => {
        handlers.inputs.set(id!, (text) =>
          field.isReactive
            ? field.setValue(text)
            : ctx.setFieldValue(formName(), "input", p.props["name"] as string, text),
        );
      },
    );
    return <input readonly value={String(field.value ?? "")} />;
  },
  Button: (p) => {
    const ctx = useOpenUI();
    handlers.ctx = ctx;
    const formName = useFormName();
    createEffect(
      () => p.statementId,
      (id) => {
        handlers.clicks.set(id!, () =>
          ctx.triggerAction(p.props["label"] as string, formName(), p.props["action"] as never),
        );
      },
    );
    return <button type="button">{String(p.props["label"])}</button>;
  },
};

// Only the prop keys matter here, with the reactive mark on bindable props.
function props({ properties = {} }: Params, bindable = new Set<string>()) {
  const shape = Object.keys(properties).map((key) => {
    const s = z.any();
    if (bindable.has(key)) markReactive(s);
    return [key, s];
  });
  return z.object(Object.fromEntries(shape));
}

export const library = {
  ...createLibrary({
    components: Object.entries(spec.components).map(([name, { signature, description }]) =>
      defineComponent({
        name,
        description,
        props: props(
          spec.schema.$defs[name]!,
          new Set([...signature.matchAll(/(\w+)\??: \$binding</g)].map((m) => m[1]!)),
        ),
        component: RENDERERS[name] ?? Generic,
      }),
    ),
    actions: Object.entries(spec.schema.actions ?? {}).map(([name, a]) =>
      defineAction({ name, description: "", params: props(a.params) }),
    ) as never,
    root: spec.root,
  }),
  toJSONSchema: () => spec.schema,
} as unknown as Library;
