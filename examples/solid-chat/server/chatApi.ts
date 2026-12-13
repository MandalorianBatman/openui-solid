// POST /api/chat streams the model's answer (OpenUI Lang) to the browser as plain text.
// GET /api/info says which provider and model Live mode uses (none when there are no credentials).
// POST /api/tools/<name> runs a search tool for the page's Query(...) calls (server/searchTools.ts).
// Runs inside the Vite dev server, so credentials stay on the server.
//
// Providers, chosen from the environment (examples/solid-chat/.env):
//   MINIMAX_API_KEY set  -> MiniMax through its Anthropic-compatible API (default model MiniMax-M3:
//                           first text in about 1s; MiniMax-M4 thinks first, about 50s)
//   otherwise            -> Claude: ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile
// OPENUI_MODEL overrides the model for either, and OPENUI_MAX_TOKENS its answer length.
// OPENUI_MODELS (comma-separated, e.g. "MiniMax-M4,MiniMax-M3") lets the page pick one per request;
// the first is the default.
import Anthropic from "@anthropic-ai/sdk";
import { loadConfig } from "@anthropic-ai/sdk/core/credentials";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import type { Connect, Plugin, ViteDevServer } from "vite";
import { availableTools } from "./searchTools.ts";

/** One piece of an answer: text for the page, or a progress note shown until the text starts. */
export type AnswerPiece = { text: string } | { status: string };

/** Everything needed to ask the model for one answer. */
export interface AnswerRequest {
  client: Anthropic;
  model: string;
  /** The answer-length cap: OPENUI_MAX_TOKENS, else the provider's default. */
  maxTokens: number;
  system: string;
  messages: Anthropic.MessageParam[];
  signal: AbortSignal;
}

/** What another edition of the demo changes on the server. Without options it is the plain chat. */
export interface ChatOptions {
  /** Appended to the system prompt that the component library generates. */
  instructions?: string;
  /**
   * Replaces the one streamed model call, for answers that take several (a tool loop, for
   * example). Such an answer can take minutes, so the response starts at once, its `{ status }`
   * pieces show on the page until the text starts, and heartbeats keep the connection open.
   */
  answer?: (request: AnswerRequest) => AsyncIterable<AnswerPiece>;
  /** Extra fields for GET /api/info. */
  info?: Record<string, unknown>;
}

interface Provider {
  name: "Claude" | "MiniMax";
  model: string;
  maxTokens: number;
  /** Streams the answer for one request. */
  stream: (request: AnswerRequest) => AsyncIterable<AnswerPiece>;
  createClient(): Anthropic;
  missingCredentials: string;
}

/** Yields the text deltas of a Messages stream (thinking and other blocks are skipped). */
async function* textOf(
  events: AsyncIterable<Anthropic.MessageStreamEvent | Anthropic.Beta.BetaRawMessageStreamEvent>,
): AsyncIterable<AnswerPiece> {
  let stopReason: string | null = null;
  for await (const event of events) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield { text: event.delta.text };
    } else if (event.type === "message_delta") stopReason = event.delta.stop_reason;
  }
  assertComplete(stopReason);
}

/**
 * Throws when a stream ended without finishing its answer: cut off by the answer-length cap, or
 * ended before the model said why it stopped (a dropped connection). The page then marks the
 * answer incomplete instead of showing it as done.
 */
export function assertComplete(stopReason: string | null) {
  if (stopReason === "max_tokens") throw new Error("The answer reached its length limit.");
  if (!stopReason) throw new Error("The model's stream ended before the answer was finished.");
}

/** The answer-length cap: OPENUI_MAX_TOKENS when set, else the provider's default. */
const tokenLimit = (fallback: number) => Number(process.env.OPENUI_MAX_TOKENS) || fallback;

