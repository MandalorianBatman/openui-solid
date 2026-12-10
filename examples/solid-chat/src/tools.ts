// Tools the model can call with Query("name", args, defaults). In a real app these would hit
// your API or an MCP server; here they answer from memory after a short delay, so the
// renderer's query loading state is visible.

const TICKETS = [
  { title: "Checkout fails on Safari 18", customer: "Northwind", priority: "high", status: "open" },
  { title: "Invoice PDF shows wrong VAT", customer: "Contoso", priority: "medium", status: "open" },
  { title: "SSO login loops after reset", customer: "Fabrikam", priority: "high", status: "open" },
  { title: "Export to CSV drops emoji", customer: "Tailspin", priority: "low", status: "closed" },
  { title: "Webhook retries too aggressive", customer: "Litware", priority: "medium", status: "closed" },
  { title: "Dark mode chart contrast", customer: "Adatum", priority: "low", status: "open" },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const tools = {
  async list_tickets(args: Record<string, unknown>) {
    await wait(700);
    const status = typeof args.status === "string" ? args.status : "all";
    return { rows: status === "all" ? TICKETS : TICKETS.filter((t) => t.status === status) };
  },
};
