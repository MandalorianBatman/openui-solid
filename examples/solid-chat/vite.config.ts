import solid from "@solidjs/vite-plugin";
import { defineConfig, loadEnv } from "vite";
import { chatApi } from "./server/chatApi.ts";

export default defineConfig(({ mode }) => {
  // Expose .env (MINIMAX_API_KEY, ANTHROPIC_API_KEY, OPENUI_MODEL) to the server-side chat handler.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [solid(), chatApi()],
    optimizeDeps: {
      // Vite bundles a dependency when the first page imports it, and reloads that page each time
      // it finds new ones. Naming them here bundles them all before the first visit. The nested
      // ids reach packages that only a workspace package depends on.
      include: [
        "openui-solid > @openuidev/lang-core",
        "openui-solid > @openuidev/lang-core/runtime",
        "openui-solid-ui > dompurify",
        "openui-solid-ui > marked",
        "openui-solid-ui > lucide",
        "zod/v4",
      ],
    },
  };
});
