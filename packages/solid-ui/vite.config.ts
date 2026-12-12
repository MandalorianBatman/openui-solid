import solid from "@solidjs/vite-plugin";
import { resolve } from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid()],
  build: {
    lib: {
      entry: resolve(import.meta.dirname, "src/index.ts"),
      formats: ["es"],
      fileName: "index",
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
    },
    sourcemap: true,
    // Published unminified, as libraries are: readable stack traces, and app bundlers minify anyway.
    minify: false,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
