// Tutor mode: Live answers explain or quiz AI engineering topics, grounded in a local clone of a
// repository (the public demo uses austere-axi). The model reads the clone through three tools
// before it writes its answer; the server runs them (they are not page Query tools). tutorMode()
// hands this to the chat routes as ChatOptions: extra instructions and a tool-loop answer.
//
// Enabled by OPENUI_TUTOR_REPO=<path to the clone>. OPENUI_TUTOR_NAME names it in the prompt.
import Anthropic from "@anthropic-ai/sdk";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import {
  assertComplete,
  type AnswerPiece,
  type AnswerRequest,
  type ChatOptions,
} from "solid-chat-example/server";

const TEXT = new Set([
  ".md",
  ".mdx",
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".cjs",
  ".json",
  ".yml",
  ".yaml",
  ".css",
  ".sh",
  ".txt",
  ".toml",
  ".html",
]);
const SKIP = new Set([".git", "node_modules", "dist", "build", "coverage", ".next", ".turbo"]);
const MAX_FILE = 256 * 1024;
const MAX_READ_LINES = 220;
const MAX_RESULT = 12 * 1024;

interface RepoFile {
  path: string;
  lines: string[];
}

interface Repo {
  name: string;
  files: RepoFile[];
  byPath: Map<string, RepoFile>;
}

/** Loads the clone's text files into memory (a few MB for austere-axi). */
function loadRepo(root: string, name: string): Repo {
  const files: RepoFile[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") && entry.name !== ".agents" && entry.name !== ".github")
        continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name)) walk(full);
      } else if (entry.isFile() && TEXT.has(extname(entry.name).toLowerCase())) {
        if (entry.name === "package-lock.json" || statSync(full).size > MAX_FILE) continue;
        const path = relative(root, full).split(sep).join("/");
        files.push({ path, lines: readFileSync(full, "utf8").split(/\r?\n/) });
      }
    }
  };
  walk(root);
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { name, files, byPath: new Map(files.map((f) => [f.path, f])) };
}

const clip = (text: string) =>
  text.length > MAX_RESULT ? `${text.slice(0, MAX_RESULT)}\n… (cut at ${MAX_RESULT} bytes)` : text;

/** Ranks files by how many of the query's words they contain, then shows the best lines. */
function search(repo: Repo, query: string, limit: number): string {
  const terms = [...new Set(query.toLowerCase().match(/[a-z0-9_$@.-]{2,}/g) ?? [])].slice(0, 8);
  if (!terms.length) return "Give a query of one or more words.";
  const ranked: { file: RepoFile; score: number; hits: number[] }[] = [];
  for (const file of repo.files) {
    const pathLower = file.path.toLowerCase();
    const seen = new Set<string>();
    const hits: number[] = [];
    file.lines.forEach((line, i) => {
      const lower = line.toLowerCase();
      let lineHit = false;
      for (const term of terms)
        if (lower.includes(term)) {
          seen.add(term);
          lineHit = true;
        }
      if (lineHit) hits.push(i);
    });
    for (const term of terms) if (pathLower.includes(term)) seen.add(term);
    if (!seen.size) continue;
    // Docs explain; prefer them over code when the match is equal.
    const docBonus = /\.(md|mdx)$/.test(file.path) ? 0.5 : 0;
    ranked.push({
      file,
      score: seen.size * 10 + Math.min(hits.length, 20) * 0.2 + docBonus,
      hits,
    });
  }
  ranked.sort((a, b) => b.score - a.score);
  if (!ranked.length) return `No file mentions ${terms.join(", ")}.`;
  const out: string[] = [];
  for (const { file, hits } of ranked.slice(0, limit)) {
    out.push(`## ${file.path} (${file.lines.length} lines)`);
    for (const i of hits.slice(0, 4)) out.push(`${i + 1}: ${file.lines[i]!.trim().slice(0, 200)}`);
  }
  return clip(out.join("\n"));
}

