import { defineConfig } from "vitest/config";

// Its own file so a test run does not load vite.config.ts, which starts the chat API plugin.
export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
