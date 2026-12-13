// The shape of one conversation turn, as App.tsx fills it in while the answer streams.
import type { LibraryName } from "./libraries";

export type Mode = "replay" | "live";

export interface Turn {
  id: number;
  prompt: string;
  source: Mode;
  /** The component library this answer is written for (live answers always use "standard"). */
  library: LibraryName;
  /** The live model that answered, for the source panel. */
  model: string;
  /** performance.now() when the request started. */
  startedAt: number;
  /** The model's OpenUI Lang so far. */
  text: string;
  streaming: boolean;
  error: string | null;
  /** Progress the server reports before the first text, e.g. "Reading docs/intro.md". */
  status: string | null;
  /** performance.now() when the stream ended or was stopped. */
  endedAt: number | null;
  /** Characters received when the user pressed Stop; null if the answer was not stopped. */
  stoppedAt: number | null;
}
