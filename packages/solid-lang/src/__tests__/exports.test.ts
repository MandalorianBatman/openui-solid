// The public surface of "openui-solid": every runtime export by name, so an added, removed or
// renamed export fails here, and every type export by name, so a removed or renamed type fails
// the type check of this file.
import type * as core from "@openuidev/lang-core";
import type * as runtime from "@openuidev/lang-core/runtime";
import { expect, expectTypeOf, it } from "vitest";
import type * as context from "../context.js";
import * as api from "../index.js";
import type * as library from "../library.js";
import type * as renderer from "../Renderer.js";
import type * as validation from "../validation.js";

const EXPORTS = [
  "ACTION_STEPS",
  "BuiltinActionType",
  "ElementRenderer",
  "FormNameContext",
  "FormValidationContext",
  "OpenUIContext",
  "RenderNode",
  "Renderer",
  "RendererContent",
  "RendererDefaultContent",
  "RendererQueryError",
  "RendererQueryLoading",
  "RendererRetry",
  "RendererRoot",
  "ToolNotFoundError",
  "action",
  "buildMessage",
  "builtInValidators",
  "createFormValidation",
  "createLibrary",
  "createParser",
  "createStreamingParser",
  "defineAction",
  "defineComponent",
  "defineFunction",
  "extractToolResult",
  "generatePrompt",
  "generateSystemPrompt",
  "isElementNode",
  "isReactiveAssign",
  "mergeStatements",
  "parseMessage",
  "parseRules",
  "parseStructuredRules",
  "reactive",
  "renderNode",
  "steps",
  "tagSchemaId",
  "useFormName",
  "useFormValidation",
  "useGetFieldValue",
  "useIsQueryLoading",
  "useIsStreaming",
  "useOpenUI",
  "useRenderNode",
  "useRendererQuery",
  "useSetDefaultValue",
  "useSetFieldValue",
  "useStateField",
  "useTriggerAction",
  "validate",
];

it("exports exactly the public names", () => {
  expect(Object.keys(api).sort()).toEqual([...EXPORTS].sort());
});

it("exposes the Renderer parts as statics", () => {
  expect(api.Renderer.Root).toBe(api.RendererRoot);
  expect(api.Renderer.Content).toBe(api.RendererContent);
  expect(api.Renderer.DefaultContent).toBe(api.RendererDefaultContent);
  expect(api.Renderer.QueryLoading).toBe(api.RendererQueryLoading);
  expect(api.Renderer.QueryError).toBe(api.RendererQueryError);
  expect(api.Renderer.Retry).toBe(api.RendererRetry);
});

it("exports the public types", () => {
  // Component definition
  expectTypeOf<api.ActionRef>().toEqualTypeOf<core.ActionRef>();
  expectTypeOf<api.DefinedAction>().toEqualTypeOf<core.DefinedAction>();
  expectTypeOf<api.DefinedFunction>().toEqualTypeOf<core.DefinedFunction>();
  expectTypeOf<api.ComponentGroup>().toEqualTypeOf<library.ComponentGroup>();
  expectTypeOf<api.ComponentRenderProps>().toEqualTypeOf<library.ComponentRenderProps>();
  expectTypeOf<api.ComponentRenderer>().toEqualTypeOf<library.ComponentRenderer>();
  expectTypeOf<api.DefinedComponent>().toEqualTypeOf<library.DefinedComponent>();
  expectTypeOf<api.Library>().toEqualTypeOf<library.Library>();
  expectTypeOf<api.LibraryDefinition>().toEqualTypeOf<library.LibraryDefinition>();
  expectTypeOf<api.LibraryExtension>().toEqualTypeOf<library.LibraryExtension>();
  expectTypeOf<api.PromptOptions>().toEqualTypeOf<library.PromptOptions>();
  expectTypeOf<api.SubComponentOf<library.Library>>().toEqualTypeOf<
    library.SubComponentOf<library.Library>
  >();
  expectTypeOf<api.ToolDescriptor>().toEqualTypeOf<library.ToolDescriptor>();

  // Renderer, context and validation
  expectTypeOf<api.ActionConfig>().toEqualTypeOf<runtime.ActionConfig>();
  expectTypeOf<api.ToolProviderInput>().toEqualTypeOf<runtime.ToolProviderInput>();
  expectTypeOf<api.RendererProps>().toEqualTypeOf<renderer.RendererProps>();
  expectTypeOf<api.RendererQueryState>().toEqualTypeOf<renderer.RendererQueryState>();
  expectTypeOf<api.RendererContentProps>().toEqualTypeOf<renderer.RendererContentProps>();
  expectTypeOf<api.RendererDefaultContentProps>().toEqualTypeOf<renderer.RendererDefaultContentProps>();
  expectTypeOf<api.RendererRetryProps>().toEqualTypeOf<renderer.RendererRetryProps>();
  expectTypeOf<api.OpenUIContextValue>().toEqualTypeOf<context.OpenUIContextValue>();
  expectTypeOf<api.FormValidationContextValue>().toEqualTypeOf<validation.FormValidationContextValue>();

  // State fields, validation rules and actions
  expectTypeOf<api.ReactiveAssign>().toEqualTypeOf<core.ReactiveAssign>();
  expectTypeOf<api.StateField>().toEqualTypeOf<core.StateField>();
  expectTypeOf<api.ParsedRule>().toEqualTypeOf<core.ParsedRule>();
  expectTypeOf<api.ValidatorFn>().toEqualTypeOf<core.ValidatorFn>();
  expectTypeOf<api.ActionEvent>().toEqualTypeOf<core.ActionEvent>();
  expectTypeOf<api.ActionPlan>().toEqualTypeOf<core.ActionPlan>();
  expectTypeOf<api.ActionStep>().toEqualTypeOf<core.ActionStep>();
  expectTypeOf<api.LibraryActionEvent<library.Library>>().toEqualTypeOf<
    core.LibraryActionEvent<library.Library>
  >();

  // Runtime, parser, message protocol and prompts
  expectTypeOf<api.ElementNode>().toEqualTypeOf<core.ElementNode>();
  expectTypeOf<api.EvaluationContext>().toEqualTypeOf<core.EvaluationContext>();
  expectTypeOf<api.LibraryJSONSchema>().toEqualTypeOf<core.LibraryJSONSchema>();
  expectTypeOf<api.McpClientLike>().toEqualTypeOf<core.McpClientLike>();
  expectTypeOf<api.OpenUIError>().toEqualTypeOf<core.OpenUIError>();
  expectTypeOf<api.ParseResult>().toEqualTypeOf<core.ParseResult>();
  expectTypeOf<api.ToolProvider>().toEqualTypeOf<core.ToolProvider>();
  expectTypeOf<api.BuildMessageInput>().toEqualTypeOf<core.BuildMessageInput>();
  expectTypeOf<api.ComponentPromptSpec>().toEqualTypeOf<core.ComponentPromptSpec>();
  expectTypeOf<api.ParseMessageOptions>().toEqualTypeOf<core.ParseMessageOptions>();
  expectTypeOf<api.ParsedMessage>().toEqualTypeOf<core.ParsedMessage>();
  expectTypeOf<api.PromptSpec>().toEqualTypeOf<core.PromptSpec>();
  expectTypeOf<api.SystemPromptOptions>().toEqualTypeOf<core.SystemPromptOptions>();
  expectTypeOf<api.SystemPromptSpec>().toEqualTypeOf<core.SystemPromptSpec>();
  expectTypeOf<api.ToolSpec>().toEqualTypeOf<core.ToolSpec>();
});
