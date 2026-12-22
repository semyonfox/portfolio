FROM ghcr.io/voidzero-dev/vite-plus:1.9.0@sha256:31298f327abbf5956873e1be92ae9f3d94847c1f1c8d9232b5cee713f91fd519 AS build
WORKDIR /app
COPY --chown=vp:vp package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN vp install --frozen-lockfile
COPY --chown=vp:vp . .
ARG PUBLIC_CHAT_API_URL=/api/chat
ENV PUBLIC_CHAT_API_URL=$PUBLIC_CHAT_API_URL
RUN vp run build
# nginx serves these through gzip_static, see nginx.conf
RUN find dist -type f -size +1k \( -name '*.html' -o -name '*.css' -o -name '*.js' \
      -o -name '*.json' -o -name '*.svg' -o -name '*.md' -o -name '*.txt' -o -name '*.xml' \
      -o -name '*.webmanifest' -o -name '*.wasm' -o -name '*.data' \) \
      -exec gzip -9 -k -n {} +

FROM nginx:1.31-alpine@sha256:7fc0fb4af7bf006aeb31aea88069976060f8f0a0a86b667126742cc17f4e31ae
RUN apk add --no-cache wget
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
