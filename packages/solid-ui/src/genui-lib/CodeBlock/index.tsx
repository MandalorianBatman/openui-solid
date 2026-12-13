import { defineComponent } from "openui-solid";
import { createMemo, createSignal, For, onSettled } from "solid-js";
import { highlightLines } from "../../components/_shared/highlight.js";
import { CodeBlockSchema } from "./schema.js";

export { CodeBlockSchema } from "./schema.js";

export const CodeBlock = defineComponent({
  name: "CodeBlock",
  props: CodeBlockSchema,
  description: "Syntax-highlighted code block",
  component: (p) => {
    const [copied, setCopied] = createSignal(false);
    let timer: ReturnType<typeof setTimeout> | undefined;
    onSettled(() => () => clearTimeout(timer));

    const copy = async () => {
      try {
        await navigator.clipboard.writeText(p.props.codeString ?? "");
        setCopied(true);
        clearTimeout(timer);
        timer = setTimeout(() => setCopied(false), 1500);
      } catch {
        // Clipboard unavailable: there is nothing to confirm.
      }
    };

    const lines = createMemo(() => highlightLines(p.props.codeString ?? "", p.props.language));

    return (
      <div class="oui-code-block">
        <div class="oui-code-block__header">
          <span class="oui-code-block__language">{p.props.language}</span>
          <button type="button" class="oui-code-block__copy" onClick={copy}>
            {copied() ? "Copied" : "Copy"}
          </button>
        </div>
        <pre class="oui-code-block__pre" tabindex="0">
          <code class={`language-${p.props.language ?? ""}`}>
            {/* Rows are matched by position, so a streamed chunk updates the last lines in place. */}
            <For each={lines()} keyed={false}>
              {(line, i) => (
                <>
                  <span class="oui-code__line">
                    <For each={line()} keyed={false}>
                      {(token) => (
                        <span class={`oui-code__tok oui-code__tok--${token().type}`}>
                          {token().text}
                        </span>
                      )}
                    </For>
                  </span>
                  {i < lines().length - 1 ? "\n" : ""}
                </>
              )}
            </For>
          </code>
        </pre>
      </div>
    );
  },
});
