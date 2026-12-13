// What another app's server can reuse: the chat routes (as a request handler or a Vite plugin) with
// their options, and the search tools behind the page's Query(...) calls.
export {
  UNANSWERED,
  assertComplete,
  chatApi,
  chatHandler,
  type AnswerPiece,
  type AnswerRequest,
  type ChatOptions,
} from "./chatApi.ts";
export { availableTools } from "./searchTools.ts";
