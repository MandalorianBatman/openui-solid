// The tutor edition of the chat page: the same page as examples/solid-chat, with lessons and
// quizzes for samples, its own first screen and its own prompt hint.
import { render } from "@solidjs/web";
import { App, type Edition } from "solid-chat-example";
import { SAMPLES } from "./samples";

const tutor: Edition = {
  samples: SAMPLES,
  welcome: () => (
    <>
      <h1>Learn AI engineering, one interface at a time.</h1>
      <p>
        Every answer is a lesson or a quiz the model writes in OpenUI Lang, drawn live by{" "}
        <code>openui-solid</code>. Lessons are grounded in{" "}
        <a href="https://github.com/MandalorianBatman/austere-axi">austere-axi</a>, a real agent
        tool whose repository the model reads before it answers. Pick a recorded lesson, or switch
        to <strong>Live</strong> and ask about any AI engineering topic.
      </p>
    </>
  ),
  livePlaceholder: (model) => `Ask ${model} to explain or quiz you on an AI engineering topic…`,
};

render(() => <App edition={tutor} />, document.getElementById("root")!);