function read(repo: Repo, path: string, start: number, end: number): string {
  const file = repo.byPath.get(path.replace(/^\.?\//, ""));
  if (!file) {
    const near = repo.files
      .filter((f) => f.path.endsWith(path.split("/").pop() ?? path))
      .slice(0, 5)
      .map((f) => f.path);
    return `No file ${path}.${near.length ? ` Did you mean: ${near.join(", ")}?` : ""}`;
  }
  const from = Math.max(1, start || 1);
  const to = Math.min(
    file.lines.length,
    end || from + MAX_READ_LINES - 1,
    from + MAX_READ_LINES - 1,
  );
  const body = file.lines
    .slice(from - 1, to)
    .map((line, i) => `${from + i}: ${line}`)
    .join("\n");
  const more = to < file.lines.length ? `\n… ${file.lines.length - to} more lines` : "";
  return clip(`## ${file.path} lines ${from}-${to} of ${file.lines.length}\n${body}${more}`);
}

function list(repo: Repo, dir: string): string {
  const clean = dir
    .trim()
    .replace(/^\.?\/+/, "")
    .replace(/\/+$/, "");
  const prefix = clean && clean !== "." ? `${clean}/` : "";
  const children = new Map<string, number>();
  for (const file of repo.files) {
    if (!file.path.startsWith(prefix)) continue;
    const rest = file.path.slice(prefix.length);
    const slash = rest.indexOf("/");
    const name = slash === -1 ? rest : `${rest.slice(0, slash)}/`;
    children.set(name, (children.get(name) ?? 0) + 1);
  }
  if (!children.size) return `No directory ${dir}.`;
  return clip(
    [...children]
      .map(([name, count]) => (name.endsWith("/") ? `${name} (${count} files)` : name))
      .join("\n"),
  );
}

const tutorTools: Anthropic.Tool[] = [
  {
    name: "repo_search",
    description:
      "Search the repository's text files for words. Returns the best-matching files with matching lines (path, line number, text). Use 2-5 specific words.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: 'Words to find, e.g. "annotation statement name"' },
        limit: { type: "number", description: "Files to show, 1-10 (default 6)" },
      },
      required: ["query"],
    },
  },
  {
    name: "repo_read",
    description: `Read a file from the repository by path, up to ${MAX_READ_LINES} lines at a time, with line numbers.`,
    input_schema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: 'Path from the repository root, e.g. "docs/how-it-works.md"',
        },
        start_line: { type: "number" },
        end_line: { type: "number" },
      },
      required: ["path"],
    },
  },
  {
    name: "repo_list",
    description: "List a directory of the repository (files, and subdirectories with file counts).",
    input_schema: {
      type: "object",
      properties: { dir: { type: "string", description: 'e.g. "docs" or "" for the root' } },
    },
  },
];

const num = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : fallback;
const str = (value: unknown) => (typeof value === "string" ? value : "");

/** Runs one tool call; returns its text result and a short status line for the page. */
function runTutorTool(
  repo: Repo,
  name: string,
  input: Record<string, unknown>,
): { result: string; status: string } {
  switch (name) {
    case "repo_search": {
      const query = str(input.query).slice(0, 200);
      return {
        result: search(repo, query, Math.min(10, Math.max(1, num(input.limit, 6)))),
        status: `Searching ${repo.name} for “${query}”`,
      };
    }
    case "repo_read": {
      const path = str(input.path).slice(0, 300);
      return {
        result: read(repo, path, num(input.start_line, 1), num(input.end_line, 0)),
        status: `Reading ${path}`,
      };
    }
    case "repo_list": {
      const dir = str(input.dir).slice(0, 300);
      return { result: list(repo, dir), status: `Listing ${dir || repo.name}` };
    }
    default:
      return { result: `No tool named ${name}.`, status: `Unknown tool ${name}` };
  }
}

