/** What the URL is for: `image` also accepts `data:image/` URLs, `link` also accepts `mailto:`. */
export type UrlKind = "image" | "link";

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
// SVG is left out: it can carry script when opened on its own.
const DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp)[;,]/i;
// Browsers read `//host`, `\\host` and `/\host` as another origin.
const OTHER_ORIGIN = /^(?:\/\/|\\|\/\\)/;
// URL parsers strip only tab, LF and CR from inside a URL; any other control character stays and
// can turn what looks like a scheme into a relative path (`h\u0001ttps:/x`).
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const INNER_WHITESPACE = /[\t\n\r]/g;
const HTTP_SCHEME = /^https?:/i;

/**
 * A URL from the model, or undefined unless it is `http(s):` or a path on the page's own origin
 * (plus `data:image/` for images and `mailto:` for links). Forms a browser may resolve to another
 * origin, such as `//host`, are refused.
 */
export function safeUrl(url: string | null | undefined, kind?: UrlKind): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed || CONTROL.test(trimmed)) return undefined;
  // URL parsers drop tabs and newlines, so "java\tscript:" is javascript:.
  const probe = trimmed.replace(INNER_WHITESPACE, "");
  // Spaces are not removed by parsers, but a path that starts "/ /" is refused all the same.
  if (OTHER_ORIGIN.test(probe.replace(/ /g, ""))) return undefined;
  const scheme = SCHEME.exec(probe)?.[1]?.toLowerCase();
  if (scheme === undefined || scheme === "http" || scheme === "https") return trimmed;
  if (scheme === "mailto") return kind === "link" ? trimmed : undefined;
  if (scheme === "data") return kind === "image" && DATA_IMAGE.test(probe) ? trimmed : undefined;
  return undefined;
}

/** `url` when safeUrl accepts it as a link and it is absolute `http(s)`: what a source may link to. */
export function httpUrl(url: string | null | undefined): string | undefined {
  const safe = safeUrl(url, "link");
  return safe && HTTP_SCHEME.test(safe.replace(INNER_WHITESPACE, "")) ? safe : undefined;
}

/** A CSS `url("...")` value for a model-provided image URL, or undefined when it is unsafe. */
export function toCssUrl(url: string | null | undefined): string | undefined {
  const safe = safeUrl(url);
  if (!safe) return undefined;
  return `url("${safe.replace(/[\\"\n\r]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}")`;
}
