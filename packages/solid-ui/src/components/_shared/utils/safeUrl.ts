/** A URL from the model, or undefined when its scheme could run script. */
export function safeUrl(url: string | null | undefined): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed) return undefined;
  // URL parsers drop tabs, newlines and other control characters, so "java\tscript:" is javascript:.
  const probe = trimmed.replace(/[\u0000- ]/g, "");
  if (/^(?:javascript|data|vbscript|file):/i.test(probe)) return undefined;
  return trimmed;
}

/** A CSS `url("...")` value for a model-provided image URL, or undefined when it is unsafe. */
export function toCssUrl(url: string | null | undefined): string | undefined {
  const safe = safeUrl(url);
  if (!safe) return undefined;
  return `url("${safe.replace(/[\\"\n\r]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}")`;
}
