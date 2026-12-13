import solid from "@solidjs/vite-plugin";
import { chatApi } from "solid-chat-example/server";
import { defineConfig, loadEnv } from "vite";
import { tutorMode } from "./server/tutor.ts";

export default defineConfig(({ mode }) => {
  // Expose .env (the model key, OPENUI_TUTOR_REPO, ...) to the server-side chat handler.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [solid(), chatApi(tutorMode())],
  };
});
