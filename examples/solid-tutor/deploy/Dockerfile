# The public demo: the built page and the bundled server (pnpm build && pnpm build:server in
# examples/solid-tutor).
# No install step: dist-server/serve.mjs already contains its dependencies.
FROM node:24-alpine
WORKDIR /app
COPY dist ./dist
COPY dist-server ./dist-server
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/healthz || exit 1
CMD ["node", "dist-server/serve.mjs"]
