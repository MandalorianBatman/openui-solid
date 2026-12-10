import solid from "@solidjs/vite-plugin";
import { defineConfig, loadEnv } from "vite";
import { chatApi } from "./server/chatApi.ts";

export default defineConfig(({ mode }) => {
  // Make .env (ANTHROPIC_API_KEY, OPENUI_MODEL) visible to the server-side chat handler.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [solid(), chatApi()],
  };
});
