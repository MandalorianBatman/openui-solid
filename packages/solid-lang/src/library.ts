import {
  createLibrary as coreCreateLibrary,
  defineComponent as coreDefineComponent,
  type DefinedComponent as CoreDefinedComponent,
  type Library as CoreLibrary,
  type LibraryDefinition as CoreLibraryDefinition,
  type LibraryExtension as CoreLibraryExtension,
  type DefinedAction,
} from "@openuidev/lang-core";
import type { Accessor, Component, Element } from "solid-js";
import type { z } from "zod/v4";
import type { $ZodObject, $ZodType } from "zod/v4/core";

// Re-export framework-agnostic types unchanged
export type {
  ComponentGroup,
  PromptOptions,
  SubComponentOf,
  ToolDescriptor,
} from "@openuidev/lang-core";

// ─── Solid-specific types ────────────────────────────────────────────────────

/**
 * Props every component renderer receives.
 *
 * Draw child slots with `<RenderNode value={p.props.children} />`: it keeps child components
 * mounted while new chunks arrive. `p.renderNode(() => p.props.children)` does the same where a
 * function call suits better.
 */
export type ComponentRenderProps<P = Record<string, unknown>> = RenderProps<
  P extends $ZodType ? z.infer<P> : P
>;

interface RenderProps<P> {
  /**
   * The element's evaluated props. Reading `p.props.title` inside JSX tracks it, so the text
   * updates in place as the answer streams.
   *
   * While the answer streams (the Renderer's `isStreaming`, read with `useIsStreaming()`) the
   * props are partial whatever their type says: any prop may still be `undefined`, a string
   * may be half-written and an array may be missing its last items. Components must draw what
   * is there and not throw on what is not:
   *
   * ```tsx
   * // Mid-stream `title` may be undefined or "Quarterly re", and `rows` undefined or short.
   * component: (p) => <Table title={p.props.title ?? ""} rows={p.props.rows ?? []} />
   * ```
   */
  props: P;
  /**
   * Draws a parsed value (element, text or array). Prefer
   * `<RenderNode value={p.props.children} />` in JSX; as a function, pass an accessor,
   * `p.renderNode(() => p.props.children)`: both follow streaming updates in place. A plain
   * value, `p.renderNode(p.props.children)`, also works but re-creates its children whenever
   * the value changes, which while streaming is every chunk.
   */
  renderNode: (value: Accessor<unknown> | unknown) => Element;
  /** The statement ID from the parsed program (e.g. "header"). Undefined for inline components. */
  statementId?: string;
}

export type ComponentRenderer<P = Record<string, unknown>> = Component<ComponentRenderProps<P>>;

export type DefinedComponent<T extends $ZodObject = $ZodObject> = CoreDefinedComponent<
  T,
  ComponentRenderer<z.infer<T>>
>;

/**
 * An action of any params and name, as lang-core's defaults give it. Not `never` like
 * `AnyComponentRenderer`: an action holds its schema as a property, not as a function
 * parameter, so no `defineAction` result is assignable to `DefinedAction<never>`.
 */
type AnyAction = DefinedAction;

/**
 * A component of any props type, as a library holds it. `never` rather than `any`: every
 * `ComponentRenderer<P>` is assignable to it, and nothing can call it with unchecked props.
 */
type AnyComponentRenderer = ComponentRenderer<never>;

export type Library<A extends AnyAction = AnyAction> = CoreLibrary<AnyComponentRenderer, A>;

export type LibraryDefinition<A extends AnyAction = AnyAction> = CoreLibraryDefinition<
  AnyComponentRenderer,
  A
>;

export type LibraryExtension<A extends AnyAction = AnyAction> = CoreLibraryExtension<
  AnyComponentRenderer,
  A
>;

// ─── defineComponent (Solid) ─────────────────────────────────────────────────

/**
 * Define a component: its name, Zod props schema, a description for the model, and the Solid
 * component that draws it. The returned `.ref` is used in parent schemas.
 *
 * @example
 * ```tsx
 * const Greeting = defineComponent({
 *   name: "Greeting",
 *   props: z.object({ name: z.string() }),
 *   description: "Says hello",
 *   component: (p) => <p>Hello, {p.props.name}</p>,
 * });
 * ```
 */
export function defineComponent<T extends $ZodObject>(config: {
  name: string;
  props: T;
  description: string;
  component: ComponentRenderer<z.infer<T>>;
}): DefinedComponent<T> {
  return coreDefineComponent<T, ComponentRenderer<z.infer<T>>>(config);
}

// ─── createLibrary (Solid) ───────────────────────────────────────────────────

/**
 * Create a component library from defined components, functions and custom actions.
 * `library.prompt()` writes the system prompt; `library.extend(...)` derives a new library.
 *
 * @example
 * ```ts
 * const library = createLibrary({ components: [Card, Greeting], root: "Card" });
 * ```
 */
export function createLibrary<A extends AnyAction = never>(
  input: LibraryDefinition<A>,
): Required<Library<A>> {
  return coreCreateLibrary<AnyComponentRenderer, A>(input);
}
