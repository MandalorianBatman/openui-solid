// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { createSignal, onSettled } from "solid-js";
import { CodeBlockSchema } from "./schema";

export { CodeBlockSchema } from "./schema";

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

    return (
      <div class="oui-code-block">
        <div class="oui-code-block__header">
          <span class="oui-code-block__language">{p.props.language}</span>
          <button type="button" class="oui-code-block__copy" onClick={copy}>
            {copied() ? "Copied" : "Copy"}
          </button>
        </div>
        <pre class="oui-code-block__pre" tabindex="0">
          <code class={`language-${p.props.language ?? ""}`}>{p.props.codeString}</code>
        </pre>
      </div>
    );
  },
});
