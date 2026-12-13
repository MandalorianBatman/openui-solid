Prompt fixtures: the system prompts written by the official `@openuidev/react-ui@0.20.3` (React), no trailing newline.

- `react-ui-0.20.3.prompt.txt`: `openuiLibrary.prompt(openuiPromptOptions)`.
- `react-ui-0.20.3.chat-prompt.txt`: `openuiChatLibrary.prompt(openuiChatPromptOptions)`.
  Regenerate in an empty folder: `npm i @openuidev/react-ui@0.20.3`, then require `openuiLibrary`/`openuiChatLibrary` from `@openuidev/react-ui/genui-lib` and the options from `@openuidev/react-ui/genui-lib/prompt-options` and `fs.writeFileSync` each prompt.
