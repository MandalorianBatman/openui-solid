// An <Answer> with a placeholder over it until the first component is on screen.
import { isElementNode, type ParseResult } from "openui-solid";
import { createSignal, omit, Show, type ComponentProps } from "solid-js";
import { Answer } from "./Answer";

const hasChildElement = (value: unknown): boolean =>
  Array.isArray(value) ? value.some(hasChildElement) : isElementNode(value);

/** True once something is on screen: the root has a child, or nothing is still missing. */
const isDrawn = (result: ParseResult | null) =>
  !!result?.root &&
  (result.meta.unresolved.length === 0 || Object.values(result.root.props).some(hasChildElement));

/** `status`: progress before the first words (from the server, e.g. "Reading docs/intro.md"). */
export function AnswerWithPlaceholder(
  props: Omit<ComponentProps<typeof Answer>, "onParseResult"> & { status: string | null },
) {
  // `root = Stack([...])` can arrive well before its children; fill the gap with a placeholder.
  const [drawn, setDrawn] = createSignal(false);
  const placeholder = () => props.streaming && !drawn();
  const answerProps = omit(props, "status");

  return (
    <div class={["answer__ui", { "answer__ui--pending": placeholder() }]}>
      <Answer
        {...answerProps}
        onParseResult={(result) => setDrawn((done) => done || isDrawn(result))}
      />
      <Show when={placeholder()}>
        <div class="placeholder" role="status">
          <div class="placeholder__label">
            <span class="thinking" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {props.text
              ? "Composing the interface…"
              : (props.status ?? "Waiting for the first words…")}
          </div>
          <div class="placeholder__bar" aria-hidden="true" />
          <div class="placeholder__bar placeholder__bar--short" aria-hidden="true" />
        </div>
      </Show>
    </div>
  );
}
