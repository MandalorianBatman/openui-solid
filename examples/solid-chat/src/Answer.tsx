import {
  Renderer,
  type ActionEvent,
  type Library,
  type OpenUIError,
  type ParseResult,
} from "openui-solid";
import { tools } from "./tools";

// The part to copy: <Renderer> turns the OpenUI Lang streamed so far into live components.
// Keep `library` at module scope; a new library object starts a new message.
export function Answer(props: {
  text: string;
  streaming: boolean;
  library: Library;
  onAction: (event: ActionEvent) => void;
  onError: (errors: OpenUIError[]) => void;
  onParseResult: (result: ParseResult | null) => void;
}) {
  return (
    <Renderer
      response={props.text}
      isStreaming={props.streaming}
      library={props.library}
      toolProvider={tools}
      onAction={props.onAction}
      onError={props.onError}
      onParseResult={props.onParseResult}
    />
  );
}
