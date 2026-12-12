import type {
  EvaluationContext,
  ParseResult,
  QueryManager,
  QuerySnapshot,
  Store,
} from "@openuidev/lang-core";
import type { DefaultValueRequest, TriggerAction } from "@openuidev/lang-core/runtime";
import {
  createContext,
  createEffect,
  createMemo,
  useContext,
  type Accessor,
  type Element,
} from "solid-js";
import type { Library } from "./library.js";

// ─── OpenUI context ───

/**
 * What a `<Renderer>` shares with the components it draws. One object for the message's life:
 * members that change are accessors or getters over the runtime's current view.
 */
export interface OpenUIContextValue {
  /** The active component library (schemas and renderers). */
  readonly library: Library;

  /** Render any parsed value (element, array, string) into Solid elements. */
  renderNode: (value: unknown) => Element;

  /**
   * Run an action: an ActionPlan (`Action([...])` steps such as @Set, @Run, @ToAssistant,
   * @OpenUrl), a legacy `{ type, params }` config, or nothing (continue the conversation with the
   * label).
   */
  triggerAction: TriggerAction;

  /** The model is still streaming (or a framed response is incomplete): interactions are off. */
  isStreaming: Accessor<boolean>;

  /** A Query is waiting for generation or fetching data. */
  isQueryLoading: Accessor<boolean>;

  /** Reactive binding store for `$variables` and form data. */
  readonly store: Store;

  /** Bumped on every store or query notification. Read it to follow both. */
  epoch: Accessor<number>;

  /** The store's current snapshot (tracked). */
  storeSnapshot: Accessor<Record<string, unknown>>;

  /** The query manager's current snapshot: results, loading and errors (tracked). */
  querySnapshot: Accessor<QuerySnapshot>;

  /** The evaluation context runtime expressions use. */
  readonly evaluationContext: EvaluationContext;

  /** A field's value (tracked): top level for `$bindings`, under `formName` for form fields. */
  getFieldValue: (formName: string | undefined, name: string) => any;

  /** Set a form field's value; `shouldTriggerSaveCallback` persists it through onStateUpdate. */
  setFieldValue: (
    formName: string | undefined,
    componentType: string | undefined,
    name: string,
    value: unknown,
    shouldTriggerSaveCallback?: boolean,
  ) => void;

  /** Persist a component's default value once streaming ends (see `useSetDefaultValue`). */
  applyDefault: (request: DefaultValueRequest) => void;

  /** The current raw parse result. */
  getParseResult: () => ParseResult | null;

  /** The query manager running this program's queries and mutations. */
  readonly queryManager: QueryManager;
}

// ─── Contexts ───

/** Provided by `<Renderer>`; there is no default, so reading it outside one throws. */
export const OpenUIContext = createContext<OpenUIContextValue>();

/** The enclosing Form's name, for its fields. Outside a Form it reads `undefined`. */
export const FormNameContext = createContext<Accessor<string | undefined>>(() => undefined);

// ─── Context consumers ───

/** The OpenUI context of the nearest `<Renderer>`. */
export function useOpenUI(): OpenUIContextValue {
  return useContext(OpenUIContext);
}

/** The function that renders a parsed value into Solid elements. */
export function useRenderNode(): OpenUIContextValue["renderNode"] {
  return useOpenUI().renderNode;
}

/** The function that runs actions. */
export function useTriggerAction(): TriggerAction {
  return useOpenUI().triggerAction;
}

/** Whether the model is still streaming, as an accessor. */
export function useIsStreaming(): Accessor<boolean> {
  return useOpenUI().isStreaming;
}

/** Whether a Query is loading, as an accessor. */
export function useIsQueryLoading(): Accessor<boolean> {
  return useOpenUI().isQueryLoading;
}

/** The tracked field getter. */
export function useGetFieldValue(): OpenUIContextValue["getFieldValue"] {
  return useOpenUI().getFieldValue;
}

/** The field setter. */
export function useSetFieldValue(): OpenUIContextValue["setFieldValue"] {
  return useOpenUI().setFieldValue;
}

/** The enclosing Form's name, as an accessor (`undefined` outside a Form). */
export function useFormName(): Accessor<string | undefined> {
  return useContext(FormNameContext);
}

// ─── Default value helper ───

export type MaybeAccessor<T> = T | Accessor<T>;

/** Reads a value given as a plain value or an accessor. */
export function read<T>(value: MaybeAccessor<T>): T {
  return typeof value === "function" ? (value as Accessor<T>)() : value;
}

/**
 * Persist a component's default value into state once streaming finishes, when the field has no
 * value yet. Pass accessors to follow prop changes:
 *
 * ```ts
 * useSetDefaultValue({
 *   formName: useFormName(),
 *   componentType: "Input",
 *   name: () => p.props.name,
 *   defaultValue: () => p.props.value,
 * });
 * ```
 */
export function useSetDefaultValue(options: {
  formName?: MaybeAccessor<string | undefined>;
  componentType?: string;
  name: MaybeAccessor<string>;
  defaultValue: MaybeAccessor<unknown>;
  shouldTriggerSaveCallback?: boolean;
}): void {
  const ctx = useOpenUI();
  // The field value sits behind a memo so unrelated store or query writes do not re-run the effect.
  const existingValue = createMemo(() =>
    ctx.getFieldValue(read(options.formName), read(options.name)),
  );
  // Compute tracks every input; apply hands the request to the runtime, which writes only when
  // streaming is over and the field is empty.
  createEffect(
    (): DefaultValueRequest => {
      // Track the streaming flag, which gates the write.
      ctx.isStreaming();
      const formName = read(options.formName);
      const name = read(options.name);
      return {
        formName,
        componentType: options.componentType,
        name,
        existingValue: existingValue(),
        defaultValue: read(options.defaultValue),
        shouldTriggerSaveCallback: options.shouldTriggerSaveCallback ?? false,
      };
    },
    (request) => ctx.applyDefault(request),
  );
}
