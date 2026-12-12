// POST /api/chat streams the model's answer (OpenUI Lang) to the browser as plain text.
// GET /api/info says which provider and model Live mode uses.
// POST /api/tools/<name> runs a search tool for the page's Query(...) calls (server/searchTools.ts).
// Runs inside the Vite dev server, so credentials stay on the server.
//
// Providers, chosen from the environment (examples/solid-chat/.env):
//   MINIMAX_API_KEY set  -> MiniMax through its Anthropic-compatible API (default model MiniMax-M3:
//                           first text in about 1s; MiniMax-M4 thinks first, about 50s)
//   otherwise            -> Claude: ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile
// OPENUI_MODEL overrides the model for either.
import Anthropic from "@anthropic-ai/sdk";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect, Plugin, ViteDevServer } from "vite";
import { availableTools } from "./searchTools.ts";

interface Provider {
  name: "Claude" | "MiniMax";
  model: string;
  /** Streams the answer's text for the given conversation. */
  stream(
    client: Anthropic,
    system: string,
    messages: Anthropic.MessageParam[],
    signal: AbortSignal,
  ): AsyncIterable<string>;
  createClient(): Anthropic;
  missingCredentials: string;
}

/** Yields the text deltas of a Messages stream (thinking and other blocks are skipped). */
async function* textOf(
  events: AsyncIterable<Anthropic.MessageStreamEvent | Anthropic.Beta.BetaRawMessageStreamEvent>,
): AsyncIterable<string> {
  for await (const event of events) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }
}

const claude = (model: string): Provider => ({
  name: "Claude",
  model,
  createClient: () => new Anthropic(),
  missingCredentials:
    "No model credentials: set MINIMAX_API_KEY or ANTHROPIC_API_KEY in examples/solid-chat/.env (or run `ant auth login`), then restart the dev server. Replay mode works without them.",
  stream: (client, system, messages, signal) =>
    textOf(
      client.beta.messages.stream(
        {
          model,
          max_tokens: 64000,
          // The prompt is the same on every request: cache it.
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          // Answers are UI programs, not hard reasoning: keep the first chunk fast.
          output_config: { effort: "low" },
          // If a safety classifier declines, the API re-runs the request on a fallback model.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          messages,
        },
        { signal },
      ),
    ),
});

const minimax = (model: string, apiKey: string): Provider => ({
  name: "MiniMax",
  model,
  // MiniMax speaks the Anthropic Messages protocol; its keys (including coding-plan sk-cp- keys)
  // authenticate as a Bearer token.
  createClient: () =>
    new Anthropic({
      apiKey: null,
      authToken: apiKey,
      baseURL: process.env.MINIMAX_BASE_URL ?? "https://api.minimax.io/anthropic",
    }),
  missingCredentials:
    "MiniMax rejected the key in MINIMAX_API_KEY: check examples/solid-chat/.env.",
  stream: (client, system, messages, signal) =>
    textOf(
      client.messages.stream(
        {
          model,
          max_tokens: 32000,
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          messages,
        },
        { signal },
      ),
    ),
});

/** Read at request time: Vite loads .env after this module is imported. */
function currentProvider(): Provider {
  const model = process.env.OPENUI_MODEL?.trim();
  const minimaxKey = process.env.MINIMAX_API_KEY?.trim();
  return minimaxKey
    ? minimax(model || "MiniMax-M3", minimaxKey)
    : claude(model || "claude-opus-5-5");
}

class BodyTooLarge extends Error {}

/** The request's JSON body, refusing bodies over `maxBytes`. */
async function readJson(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > maxBytes) throw new BodyTooLarge();
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

/**
 * Only the page itself may call the key-spending routes. A JSON content type makes a browser
 * preflight any cross-site request (which Vite's dev server does not allow), and an Origin, when
 * sent, must be this server's own.
 */
