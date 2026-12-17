import solid from "@solidjs/vite-plugin";
import { chatApi } from "solid-chat-example/server";
import { defineConfig, loadEnv } from "vite";
import { tutorMode } from "./server/tutor.ts";

export default defineConfig(({ mode }) => {
  // Expose .env (the model key, OPENUI_TUTOR_REPO, ...) to the server-side chat handler.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [solid(), chatApi(tutorMode())],
    optimizeDeps: {
      // As in the solid-chat example: bundle the dependencies before the first visit, so Vite does
      // not reload the page each time it finds one. The ids reach them through solid-chat-example.
      include: [
        "solid-chat-example > openui-solid > @openuidev/lang-core",
        "solid-chat-example > openui-solid > @openuidev/lang-core/runtime",
        "solid-chat-example > openui-solid-ui > dompurify",
        "solid-chat-example > openui-solid-ui > marked",
        "solid-chat-example > openui-solid-ui > lucide",
        "solid-chat-example > zod/v4",
      ],
    },
  };
});
