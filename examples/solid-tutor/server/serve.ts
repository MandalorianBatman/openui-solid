// The public demo's server: the built page (dist/) plus the same /api routes the dev server has,
// with limits on the routes that spend the model key. Built by `pnpm build:server` into one file,
// dist-server/serve.mjs, and run with Node (see deploy/README.md).
//
// Environment:
//   MINIMAX_API_KEY, OPENUI_MODEL, ...  as for the chat demo (examples/solid-chat/server/chatApi.ts)
//   OPENUI_TUTOR_REPO, OPENUI_TUTOR_NAME  tutor mode (server/tutor.ts)
//   PORT                    default 8787
//   HOST                     default 127.0.0.1 (only the tunnel in front of it should reach it)
//   STATIC_DIR               default ../dist next to this file
//   CHAT_PER_IP_HOUR         live answers per visitor per hour, default 15
//   CHAT_PER_DAY             live answers for the whole site per day, default 300
//   TOOLS_PER_IP_HOUR        search calls per visitor per hour, default 60
//   TOOLS_PER_DAY            search calls for the whole site per day, default 1000
//   MAX_CHAT_BYTES           largest conversation a chat request may send, default 98304
//   TRUST_CF_CONNECTING_IP   "1" (default): the visitor's IP is Cloudflare's cf-connecting-ip header
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";
import { systemPrompt } from "solid-chat-example/prompt";
import { availableTools, chatHandler, UNANSWERED } from "solid-chat-example/server";
import { tutorMode } from "./tutor.ts";

