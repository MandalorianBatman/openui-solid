// One question and its answer: the user's bubble, the rendered UI, the source panel and notes.
import type { ActionEvent, OpenUIError } from "openui-solid";
import { createSignal, Show } from "solid-js";
import { AnswerWithPlaceholder } from "./AnswerWithPlaceholder";
import { libraries } from "./libraries";
import { SourcePanel } from "./SourcePanel";
import type { Turn } from "./turn";

export function ChatTurn(props: {
  turn: Turn;
  showSource: boolean;
  onAction: (event: ActionEvent) => void;
}) {
  // What Renderer's onError last reported. A stopped answer is incomplete on purpose: no issues.
  const [issues, setIssues] = createSignal(0);
  const onError = (errors: OpenUIError[]) =>
    setIssues(props.turn.streaming || props.turn.stoppedAt !== null ? 0 : errors.length);
  // A failed answer with no text has no source worth showing.
  const hasSource = () => props.showSource && (!props.turn.error || props.turn.text !== "");
  // Query(...) tools only run once the answer is complete.
  const waitingForData = () => props.turn.streaming && /\bQuery\(/.test(props.turn.text);

  return (
    <article class="turn">
      <div class="bubble">{props.turn.prompt}</div>
      <Show when={props.turn.error}>
        {(message) => (
          <div class="error" role="alert">
            {message()}
          </div>
        )}
      </Show>
      <div class={["answer", { "answer--with-source": hasSource() }]}>
        <AnswerWithPlaceholder
          text={props.turn.text}
          streaming={props.turn.streaming}
          status={props.turn.status}
          library={libraries[props.turn.library]}
          onAction={props.onAction}
          onError={onError}
        />
        <Show when={hasSource()}>
          <SourcePanel turn={props.turn} issues={issues()} />
        </Show>
      </div>
      <Show when={waitingForData()}>
        <p class="note">Data loads when the answer completes.</p>
      </Show>
      <Show when={props.turn.stoppedAt !== null}>
        <p class="note">Stopped at {props.turn.stoppedAt} characters: this answer is incomplete.</p>
      </Show>
    </article>
  );
}
