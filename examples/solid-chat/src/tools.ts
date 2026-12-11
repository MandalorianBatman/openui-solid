// Tools the model can call with Query("name", args, defaults). The page runs them once the answer
// is complete and the components bound to their results update.
//   search_images, web_search  -> run on the dev server (server/searchTools.ts)
//   list_tickets               -> answers from memory, for the replayed support-queue sample

/** Calls a tool on the example's dev server. */
async function serverTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  const response = await fetch(`/api/tools/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(args ?? {}),
  });
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new Error(body?.error ?? `${name} failed (${response.status})`);
  return body;
}

const TICKETS = [
  { title: "Checkout fails on Safari 18", customer: "Northwind", priority: "high", status: "open" },
  { title: "Invoice PDF shows wrong VAT", customer: "Contoso", priority: "medium", status: "open" },
  { title: "SSO login loops after reset", customer: "Fabrikam", priority: "high", status: "open" },
  { title: "Export to CSV drops emoji", customer: "Tailspin", priority: "low", status: "closed" },
  {
    title: "Webhook retries too aggressive",
    customer: "Litware",
    priority: "medium",
    status: "closed",
  },
  { title: "Dark mode chart contrast", customer: "Adatum", priority: "low", status: "open" },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const tools = {
  search_images: (args: Record<string, unknown>) => serverTool("search_images", args),
  web_search: (args: Record<string, unknown>) => serverTool("web_search", args),
  // A short delay so the renderer's query loading state is visible.
  async list_tickets(args: Record<string, unknown>) {
    await wait(700);
    const status = typeof args.status === "string" ? args.status : "all";
    return { rows: status === "all" ? TICKETS : TICKETS.filter((t) => t.status === status) };
  },
};
