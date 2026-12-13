import solid from "@solidjs/vite-plugin";
import { resolve } from "path";
import { defineConfig } from "vitest/config";

// `vite build` compiles the browser build (dist/index.js); `vite build --ssr` compiles the server
// build (dist/server.js) that the `node`, `worker` and `deno` export conditions point at.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [solid()],
  build: {
    lib: {
      entry: { [isSsrBuild ? "server" : "index"]: resolve(import.meta.dirname, "src/index.ts") },
      formats: ["es"],
    },
    rollupOptions: {
      // Solid, lang-core and openui-solid stay external: one copy of solid-js and lang-core per app (reactivity, brands, registry).
      external: [
        /^solid-js(\/.*)?$/,
        /^@solidjs\//,
        /^@openuidev\/lang-core(\/.*)?$/,
        /^zod(\/.*)?$/,
        /^openui-solid$/,
        /^marked(\/.*)?$/,
        /^dompurify(\/.*)?$/,
        /^lucide(\/.*)?$/,
      ],
      // src ships in the package, so the source maps point at it instead of embedding it.
      output: { sourcemapExcludeSources: true },
    },
    // The server build is written next to the browser build.
    emptyOutDir: !isSsrBuild,
    sourcemap: true,
    // Published unminified, as libraries are: readable stack traces, and app bundlers minify anyway.
    minify: false,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
}));