const env = (name: string, fallback: number) => {
  const raw = process.env[name]?.trim();
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

const port = env("PORT", 8787);
const host = process.env.HOST ?? "127.0.0.1";
const staticDir = resolve(
  process.env.STATIC_DIR ?? fileURLToPath(new URL("../dist", import.meta.url)),
);
const chatPerIpHour = env("CHAT_PER_IP_HOUR", 15);
const chatPerDay = env("CHAT_PER_DAY", 300);
const toolsPerIpHour = env("TOOLS_PER_IP_HOUR", 60);
const toolsPerDay = env("TOOLS_PER_DAY", 1000);
const maxChatBytes = env("MAX_CHAT_BYTES", 96 * 1024);
const trustCloudflare = process.env.TRUST_CF_CONNECTING_IP !== "0";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Past this many tracked visitors, new ones are refused until old windows expire. */
const MAX_TRACKED = 50_000;

/** A fixed-window counter per key: `take` returns a ticket when one more use fits, else undefined. */
class Window {
  private uses = new Map<string, { start: number; count: number }>();
  constructor(
    private limit: number,
    private ms: number,
  ) {}
  take(key: string, now = Date.now()): number | undefined {
    let entry = this.uses.get(key);
    if (!entry || now - entry.start >= this.ms) {
      if (!entry && this.uses.size >= MAX_TRACKED) return undefined;
      entry = { start: now, count: 0 };
      this.uses.set(key, entry);
    }
    if (entry.count >= this.limit) return undefined;
    entry.count++;
    return entry.start;
  }
  /** Gives back a use that was taken but not spent, if its window is still the current one. */
  refund(key: string, ticket: number) {
    const entry = this.uses.get(key);
    if (entry && entry.start === ticket && entry.count > 0) entry.count--;
  }
  sweep(now = Date.now()) {
    for (const [key, entry] of this.uses) if (now - entry.start >= this.ms) this.uses.delete(key);
  }
}

const chatPerVisitor = new Window(chatPerIpHour, HOUR);
const chatSiteWide = new Window(chatPerDay, DAY);
const toolsPerVisitor = new Window(toolsPerIpHour, HOUR);
const toolsSiteWide = new Window(toolsPerDay, DAY);
const windows = [chatPerVisitor, chatSiteWide, toolsPerVisitor, toolsSiteWide];
setInterval(() => windows.forEach((w) => w.sweep()), 5 * MINUTE).unref();

/**
 * Who the visitor is, for the per-visitor limits. An IPv6 visitor usually controls a whole /64,
 * so the key is that prefix rather than the full address.
 */
function visitorKey(req: IncomingMessage): string {
  const forwarded = trustCloudflare ? req.headers["cf-connecting-ip"] : undefined;
  const ip = (typeof forwarded === "string" && forwarded) || req.socket.remoteAddress || "unknown";
  if (!ip.includes(":") || ip.startsWith("::ffff:")) return ip;
  const [head = "", tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::")
    ? [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right]
    : left;
  return `${groups
    .slice(0, 4)
    .map((g) => parseInt(g || "0", 16).toString(16))
    .join(":")}::/64`;
}

function refuse(res: ServerResponse, status: number, message: string, retryAfterSeconds?: number) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  if (retryAfterSeconds) res.setHeader("retry-after", String(retryAfterSeconds));
  res.end(JSON.stringify({ error: message }));
}

const SWITCH_TO_REPLAY = "Switch to Replay to see recorded answers.";
const tools = new Set(availableTools().keys());

/** Applies the limits; returns false when it has already answered the request. */
function admit(req: IncomingMessage, res: ServerResponse): boolean {
  if (req.method !== "POST") return true;
  const visitor = visitorKey(req);
  if (req.url === "/api/chat") {
    // The conversation is sent to the model whole: keep a public request to a normal chat's size.
    const length = Number(req.headers["content-length"]);
    if (!Number.isFinite(length) || length > maxChatBytes) {
      refuse(res, 413, `This public demo keeps conversations short: start a new chat.`);
      return false;
    }
    const mine = chatPerVisitor.take(visitor);
    if (mine === undefined) {
      refuse(
        res,
        429,
        `This public demo allows ${chatPerIpHour} live answers an hour per visitor. ${SWITCH_TO_REPLAY}`,
        3600,
      );
      return false;
    }
    const site = chatSiteWide.take("site");
    if (site === undefined) {
      chatPerVisitor.refund(visitor, mine);
      refuse(res, 429, `The public demo has used today's live answers. ${SWITCH_TO_REPLAY}`, 3600);
      return false;
    }
    // A request the handler refuses before streaming (bad JSON, wrong origin), or one that ends
    // without an answer, costs the visitor nothing.
    let refunded = false;
    const refund = () => {
      if (refunded) return;
      refunded = true;
      chatPerVisitor.refund(visitor, mine);
      chatSiteWide.refund("site", site);
    };
    res.once(UNANSWERED, refund);
    res.on("finish", () => {
      if (res.statusCode >= 400 && res.statusCode < 500) refund();
    });
    return true;
  }
  const tool = req.url?.match(/^\/api\/tools\/([a-z_]+)$/)?.[1];
  if (tool && tools.has(tool)) {
    if (toolsPerVisitor.take(visitor) === undefined) {
      refuse(res, 429, "Too many searches from this visitor: try again later.", 3600);
      return false;
    }
    if (toolsSiteWide.take("site") === undefined) {
      refuse(res, 429, "The public demo has used today's searches.", 3600);
      return false;
    }
  }
  return true;
}

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

async function serveStatic(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.end();
    return;
  }
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  } catch {
    res.statusCode = 400;
    res.end();
    return;
  }
  let file = normalize(join(staticDir, pathname));
  if (file !== staticDir && !file.startsWith(staticDir + sep)) {
    res.statusCode = 404;
    res.end();
    return;
  }
  let info = await stat(file).catch(() => undefined);
  if (info?.isDirectory()) {
    file = join(file, "index.html");
    info = await stat(file).catch(() => undefined);
  }
  if (!info?.isFile()) {
    // The page has one route: anything that is not a file (and not an asset) gets the page.
    if (pathname.startsWith("/assets/") || extname(pathname)) {
      res.statusCode = 404;
      res.end("Not found");
      return;
    }
    file = join(staticDir, "index.html");
    info = await stat(file);
  }
  res.statusCode = 200;
  res.setHeader("content-type", types[extname(file)] ?? "application/octet-stream");
  res.setHeader("content-length", info.size);
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader(
    "cache-control",
    file.startsWith(join(staticDir, "assets") + sep)
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  );
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  // pipeline closes the file when the visitor disconnects mid-download.
  pipeline(createReadStream(file), res, () => {});
}

const api = chatHandler(() => Promise.resolve(systemPrompt), tutorMode());

const server = createServer((req, res) => {
  if (req.url === "/healthz") {
    res.end("ok");
    return;
  }
  if (req.url?.startsWith("/api/")) {
    if (!admit(req, res)) return;
    // Streamed answers must reach the browser as they are written: no-transform stops a proxy
    // from compressing (and so buffering) them, whatever cache-control the handler sets.
    const setHeader = res.setHeader.bind(res);
    res.setHeader = (name, value) =>
      setHeader(name, name.toLowerCase() === "cache-control" ? "no-cache, no-transform" : value);
    res.setHeader("cache-control", "no-cache");
    void api(req, res, () => {
      res.statusCode = 404;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "Not found." }));
    });
    return;
  }
  serveStatic(req, res).catch((error: unknown) => {
    console.error(error);
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  });
});

// A visitor's stalled upload must not hold a socket forever.
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;

server.listen(port, host, () => {
  console.info(`openui-solid demo on http://${host}:${port} (static ${staticDir})`);
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
