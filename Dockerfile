FROM ghcr.io/voidzero-dev/vite-plus:1.11.1@sha256:cea1da65890c421763de4bda5c91ee91ba874c8a31961ca775bf4fae4b3a0199 AS build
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

FROM nginx:1.31-alpine@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8
RUN apk add --no-cache wget
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