function isSameOriginJson(req: IncomingMessage): boolean {
  if (!req.headers["content-type"]?.startsWith("application/json")) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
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

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

const fail = (res: ServerResponse, status: number, message: string) =>
  sendJson(res, status, { error: message });

/** The chat handler, given the system prompt (generated from the component library). */
function chatHandler(getSystemPrompt: () => Promise<string>): Connect.NextHandleFunction {
  // One client per provider configuration, created on first use.
  const clients = new Map<string, Anthropic>();

  return async (req, res, next) => {
    if (req.url === "/api/info") {
      const { name, model } = currentProvider();
      return sendJson(res, 200, { provider: name, model });
    }
    const tool = req.url?.match(/^\/api\/tools\/([a-z_]+)$/)?.[1];
    if (tool) {
      const tools = availableTools();
      const run = tools.get(tool);
      if (!run) return fail(res, 404, `No tool named ${tool}.`);
      if (req.method !== "POST") return fail(res, 405, "Use POST.");
      if (!isSameOriginJson(req)) return fail(res, 403, "Send JSON from this page.");
      let args: unknown;
      try {
        args = await readJson(req, 16 * 1024);
      } catch (error) {
        return fail(
          res,
          error instanceof BodyTooLarge ? 413 : 400,
          error instanceof BodyTooLarge ? "Body too large." : "Invalid JSON.",
        );
      }
      try {
        return sendJson(
          res,
          200,
          await run(args && typeof args === "object" ? (args as Record<string, unknown>) : {}),
        );
      } catch (error) {
        return fail(res, 502, error instanceof Error ? error.message : String(error));
      }
    }
    if (req.url !== "/api/chat") return next();
    if (req.method !== "POST") return fail(res, 405, "Use POST.");
    if (!isSameOriginJson(req)) return fail(res, 403, "Send JSON from this page.");

    let messages: Anthropic.MessageParam[];
    try {
      const body = (await readJson(req, 1024 * 1024)) as { messages?: unknown };
      if (!isMessages(body.messages) || body.messages.at(-1)?.role !== "user") {
        return fail(
          res,
          400,
          "Expected { messages: [{ role, content }] } ending with a user message.",
        );
      }
      messages = body.messages;
    } catch (error) {
      return error instanceof BodyTooLarge
        ? fail(res, 413, "Conversation too large.")
        : fail(res, 400, "Invalid JSON.");
    }

    const provider = currentProvider();
    const abort = new AbortController();
    res.on("close", () => abort.abort());

    try {
      const key = `${provider.name}:${process.env.MINIMAX_BASE_URL ?? ""}`;
      let client = clients.get(key);
      if (!client) clients.set(key, (client = provider.createClient()));

      let started = false;
      for await (const text of provider.stream(
        client,
        await getSystemPrompt(),
        messages,
        abort.signal,
      )) {
        if (!started) {
          started = true;
          res.statusCode = 200;
          res.setHeader("content-type", "text/plain; charset=utf-8");
          res.setHeader("cache-control", "no-cache");
          res.setHeader("x-model", `${provider.name} ${provider.model}`);
        }
        res.write(text);
      }
      if (!started)
        return fail(
          res,
          502,
          `${provider.name} returned no text (it may have declined the request).`,
        );
      res.end();
    } catch (error) {
      if (abort.signal.aborted) return;
      // Rejected credentials come back from the API. Missing Claude credentials fail in the client
      // before any request is sent (an SDK error that is not an API error); MiniMax always has its key.
      const noCredentials =
        error instanceof Anthropic.AuthenticationError ||
        (provider.name === "Claude" &&
          error instanceof Anthropic.AnthropicError &&
          !(error instanceof Anthropic.APIError));
      const message = noCredentials
        ? provider.missingCredentials
        : error instanceof Anthropic.RateLimitError
          ? `Rate limited by ${provider.name}: try again in a moment.`
          : error instanceof Anthropic.APIError
            ? `${provider.name} API error ${error.status ?? ""}: ${error.message}`
            : error instanceof Error
              ? error.message
              : String(error);
      if (res.headersSent) res.end("\n");
      else fail(res, noCredentials ? 401 : 502, message);
    }
  };
}

/** Vite plugin: serves /api/chat, /api/info and /api/tools/* from the dev server. */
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
