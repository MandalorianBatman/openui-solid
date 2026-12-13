// This demo's edition: the renderer showcase, replaying OpenUI's own example prompts.
import type { Edition } from "./edition";
import { SAMPLES } from "./samples";

export const showcase: Edition = {
  samples: SAMPLES,
  welcome: () => (
    <>
      <h1>Answers that are interfaces.</h1>
      <p>
        The model writes OpenUI Lang; <code>openui-solid</code> draws it as native Solid components
        while it streams. <strong>Replay</strong> plays recorded answers and needs no API key: pick
        a prompt. Switch to <strong>Live</strong> (with a key in <code>.env</code>) to ask anything.
      </p>
    </>
  ),
  livePlaceholder: (model) => `Ask ${model} for anything: a dashboard, a form, a comparison…`,
};
