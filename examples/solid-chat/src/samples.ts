// Recorded answers for replay mode: streamed chunk by chunk exactly as a model would, so the
// renderer can be judged without an API key. The first six are OpenUI's own prompt examples
// (openuiExamples); the last two exercise state, queries and actions.
import { openuiExamples } from "openui-solid-ui";

export interface Sample {
  id: string;
  prompt: string;
  hint: string;
  answer: string;
}

/** An official example without its "Example N — title:" heading. */
const official = (n: number) => openuiExamples[n]!.replace(/^Example \d+ — [^\n]*\n\n/, "").trim();

const SUPPORT_QUEUE = `$status = "all"
root = Stack([title, kpis, filter, ticketsCard])
title = TextContent("Support queue", "large-heavy")
kpis = Stack([openCard, urgentCard, shownCard], "row", "m", "stretch", "start", true)
openCard = Card([TextContent("Open", "small"), TextContent("" + @Count(@Filter(tickets.rows, "status", "==", "open")), "large-heavy")], "sunk")
urgentCard = Card([TextContent("High priority", "small"), TextContent("" + @Count(@Filter(tickets.rows, "priority", "==", "high")), "large-heavy")], "sunk")
shownCard = Card([TextContent("Showing", "small"), TextContent("" + @Count(tickets.rows), "large-heavy")], "sunk")
filter = FormControl("Status", Select("status", statusOptions, "All tickets", null, $status), "The table re-queries when this changes")
statusOptions = [SelectItem("all", "All"), SelectItem("open", "Open"), SelectItem("closed", "Closed")]
ticketsCard = Card([CardHeader("Tickets", "Loaded with Query(\\"list_tickets\\")"), ticketsTable])
ticketsTable = Table([Col("Ticket", tickets.rows.title), Col("Customer", tickets.rows.customer), Col("Priority", @Each(tickets.rows, "t", Tag(t.priority, null, "sm", t.priority == "high" ? "danger" : t.priority == "medium" ? "warning" : "neutral"))), Col("Status", tickets.rows.status)])
tickets = Query("list_tickets", { status: $status }, { rows: [] })`;

const PLAN_BUILDER = `$plan = "pro"
$seats = 5
root = Stack([title, team, total, next])
title = TextContent("Build your plan", "large-heavy")
team = Card([CardHeader("Your team", "Everything below updates as you change it"), planField, seatsRow])
planField = FormControl("Plan", Select("plan", plans, "Pick a plan", null, $plan))
plans = [SelectItem("starter", "Starter: $8 per seat"), SelectItem("pro", "Pro: $15 per seat"), SelectItem("scale", "Scale: $24 per seat")]
seatsRow = Stack([seatsText, seatButtons], "row", "m", "center", "between")
seatsText = TextContent("**" + $seats + "** seats", "large")
seatButtons = Buttons([Button("Remove seat", Action([@Set($seats, $seats > 1 ? $seats - 1 : 1)]), "secondary", "normal", "small"), Button("Add seat", Action([@Set($seats, $seats + 1)]), "secondary", "normal", "small")])
price = $plan == "starter" ? 8 : $plan == "pro" ? 15 : 24
total = Callout("info", "$" + price * $seats + " per month", $seats + " seats on " + $plan + " at $" + price + " per seat.")
next = Buttons([Button("Start trial", @ToAssistant("Start a trial of the plan I picked"), "primary"), Button("Reset", Action([@Reset($plan, $seats)]), "tertiary")])`;

export const SAMPLES: Sample[] = [
  {
    id: "queue",
    prompt: "Show me the support queue and let me filter it",
    hint: "Query · $state · @Filter · @Each",
    answer: SUPPORT_QUEUE,
  },
  {
    id: "plan",
    prompt: "Help me pick a plan for my team",
    hint: "$state · @Set · expressions",
    answer: PLAN_BUILDER,
  },
  {
    id: "chart",
    prompt: "Compare Q4 revenue for our two products",
    hint: "BarChart · Series",
    answer: official(1),
  },
  {
    id: "form",
    prompt: "I want to contact your team",
    hint: "Form · validation",
    answer: official(2),
  },
  { id: "tabs", prompt: "React vs Vue, briefly", hint: "Tabs · Callout", answer: official(3) },
  {
    id: "kpis",
    prompt: "How is the business doing this month?",
    hint: "Card blocks · Icons",
    answer: official(4),
  },
  {
    id: "table",
    prompt: "Which programming languages are most popular?",
    hint: "Table",
    answer: official(0),
  },
  {
    id: "roster",
    prompt: "Set up my team roster and preferences",
    hint: "EditableTable · Chips",
    answer: official(5),
  },
];

/** The best recorded answer for a typed prompt (replay mode has no model). */
export function sampleFor(prompt: string): Sample {
  const exact = SAMPLES.find((s) => s.prompt === prompt);
  if (exact) return exact;
  const words = new Set(prompt.toLowerCase().match(/[a-z]+/g) ?? []);
  let best = SAMPLES[0]!;
  let bestScore = -1;
  for (const s of SAMPLES) {
    const score = (s.prompt.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) =>
      words.has(w),
    ).length;
    if (score > bestScore) [best, bestScore] = [s, score];
  }
  return best;
}

const lang = (value: unknown) => JSON.stringify(value ?? "");

/** Replay's answer to a submitted form or a clicked action: what the app received. */
export function acknowledgement(message: string, formState?: Record<string, unknown>): string {
  const fields = Object.entries(flattenForm(formState));
  const lines = [
    `root = Stack([done${fields.length ? ", received" : ""}])`,
    `done = Callout("success", ${lang(message)}, "Replay mode has no model, so here is what this action sent to the assistant.")`,
  ];
  if (fields.length) {
    lines.push(
      `received = Card([CardHeader("Form values"), Table([Col("Field", ${lang(fields.map(([k]) => k))}), Col("Value", ${lang(fields.map(([, v]) => formatValue(v)))})])])`,
    );
  }
  return lines.join("\n");
}

/** Form state is { form: { field: { value, componentType } } }: flatten it to field -> value. */
function flattenForm(state?: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(state ?? {})) {
    if (key.startsWith("$")) continue;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [field, entry] of Object.entries(value as Record<string, unknown>)) {
        out[field] =
          entry && typeof entry === "object" && "value" in entry
            ? (entry as { value: unknown }).value
            : entry;
      }
    }
  }
  return out;
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(formatValue).join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return value == null || value === "" ? "(empty)" : String(value);
}
