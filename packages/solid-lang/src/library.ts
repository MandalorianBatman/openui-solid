import {
  createLibrary as coreCreateLibrary,
  defineComponent as coreDefineComponent,
  type DefinedComponent as CoreDefinedComponent,
  type Library as CoreLibrary,
  type LibraryDefinition as CoreLibraryDefinition,
  type LibraryExtension as CoreLibraryExtension,
  type DefinedAction,
} from "@openuidev/lang-core";
import type { Component, Element } from "solid-js";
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
 * `props` is the element's evaluated props: reading `props.props.title` inside JSX tracks it, so
 * the text updates in place as the answer streams. Prefer `<RenderNode value={props.props.children} />`
 * for child slots: it keeps child components mounted while new chunks arrive. `renderNode(value)`
 * does the same for a value that does not change.
 */
export type ComponentRenderProps<P = Record<string, unknown>> = RenderProps<
  P extends $ZodType ? z.infer<P> : P
>;

interface RenderProps<P> {
  props: P;
  renderNode: (value: unknown) => Element;
  /** The statement ID from the parsed program (e.g. "header"). Undefined for inline components. */
  statementId?: string;
}

export type ComponentRenderer<P = Record<string, unknown>> = Component<ComponentRenderProps<P>>;

export type DefinedComponent<T extends $ZodObject = $ZodObject> = CoreDefinedComponent<
  T,
  ComponentRenderer<z.infer<T>>
>;

type AnyAction = DefinedAction<any, string>;

export type Library<A extends AnyAction = AnyAction> = CoreLibrary<ComponentRenderer<any>, A>;

export type LibraryDefinition<A extends AnyAction = AnyAction> = CoreLibraryDefinition<
  ComponentRenderer<any>,
  A
>;

export type LibraryExtension<A extends AnyAction = AnyAction> = CoreLibraryExtension<
  ComponentRenderer<any>,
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
  return coreCreateLibrary<ComponentRenderer<any>, A>(input);
}
