# Contributing

Thank you for your interest in contributing to openui-solid. Contributions are easiest to review when they are focused and come with an issue that explains the change.

## Development Setup

This is a pnpm workspace. Packages live in `packages/`, and the demo app in `examples/`. It needs Node 22.12+ and pnpm.

Install dependencies:

```sh
pnpm install
```

Run commands for a specific package with `pnpm --filter`:

```sh
pnpm --filter openui-solid test
pnpm --filter openui-solid-ui lint:check
pnpm --filter openui-solid-ui build
```

Run the demo app with `pnpm dev`, then open http://localhost:5173. Replay mode needs no API key.

## Before Opening a Pull Request

Before opening a pull request, please make sure that:

- The change is focused and avoids unrelated refactors.
- Tests are added or updated when behavior changes.
- The prompt fixture test stays green: `openuiLibrary.prompt(openuiPromptOptions)` must match the `@openuidev/react-ui` prompt byte for byte.
- `pnpm run ci` passes (lint, format check, tests and type-check in every package).
- Documentation or examples are updated when public behavior changes.
- Any skipped checks are explained in the pull request description.

## Bug Reports

Use GitHub Issues to report bugs. Please include:

- A clear description of the issue.
- Steps to reproduce the problem.
- Expected behavior.
- Actual behavior.
- Relevant package, component, or API.
- Environment details, including package versions when possible.
