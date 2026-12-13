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

/** Streams the live model's answer from the dev server's /api/chat. */
export async function* live(messages: ChatMessage[], signal: AbortSignal): AsyncGenerator<string> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
    signal,
  });
  if (!response.ok || !response.body) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `The chat endpoint answered ${response.status}.`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      yield decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}
