// openui-solid: the Solid 2 runtime for OpenUI Lang. The API follows OpenUI's official
// framework packages (@openuidev/react-lang, vue-lang, svelte-lang), with Solid's own idioms:
// accessors instead of refs, contexts as providers, and <RenderNode> for streaming child slots.

// ─── Component definition ───

export { action, defineAction, defineFunction, steps, tagSchemaId } from "@openuidev/lang-core";
export type { ActionRef, DefinedAction, DefinedFunction } from "@openuidev/lang-core";
export { createLibrary, defineComponent } from "./library.js";
export type {
  ComponentGroup,
  ComponentRenderProps,
  ComponentRenderer,
  DefinedComponent,
  Library,
  LibraryDefinition,
  LibraryExtension,
  PromptOptions,
  SubComponentOf,
  ToolDescriptor,
} from "./library.js";

// ─── Renderer and its parts ───

export type { ActionConfig, ToolProviderInput } from "@openuidev/lang-core/runtime";
export {
  Renderer,
  RendererContent,
  RendererDefaultContent,
  RendererQueryError,
  RendererQueryLoading,
  RendererRetry,
  RendererRoot,
  useRendererQuery,
} from "./Renderer.js";
export type { RendererProps, RendererQueryState } from "./Renderer.js";
export { ElementRenderer, RenderNode, renderNode } from "./RenderNode.js";

// ─── Context (for use inside component renderers) ───

export {
  FormNameContext,
  OpenUIContext,
  useFormName,
  useGetFieldValue,
  useIsQueryLoading,
  useIsStreaming,
  useOpenUI,
  useRenderNode,
  useSetDefaultValue,
  useSetFieldValue,
  useTriggerAction,
} from "./context.js";
export type { OpenUIContextValue } from "./context.js";

// ─── State fields and reactive props ───

export { isReactiveAssign } from "@openuidev/lang-core";
export type { ReactiveAssign, StateField } from "@openuidev/lang-core";
export { reactive } from "@openuidev/lang-core/runtime";
export { useStateField } from "./useStateField.js";

// ─── Form validation ───

export { createFormValidation, FormValidationContext, useFormValidation } from "./validation.js";
export type { FormValidationContextValue } from "./validation.js";
export { builtInValidators, parseRules, parseStructuredRules, validate } from "@openuidev/lang-core";
export type { ParsedRule, ValidatorFn } from "@openuidev/lang-core";

// ─── Actions ───

export { ACTION_STEPS, BuiltinActionType } from "@openuidev/lang-core";
export type { ActionEvent, ActionPlan, ActionStep, LibraryActionEvent } from "@openuidev/lang-core";

// ─── Runtime re-exports from lang-core ───

export { extractToolResult, isElementNode, ToolNotFoundError } from "@openuidev/lang-core";
export type {
  ElementNode,
  EvaluationContext,
  LibraryJSONSchema,
  McpClientLike,
  OpenUIError,
  ParseResult,
  ToolProvider,
} from "@openuidev/lang-core";

// ─── Parser, message protocol, prompts and edits ───

export {
  buildMessage,
  createParser,
  createStreamingParser,
  generatePrompt,
  generateSystemPrompt,
  mergeStatements,
  parseMessage,
} from "@openuidev/lang-core";
export type {
  BuildMessageInput,
  ComponentPromptSpec,
  ParseMessageOptions,
  ParsedMessage,
  PromptSpec,
  SystemPromptOptions,
  SystemPromptSpec,
  ToolSpec,
} from "@openuidev/lang-core";
