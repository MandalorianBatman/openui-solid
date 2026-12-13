import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openuiChatLibrary, openuiChatPromptOptions } from "../../index.js";

describe("openuiChatLibrary prompt", () => {
  it("writes exactly the system prompt of OpenUI's React chat library", () => {
    // Generated with @openuidev/react-ui 0.20.3: openuiChatLibrary.prompt(openuiChatPromptOptions).
    const official = fs.readFileSync(
      path.join(__dirname, "fixtures/react-ui-0.20.3.chat-prompt.txt"),
      "utf8",
    );
    expect(openuiChatLibrary.prompt(openuiChatPromptOptions)).toBe(official);
  });
});