/** The tutor's part of the system prompt (appended to OpenUI's prompt). */
function tutorPrompt(repo: Repo): string {
  const docs = repo.files
    .filter((f) => /^(README|AGENTS|docs\/[^/]+)\.mdx?$/.test(f.path))
    .map((f) => f.path)
    .join(", ");
  return `
## Your role: AI Engineering tutor

You teach AI engineering: how coding agents, LLM tools and AI-built interfaces are designed, built, measured and kept safe. Your source of truth is ${repo.name}, a real open-source project whose repository you can read with repo_search, repo_read and repo_list. Its main docs: ${docs}.

Every answer does ONE of these:
- EXPLAIN a topic: a clear, visual lesson (steps, cards, a comparison table, a callout with the key idea), grounded in what ${repo.name} actually does. Cite the files you used (a small "Sources" list of repository paths).
- QUIZ the learner: 3-5 questions about a topic, each a RadioGroup bound to its own $variable, with a "Check answers" button that sets $checked via @Set($checked, true). After checking, show per-question feedback with ternaries (e.g. q1Result = $checked ? ($q1 == "b" ? Callout("success", "Correct", why) : Callout("error", "Not quite", why)) : null), and a score line. Questions must be answerable from ${repo.name}'s real design, not trivia.
- When the learner submits an answer or asks to continue, grade it or go one level deeper.

Topics you cover (always tie them to ${repo.name}): agent feedback loops and human review; structured UI output (OpenUI Lang) vs HTML; token budgets and cost; streaming and partial parsing; tool and MCP design; prompts, skills and agent instructions; evals and benchmarks; security of agent-generated content; sync protocols and collaboration.

If the learner asks about something unrelated to AI engineering, answer with a short Callout saying this demo is an AI engineering tutor, plus 3 Buttons with @ToAssistant suggestions of related topics. Do not answer the unrelated question.

Before answering, use the repository tools: search for the topic, then read the most relevant doc section (1-4 tool calls; stop as soon as you have what you need). Do not write any text before or between tool calls: your first text is the OpenUI Lang answer itself, starting with root = Stack(...). Never invent file paths, features or numbers: use only what you read.
`;
}

/** Most tool rounds before the model must answer. */
const ROUNDS = 6;
/** Most tool calls run per round; extra calls are answered "skipped". */
const CALLS_PER_ROUND = 4;
/** Total tool-result text one answer may read; after that the model must answer. */
const READ_BUDGET = 64 * 1024;

/**
 * One tutor answer: the model reads the repository with tools, then writes its OpenUI Lang answer.
 * Each tool call shows on the page as a status line. Text before the program starts (narration
 * between tool calls) is dropped.
 */
async function* answer(
  repo: Repo,
  { client, model, maxTokens, system, messages, signal }: AnswerRequest,
): AsyncIterable<AnswerPiece> {
  const convo = [...messages];
  let read = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const last = round === ROUNDS - 1 || read >= READ_BUDGET;
    const stream = client.messages.stream(
      {
        model,
        max_tokens: maxTokens,
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        tools: tutorTools,
        tool_choice: last ? { type: "none" } : { type: "auto" },
        messages: convo,
      },
      { signal },
    );
    let pending = "";
    let answering = false;
    for await (const event of stream) {
      if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
      if (answering) {
        yield { text: event.delta.text };
        continue;
      }
      pending += event.delta.text;
      const start = pending.search(/^[ \t]*\$?[A-Za-z_]\w*[ \t]*=/m);
      if (start !== -1) {
        answering = true;
        yield { text: pending.slice(start) };
        pending = "";
      }
    }
    const message = await stream.finalMessage();
    if (answering) assertComplete(message.stop_reason);
    const calls = message.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
    );
    if (answering || !calls.length) {
      if (!answering && pending.trim()) yield { text: pending };
      return;
    }
    convo.push({ role: "assistant", content: message.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const [i, call] of calls.entries()) {
      if (i >= CALLS_PER_ROUND || read >= READ_BUDGET) {
        results.push({
          type: "tool_result",
          tool_use_id: call.id,
          content: "Skipped: this answer has read enough. Answer with what you have.",
        });
        continue;
      }
      const input = (call.input ?? {}) as Record<string, unknown>;
      const { result, status } = runTutorTool(repo, call.name, input);
      read += result.length;
      yield { status };
      results.push({ type: "tool_result", tool_use_id: call.id, content: result });
    }
    convo.push({ role: "user", content: results });
  }
}

/** The chat routes' options for tutor mode, from the environment; undefined when it is off. */
export function tutorMode(): ChatOptions | undefined {
  const root = process.env.OPENUI_TUTOR_REPO?.trim();
  if (!root) return undefined;
  const repo = loadRepo(root, process.env.OPENUI_TUTOR_NAME?.trim() || "the repository");
  return {
    instructions: tutorPrompt(repo),
    answer: (request) => answer(repo, request),
    info: { tutor: repo.name },
  };
}
