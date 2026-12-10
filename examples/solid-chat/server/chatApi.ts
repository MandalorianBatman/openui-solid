// POST /api/chat: streams Claude's answer (OpenUI Lang) to the browser as plain text.
// Runs inside the Vite dev server, so credentials stay on the server.
import Anthropic from "@anthropic-ai/sdk";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect, Plugin, ViteDevServer } from "vite";

const MODEL = process.env.OPENUI_MODEL ?? "claude-opus-5-5";

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isMessages(value: unknown): value is Anthropic.MessageParam[] {
  return (
    Array.isArray(value) &&
    value.every(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.length > 0,
    )
  );
}

function fail(res: ServerResponse, status: number, message: string) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ error: message }));
}

/** The chat handler, given the system prompt (generated from the component library). */
function chatHandler(getSystemPrompt: () => Promise<string>): Connect.NextHandleFunction {
  let client: Anthropic | null = null;

  return async (req, res, next) => {
    if (req.url !== "/api/chat") return next();
    if (req.method !== "POST") return fail(res, 405, "Use POST.");

    let messages: Anthropic.MessageParam[];
    try {
      const body = (await readJson(req)) as { messages?: unknown };
      if (!isMessages(body.messages) || body.messages.at(-1)?.role !== "user") {
        return fail(res, 400, "Expected { messages: [{ role, content }] } ending with a user message.");
      }
      messages = body.messages;
    } catch {
      return fail(res, 400, "Invalid JSON.");
    }

    const abort = new AbortController();
    res.on("close", () => abort.abort());

    try {
      // Resolves ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile.
      client ??= new Anthropic();
      const stream = client.beta.messages.stream(
        {
          model: MODEL,
          max_tokens: 64000,
          // The prompt is the same on every request: cache it.
          system: [{ type: "text", text: await getSystemPrompt(), cache_control: { type: "ephemeral" } }],
          // Answers are UI programs, not hard reasoning: keep the first chunk fast.
          output_config: { effort: "low" },
          // If a safety classifier declines, the API re-runs the request on a fallback model.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          messages,
        },
        { signal: abort.signal },
      );

      let started = false;
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          if (!started) {
            started = true;
            res.statusCode = 200;
            res.setHeader("content-type", "text/plain; charset=utf-8");
            res.setHeader("cache-control", "no-cache");
            res.setHeader("x-model", MODEL);
          }
          res.write(event.delta.text);
        }
      }
      const final = await stream.finalMessage();
      if (!started) {
        const reason = final.stop_reason === "refusal" ? "The model declined this request." : "The model returned no text.";
        return fail(res, 502, reason);
      }
      res.end();
    } catch (error) {
      if (abort.signal.aborted) return;
      // Rejected credentials come back from the API; missing ones fail in the client before any
      // request is sent (an SDK error that is not an API error).
      const noCredentials =
        error instanceof Anthropic.AuthenticationError ||
        (error instanceof Anthropic.AnthropicError && !(error instanceof Anthropic.APIError));
      const message = noCredentials
        ? "No Claude credentials: run `ant auth login` or set ANTHROPIC_API_KEY in examples/solid-chat/.env, then restart the dev server. Replay mode works without them."
        : error instanceof Anthropic.RateLimitError
            ? "Rate limited by the Claude API: try again in a moment."
            : error instanceof Anthropic.APIError
              ? `Claude API error ${error.status ?? ""}: ${error.message}`
              : error instanceof Error
                ? error.message
                : String(error);
      if (res.headersSent) res.end(`\n`);
      else fail(res, noCredentials ? 401 : 502, message);
    }
  };
}

/** Vite plugin: serves /api/chat from the dev server. */
export function chatApi(): Plugin {
  let server: ViteDevServer | undefined;
  let prompt: Promise<string> | undefined;
  // The prompt comes from the same library the page renders with, loaded through Vite.
  const systemPrompt = () =>
    (prompt ??= server!
      .ssrLoadModule("/src/prompt.ts")
      .then((m) => (m as { systemPrompt: string }).systemPrompt));

  return {
    name: "openui-chat-api",
    configureServer(s) {
      server = s;
      s.middlewares.use(chatHandler(systemPrompt));
    },
  };
}
