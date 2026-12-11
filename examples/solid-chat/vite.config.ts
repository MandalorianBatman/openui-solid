import solid from "@solidjs/vite-plugin";
import { defineConfig, loadEnv } from "vite";
import { chatApi } from "./server/chatApi.ts";

export default defineConfig(({ mode }) => {
  // Expose .env (MINIMAX_API_KEY, ANTHROPIC_API_KEY, OPENUI_MODEL) to the server-side chat handler.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [solid(), chatApi()],
  };
});
