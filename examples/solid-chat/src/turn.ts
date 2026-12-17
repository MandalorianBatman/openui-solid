// The shape of one conversation turn, as App.tsx fills it in while the answer streams.
import type { LibraryName } from "./libraries";
import type { ChatMessage } from "./stream";

export type Mode = "replay" | "live";

export interface Turn {
  id: number;
  /** What the user's bubble shows. */
  prompt: string;
  /** What the model reads for this turn: `prompt`, plus the form values a Live follow-up carries. */
  content: string;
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

/** A Live follow-up from a component's action: the bubble shows `prompt`, the model reads `content`. */
export interface FollowUp {
  prompt: string;
  content: string;
}

/** The form's values go to the model with the message and stay out of the bubble. */
export function followUp(message: string, formState?: Record<string, unknown>): FollowUp {
  const filled = formState && Object.keys(formState).length > 0;
  const content = filled
    ? `${message}\n\n[Current UI state: ${JSON.stringify(formState)}]`
    : message;
  return { prompt: message, content };
}

/** The conversation as the model reads it: each turn's `content`, then the answer it got. */
export function toMessages(turns: readonly Pick<Turn, "content" | "text">[]): ChatMessage[] {
  return turns.flatMap((t) => [
    { role: "user" as const, content: t.content },
    ...(t.text ? [{ role: "assistant" as const, content: t.text }] : []),
  ]);
}
