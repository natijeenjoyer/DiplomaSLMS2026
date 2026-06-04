# syntax=docker/dockerfile:1.6

# ──────────────────────────────────────────────────────────────────────────────
# Stage 1 — builder
# Runs the Vite production build with VITE_API_URL baked into the bundle.
# ──────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

WORKDIR /app

COPY package.json ./
RUN pnpm install

COPY . .

# VITE_API_URL must be a build arg because Vite inlines `import.meta.env.*` at
# build time. If unset, the app falls back to http://localhost:3000 (per
# apps/web/src/lib/api.ts), which is only useful for local dev.
ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}
# WebSocket URL for the chat (defaults to ws://localhost:3000 in source).
ARG VITE_WS_URL
ENV VITE_WS_URL=${VITE_WS_URL}

RUN pnpm build


# ──────────────────────────────────────────────────────────────────────────────
# Stage 2 — runtime
# Static-server image: nginx:alpine + the built dist/. nginx.conf.template is
# rendered at container start so $PORT (and an optional /api proxy) can be set
# at deploy time without rebuilding.
# ──────────────────────────────────────────────────────────────────────────────
FROM nginx:alpine AS runtime

# envsubst lives in gettext on Alpine.
RUN apk add --no-cache gettext

# Static bundle.
COPY --from=builder /app/dist /usr/share/nginx/html

# Template + entrypoint that renders it.
COPY nginx.conf.template /etc/nginx/templates/nginx.conf.template
COPY docker-entrypoint.sh /docker-entrypoint.d/40-render-conf.sh

# Normalize line endings (defensive against CRLF on Windows clones) and mark
# executable. nginx:alpine's own entrypoint runs every *.sh in
# /docker-entrypoint.d/ in lexical order before launching nginx, so our 40-*
# script renders the config from the template just before nginx starts.
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-render-conf.sh \
 && chmod +x /docker-entrypoint.d/40-render-conf.sh

# Strip the default config so only our templated one survives.
RUN rm -f /etc/nginx/conf.d/default.conf

EXPOSE 8080
