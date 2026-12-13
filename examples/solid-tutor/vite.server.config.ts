// Builds server/serve.ts (the public demo's server) into one Node file, dist-server/serve.mjs,
// with its dependencies and the component library's system prompt bundled in.
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [solid({ ssr: true })],
  ssr: { noExternal: true, target: "node" },
  build: {
    ssr: "server/serve.ts",
    outDir: "dist-server",
    target: "node24",
    minify: false,
    rollupOptions: { output: { entryFileNames: "serve.mjs", format: "es" } },
  },
});
