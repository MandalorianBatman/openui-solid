// The tools behind Query("search_images", ...) and Query("web_search", ...). They run on the
// server: web search needs the MiniMax key, and Wikimedia asks API clients for a User-Agent.

const USER_AGENT = "openui-solid-demo/0.1 (https://github.com/MandalorianBatman/openui-solid)";

export interface ImageResult {
  src: string;
  alt: string;
  details: string;
}

export interface WebResult {
  title: string;
  url: string;
  snippet: string;
}

/** The fields of a Commons `imageinfo` entry this file reads (the `iiprop` of `commonsSearch`'s request). */
interface ImageInfo {
  mime: string;
  url: string;
  thumburl?: string;
  extmetadata?: Record<string, { value?: unknown } | undefined>;
}

const clampLimit = (value: unknown, fallback: number, max: number) => {
  const n = typeof value === "number" ? Math.floor(value) : fallback;
  return Math.min(Math.max(n, 1), max);
};

const stripHtml = (html: unknown) =>
  typeof html === "string"
    ? html
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .trim()
    : "";

/** One Commons search: freely licensed photos matching every word of `query`. */
async function commonsSearch(query: string, limit: number): Promise<ImageResult[]> {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrnamespace: "6", // File: pages
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: String(limit * 2), // some results are not photos
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "960",
  }).toString();

  // Commons answers bursts with 429 (and has the odd 5xx): wait briefly and try again, twice.
  let response = await fetch(url, { headers: { "user-agent": USER_AGENT } });
  for (const delay of [800, 2000]) {
    if (response.status !== 429 && response.status < 500) break;
    await new Promise((r) => setTimeout(r, delay));
    response = await fetch(url, { headers: { "user-agent": USER_AGENT } });
  }
  if (!response.ok) throw new Error(`Wikimedia Commons answered ${response.status}`);
  const data = (await response.json()) as {
    query?: { pages?: Record<string, { title: string; index?: number; imageinfo?: ImageInfo[] }> };
  };

  const pages = Object.values(data.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 0) - (b.index ?? 0),
  );
  const images: ImageResult[] = [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime)) continue;
    const meta = info.extmetadata ?? {};
    const alt = page.title
      .replace(/^File:/, "")
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/_/g, " ");
    const credit = [stripHtml(meta.Artist?.value), stripHtml(meta.LicenseShortName?.value)]
      .filter(Boolean)
      .join(" · ");
    images.push({
      src: info.thumburl ?? info.url,
      alt,
      details: credit ? `${credit} · Wikimedia Commons` : "Wikimedia Commons",
    });
    if (images.length === limit) break;
  }
  return images;
}

/**
 * Freely licensed photos from Wikimedia Commons, shaped for ImageGallery: { images: [{ src, alt, details }] }.
 * Commons matches every word, so a long query ("Kyoto temples Kinkaku-ji Ryoan-ji ...") can find
 * nothing: then its first three words, then its first two, are searched too.
 */
export async function searchImages(
  args: Record<string, unknown>,
): Promise<{ images: ImageResult[] }> {
  const query = String(args.query ?? "").trim();
  if (!query) return { images: [] };
  const limit = clampLimit(args.limit, 6, 12);
  const words = query.split(/\s+/);
  const attempts = [...new Set([query, words.slice(0, 3).join(" "), words.slice(0, 2).join(" ")])];

  const images: ImageResult[] = [];
  let failure: unknown;
  for (const attempt of attempts) {
    try {
      for (const image of await commonsSearch(attempt, limit)) {
        if (!images.some((i) => i.src === image.src)) images.push(image);
      }
    } catch (error) {
      failure ??= error; // a failed fallback keeps what earlier attempts found
    }
    if (images.length >= limit) break;
  }
  if (images.length === 0 && failure) throw failure;
  return { images: images.slice(0, limit) };
}

/** Web results from MiniMax's search API (the key's coding plan includes it). */
export async function webSearch(args: Record<string, unknown>): Promise<{ results: WebResult[] }> {
  const query = String(args.query ?? "").trim();
  const key = process.env.MINIMAX_API_KEY?.trim();
  if (!query) return { results: [] };
  if (!key) throw new Error("web_search needs MINIMAX_API_KEY in examples/solid-chat/.env");
  const limit = clampLimit(args.limit, 5, 10);

  const base = (process.env.MINIMAX_BASE_URL ?? "https://api.minimax.io/anthropic").replace(
    /\/anthropic\/?$/,
    "",
  );
  const response = await fetch(`${base}/v1/coding_plan/search`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ q: query }),
  });
  if (!response.ok) throw new Error(`MiniMax search answered ${response.status}`);
  const data = (await response.json()) as {
    organic?: Array<{ title?: string; link?: string; snippet?: string }>;
    base_resp?: { status_code?: number; status_msg?: string };
  };
  if (data.base_resp?.status_code) throw new Error(`MiniMax search: ${data.base_resp.status_msg}`);

  const results = (data.organic ?? [])
    .filter((r) => r.title && r.link && /^https?:\/\//.test(r.link))
    .slice(0, limit)
    .map((r) => ({ title: r.title!, url: r.link!, snippet: r.snippet ?? "" }));
  return { results };
}

type Tool = (args: Record<string, unknown>) => Promise<unknown>;

/** The tools this server can run, by name. web_search is offered only with a MiniMax key. */
export function availableTools(): Map<string, Tool> {
  const tools = new Map<string, Tool>([["search_images", searchImages]]);
  if (process.env.MINIMAX_API_KEY?.trim()) tools.set("web_search", webSearch);
  return tools;
}
