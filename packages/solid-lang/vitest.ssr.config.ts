import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

// The server-render tests, in their own run: with a node environment the Solid plugin compiles
// for the server, so they cannot share a run with the jsdom tests (like angular-lang's).
export default defineConfig({
  plugins: [solid()],
  test: {
    environment: "node",
    include: ["src/**/ssr.test.{ts,tsx}"],
  },
});
