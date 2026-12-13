// The test library of OpenUI's 1.0 conformance fixtures (library.json), with the same kind of test
// renderers react-lang's conformance runner uses: Form scopes its fields, Input and Button are
// real form controls, any other component draws all its props. Every renderer marks its element
// (data-oui, data-sid, data-input, data-click) so a runner can find it, and the root renderer
// reports the props it received to the Sink of the mount.
import { defineAction, defineFunction, markReactive } from "@openuidev/lang-core";
import fs from "node:fs";
import path from "node:path";
import { createContext, For, useContext } from "solid-js";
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

export type Dict = Record<string, unknown>;
type Params = { properties?: Dict };

// ─── Fixture files ───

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
  schema: {
    $defs: Record<string, Params>;
    actions?: Record<string, { params: Params }>;
    functions?: Record<string, { params: Params }>;
  };
  components: Record<string, { signature: string; description: string }>;
};

/** Parameter names of each action in declaration order: the positional order of its summarized args. */
export const actionParams = Object.fromEntries(
  Object.entries(spec.schema.actions ?? {}).map(([name, a]) => [
    name,
    Object.keys(a.params.properties ?? {}),
  ]),
);

// ─── What the test renderers report ───

/** The props the root component received, and the context it runs in (to evaluate and read state). */
export interface Sink {
  root?: () => { type: string; props: Dict; statementId?: string };
  ctx?: OpenUIContextValue;
}
export const SinkContext = createContext<Sink>({});

// Depth tells the root renderer (depth 0) from the nested ones.
const DepthContext = createContext<number>(0);

function recorded(name: string, body: ComponentRenderer<Dict>): ComponentRenderer<Dict> {
  return (p) => {
    const depth = useContext(DepthContext);
    const sink = useContext(SinkContext);
    sink.ctx = useOpenUI();
    if (depth === 0) sink.root = () => ({ type: name, props: p.props, statementId: p.statementId });
    return (
      <DepthContext value={depth + 1}>
        <div data-oui={name} data-sid={p.statementId ?? ""}>
          {body(p)}
        </div>
      </DepthContext>
    );
  };
}

const Generic: ComponentRenderer<Dict> = (p) => (
  <For each={Object.values(p.props)} keyed={false}>
    {(value) => <RenderNode value={value()} />}
  </For>
);

const BODIES: Record<string, ComponentRenderer<Dict>> = {
  Form: (p) => (
    <FormNameContext value={() => p.props["name"] as string}>
      <form onSubmit={(e) => e.preventDefault()}>
        <RenderNode value={p.props["children"]} />
      </form>
    </FormNameContext>
  ),
  Input: (p) => {
    const ctx = useOpenUI();
    const formName = useFormName();
    const field = useStateField(
      () => p.props["name"] as string,
      () => p.props["value"],
    );
    // A form field records its componentType; a bound $variable takes the plain value.
    return (
      <input
        data-input={p.statementId ?? ""}
        value={String(field.value ?? "")}
        onInput={(e) => {
          const text = e.currentTarget.value;
          if (field.isReactive) field.setValue(text);
          else ctx.setFieldValue(formName(), "input", p.props["name"] as string, text);
        }}
      />
    );
  },
  Button: (p) => {
    const ctx = useOpenUI();
    const formName = useFormName();
    return (
      <button
        type="button"
        data-click={p.statementId ?? ""}
        onClick={() =>
          ctx.triggerAction(p.props["label"] as string, formName(), p.props["action"] as never)
        }
      >
        {String(p.props["label"])}
      </button>
    );
  },
};

// ─── Library ───

// Only the prop keys matter here, with the reactive mark on bindable props.
function props({ properties = {} }: Params, bindable = new Set<string>()) {
  const shape = Object.keys(properties).map((key) => {
    const s = z.any();
    if (bindable.has(key)) markReactive(s);
    return [key, s];
  });
  return z.object(Object.fromEntries(shape));
}

/** The functions of library.json need an implementation: a program case calls them. */
const FUNCTIONS: Record<string, (args: Dict) => unknown> = {
  Upper: ({ text }) => String(text ?? "").toUpperCase(),
};

function implementation(name: string) {
  const fn = FUNCTIONS[name];
  if (!fn)
    throw new Error(`library.json declares @${name}, which the test library does not implement`);
  return fn;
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
        component: recorded(name, BODIES[name] ?? Generic),
      }),
    ),
    functions: Object.entries(spec.schema.functions ?? {}).map(([name, f]) =>
      defineFunction({
        name,
        description: "",
        params: props(f.params),
        fn: implementation(name) as never,
      }),
    ),
    actions: Object.entries(spec.schema.actions ?? {}).map(([name, a]) =>
      defineAction({ name, description: "", params: props(a.params) }),
    ) as never,
    root: spec.root,
  }),
  toJSONSchema: () => spec.schema,
} as unknown as Library;
