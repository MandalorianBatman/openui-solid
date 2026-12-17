// A Live follow-up's bubble shows only the message; the model also gets the form's values, now and
// in the history of every later turn.
import { describe, expect, it } from "vitest";
import { followUp, toMessages } from "../turn";

// What the page passed for the "Build your plan" sample after the Scale plan was picked, read from
// the request the browser sent: the state variables the answer declares, with a `$` prefix.
const formState = { $plan: "scale", $seats: 5 };
const message = "Start a trial of the plan I picked";

describe("followUp", () => {
  it("keeps the form-state JSON out of the shown prompt and sends it to the model", () => {
    const { prompt, content } = followUp(message, formState);

    expect(prompt).toBe(message);
    expect(content).toBe(
      'Start a trial of the plan I picked\n\n[Current UI state: {"$plan":"scale","$seats":5}]',
    );
  });

  it.each([
    ["no form state", undefined],
    ["an empty form state", {}],
  ])("sends the message as it is with %s", (_name, state) => {
    expect(followUp(message, state)).toEqual({ prompt: message, content: message });
  });
});

describe("toMessages", () => {
  it("gives the model each turn's content, not the prompt its bubble shows", () => {
    const first = followUp(message, formState);
    const turns = [
      { prompt: "Plan my week", content: "Plan my week", text: 'root = TextContent("A plan")' },
      { ...first, text: 'root = TextContent("Started")' },
      { prompt: "Thanks", content: "Thanks", text: "" },
    ];

    expect(toMessages(turns)).toEqual([
      { role: "user", content: "Plan my week" },
      { role: "assistant", content: 'root = TextContent("A plan")' },
      { role: "user", content: first.content },
      { role: "assistant", content: 'root = TextContent("Started")' },
      { role: "user", content: "Thanks" },
    ]);
  });
});