const claude = (model: string): Provider => ({
  name: "Claude",
  model,
  maxTokens: tokenLimit(64000),
  createClient: () => new Anthropic(),
  missingCredentials:
    "No model credentials: set MINIMAX_API_KEY or ANTHROPIC_API_KEY in examples/solid-chat/.env (or run `ant auth login`), then restart the dev server. Replay mode works without them.",
  stream: ({ client, maxTokens, system, messages, signal }) =>
    textOf(
      client.beta.messages.stream(
        {
          model,
          max_tokens: maxTokens,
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
  maxTokens: tokenLimit(32000),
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
  stream: ({ client, maxTokens, system, messages, signal }) =>
    textOf(
      client.messages.stream(
        {
          model,
          max_tokens: maxTokens,
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          messages,
        },
        { signal },
      ),
    ),
});

/** The models the page may pick from: OPENUI_MODELS, else just the configured one. */
function allowedModels(): string[] {
  const listed = (process.env.OPENUI_MODELS ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return listed.length ? listed : [currentProvider().model];
}

/** Read at request time: Vite loads .env after this module is imported. */
function currentProvider(requested?: string): Provider {
  const model =
    requested ||
    process.env.OPENUI_MODEL?.trim() ||
    process.env.OPENUI_MODELS?.split(",")[0]?.trim();
  const minimaxKey = process.env.MINIMAX_API_KEY?.trim();
  return minimaxKey
    ? minimax(model || "MiniMax-M3", minimaxKey)
    : claude(model || "claude-opus-5-5");
}

/** Whether Claude can authenticate: a key or token in the environment, or an `ant auth login` profile. */
async function hasClaudeCredentials(): Promise<boolean> {
  if (process.env.ANTHROPIC_API_KEY?.trim() || process.env.ANTHROPIC_AUTH_TOKEN?.trim())
    return true;
  return loadConfig().then(
    (config) => config !== null,
    () => false,
  );
}

/**
 * Emitted on the response when a request ends without an answer after its headers were sent (so
 * its status is 200): a server that counts uses (rate limits) can give this one back.
 */
export const UNANSWERED = "openui:unanswered";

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
export function chatHandler(
  getSystemPrompt: () => Promise<string>,
  options: ChatOptions = {},
): Connect.NextHandleFunction {
  // One client per provider configuration, created on first use.
  const clients = new Map<string, Anthropic>();

  return async (req, res, next) => {
    if (req.url === "/api/info") {
      const { name, model } = currentProvider();
      // Without credentials no provider can answer: name none, so the page keeps Live mode off.
      if (name === "Claude" && !(await hasClaudeCredentials())) {
        return sendJson(res, 200, { ...options.info, provider: null });
      }
      return sendJson(res, 200, {
        ...options.info,
        provider: name,
        model,
        models: allowedModels(),
      });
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
    let requestedModel: string | undefined;
    try {
      const body = (await readJson(req, 1024 * 1024)) as { messages?: unknown; model?: unknown };
      if (body.model !== undefined) {
        if (typeof body.model !== "string" || !allowedModels().includes(body.model)) {
          return fail(res, 400, `Pick one of these models: ${allowedModels().join(", ")}.`);
        }
        requestedModel = body.model;
      }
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

    const provider = currentProvider(requestedModel);
    const abort = new AbortController();
    res.on("close", () => abort.abort());

    // Once the headers are sent, progress and errors travel in-band as control lines: a record
    // separator (U+001E), JSON, newline. src/stream.ts reads them.
    const start = () => {
      if (res.headersSent) return;
      res.statusCode = 200;
      res.setHeader("content-type", "text/plain; charset=utf-8");
      res.setHeader("cache-control", "no-cache");
      res.setHeader("x-model", `${provider.name} ${provider.model}`);
      res.flushHeaders();
    };
    const send = (value: object) => res.write(`\u001e${JSON.stringify(value)}\n`);
    let wroteText = false;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    // A replacement answer can take minutes: start now and keep the connection busy, so no proxy
    // gives up.
    if (options.answer) {
      start();
      send({ status: `${provider.model} is thinking` });
      heartbeat = setInterval(() => send({}), 15_000);
    }

    try {
      const key = `${provider.name}:${process.env.MINIMAX_BASE_URL ?? ""}`;
      let client = clients.get(key);
      if (!client) clients.set(key, (client = provider.createClient()));

      const system = (await getSystemPrompt()) + (options.instructions ?? "");
      const answer = options.answer ?? provider.stream;
      const pieces = answer({
        client,
        model: provider.model,
        maxTokens: provider.maxTokens,
        system,
        messages,
        signal: abort.signal,
      });
      for await (const piece of pieces) {
        if ("status" in piece) {
          if (!wroteText) send({ status: piece.status });
          continue;
        }
        start();
        if (!wroteText) clearInterval(heartbeat);
        wroteText = true;
        res.write(piece.text.replaceAll("\u001e", ""));
      }
      clearInterval(heartbeat);
      if (!wroteText) {
        const message = `${provider.name} returned no text (it may have declined the request).`;
        if (!res.headersSent) return fail(res, 502, message);
        res.emit(UNANSWERED);
        send({ error: message });
      }
      res.end();
    } catch (error) {
      clearInterval(heartbeat);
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
      if (res.headersSent) {
        // The status is already 200: the error travels as a control line, so the page shows the
        // answer as failed or incomplete, and a server that counts uses learns when nothing was
        // answered.
        if (!wroteText) res.emit(UNANSWERED);
        send({ error: message });
        res.end();
      } else fail(res, noCredentials ? 401 : 502, message);
    }
  };
}

/** Vite plugin: serves /api/chat, /api/info and /api/tools/* from the dev server. */
export function chatApi(options: ChatOptions = {}): Plugin {
  let server: ViteDevServer | undefined;
  let prompt: Promise<string> | undefined;
  // The prompt comes from the same library the page renders with, loaded through Vite. Found from
  // this file, so the plugin also works in another project's dev server.
  const promptModule = fileURLToPath(new URL("../src/prompt.ts", import.meta.url));
  const systemPrompt = () =>
    (prompt ??= server!
      .ssrLoadModule(promptModule)
      .then((m) => (m as { systemPrompt: string }).systemPrompt));

  return {
    name: "openui-chat-api",
    configureServer(s) {
      server = s;
      s.middlewares.use(chatHandler(systemPrompt, options));
    },
  };
}
