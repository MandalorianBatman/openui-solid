// Two sources of streamed text: a recorded answer replayed at model speed, or the live model.

/** Resolves after `ms`, or as soon as `signal` aborts; either way no timer or listener is left. */
const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(id);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const id = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
  });

/**
 * Replays `text` in irregular chunks of a few characters, like a model's token stream.
 * `charsPerSecond` is read on every chunk, so the speed control applies mid-answer.
 */
export async function* replay(
  text: string,
  signal: AbortSignal,
  charsPerSecond: () => number,
): AsyncGenerator<string> {
  let i = 0;
  while (i < text.length && !signal.aborted) {
    const size = 2 + Math.floor(Math.random() * 7);
    yield text.slice(i, i + size);
    i += size;
    await sleep((size / charsPerSecond()) * 1000, signal);
  }
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LiveOptions {
  /** One of the models /api/info lists; the server's default when omitted. */
  model?: string;
  /** Progress before the answer starts, e.g. "Reading docs/intro.md". */
  onStatus?: (status: string) => void;
}

/**
 * Streams the live model's answer from the server's /api/chat. The server also sends control lines
 * (U+001E, JSON, newline): an error once the answer has started, and progress and heartbeats
 * while a long answer prepares. They are not text; an error throws, so the answer shows as
 * incomplete.
 */
export async function* live(
  messages: ChatMessage[],
  signal: AbortSignal,
  options: LiveOptions = {},
): AsyncGenerator<string> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(options.model ? { messages, model: options.model } : { messages }),
    signal,
  });
  if (!response.ok || !response.body) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `The chat endpoint answered ${response.status}.`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      while (buffer) {
        const mark = buffer.indexOf("\u001e");
        if (mark !== 0) {
          // Text up to the next control line (or all of it).
          const text = mark === -1 ? buffer : buffer.slice(0, mark);
          buffer = mark === -1 ? "" : buffer.slice(mark);
          yield text;
          continue;
        }
        const end = buffer.indexOf("\n");
        if (end === -1) break; // the control line is not complete yet
        const control = JSON.parse(buffer.slice(1, end) || "{}") as {
          status?: string;
          error?: string;
        };
        buffer = buffer.slice(end + 1);
        if (control.error) throw new Error(control.error);
        if (control.status) options.onStatus?.(control.status);
      }
      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }
}
