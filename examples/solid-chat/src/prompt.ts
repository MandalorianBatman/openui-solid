// The system prompt: generated from the component library, so the model only writes components
// this app can draw. It is OpenUI's own prompt for its standard library.
import { openuiLibrary, openuiPromptOptions } from "openui-solid-ui";

export const systemPrompt = openuiLibrary.prompt(openuiPromptOptions);
