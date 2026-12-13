// What one edition of the chat page brings: its recorded answers, its first screen and its prompt
// hint. src/showcase.tsx is this demo's; another app can render <App> with its own.
import type { JSX } from "@solidjs/web";
import type { Sample } from "./samples";

export interface Edition {
  /** Recorded answers for Replay mode, listed on the first screen and under "Try another". */
  samples: Sample[];
  /** The first screen's heading and introduction; the sample prompts follow it. */
  welcome: () => JSX.Element;
  /** The message box's hint in Live mode on wide screens, given the model's name. */
  livePlaceholder: (model: string) => string;
}
