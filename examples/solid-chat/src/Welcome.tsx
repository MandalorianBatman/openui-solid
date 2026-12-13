// The first screen: the edition's introduction, then its sample prompts.
import type { JSX } from "@solidjs/web";
import { SampleList } from "./SampleList";
import type { Sample } from "./samples";

export function Welcome(props: {
  samples: Sample[];
  onPick: (sample: Sample) => void;
  children: JSX.Element;
}) {
  return (
    <section class="welcome">
      {props.children}
      <SampleList samples={props.samples} onPick={props.onPick} />
    </section>
  );
}
