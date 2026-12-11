import DOMPurify from "dompurify";
import { marked } from "marked";
import { createMemo } from "solid-js";

/**
 * Markdown from the model, sanitized. Re-parsed as text streams in: a half-written `**bold`
 * shows as text until its closing marker arrives.
 */
export function Markdown(props: {
  text: string | null | undefined;
  inline?: boolean;
  class?: string;
}) {
  const html = createMemo(() => {
    const text = props.text ?? "";
    const raw = props.inline
      ? (marked.parseInline(text, { async: false }) as string)
      : (marked.parse(text, { async: false, gfm: true, breaks: true }) as string);
    return DOMPurify.sanitize(raw, { ADD_ATTR: ["target"] });
  });
  return props.inline ? (
    <span class={["oui-md", props.class]} innerHTML={html()} />
  ) : (
    <div class={["oui-md", props.class]} innerHTML={html()} />
  );
}
