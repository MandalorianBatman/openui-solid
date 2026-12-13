// The first screen: what this is, and the sample prompts.
import { SampleList } from "./SampleList";
import type { Sample } from "./samples";

export function Welcome(props: { onPick: (sample: Sample) => void }) {
  return (
    <section class="welcome">
      <h1>Answers that are interfaces.</h1>
      <p>
        The model writes OpenUI Lang; <code>openui-solid</code> draws it as native Solid components
        while it streams. <strong>Replay</strong> plays recorded answers and needs no API key: pick
        a prompt. Switch to <strong>Live</strong> (with a key in <code>.env</code>) to ask anything.
      </p>
      <SampleList onPick={props.onPick} />
    </section>
  );
}
