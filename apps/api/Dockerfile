# syntax=docker/dockerfile:1.6

# ──────────────────────────────────────────────────────────────────────────────
# Stage 1 — builder
# Installs all deps, generates the Prisma client, compiles the Nest app.
# ──────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

# pnpm version pinned to match the repo's `packageManager` field.
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

WORKDIR /app

# Manifests first so the install layer can be cached across source changes.
COPY package.json ./
# pnpm-lock.yaml is workspace-rooted, not present in the per-app context — this
# build runs a non-frozen install on purpose (per Phase 1 plan).

RUN pnpm install

# Source. The .dockerignore strips node_modules, dist, .env, etc.
COPY . .

# Generate Prisma client + build the Nest app. Output lands at dist/src/main.js
# (nest-cli.json uses sourceRoot: "src", which nests the build under dist/src).
RUN pnpm exec prisma generate
RUN pnpm build

# Note: not pruning devDependencies — the prisma CLI (devDep) is needed at
# runtime by the entrypoint to run `prisma migrate deploy`. Image size is not
# a constraint for this project (per Phase 1 plan).


# ──────────────────────────────────────────────────────────────────────────────
# Stage 2 — runtime
# Minimal image: just Node + the compiled app, prod deps, prisma schema, and
# an entrypoint that runs migrations before starting the server. Runs as the
# unprivileged `node` user that ships with node:20-alpine.
# ──────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS runtime

# tini   — small init that forwards signals so SIGTERM from Railway (or
#          `docker stop`) reaches the Node process for a clean shutdown.
# openssl — Prisma's query engine links against libssl at runtime on Alpine;
#          without it Prisma logs the "failed to detect libssl/openssl version"
#          warning and may hang or fail to connect.
# pnpm intentionally NOT installed here — the entrypoint calls the prisma
# binary directly from node_modules/.bin to avoid corepack's cache living
# outside the unprivileged user's home.
RUN apk add --no-cache tini openssl

WORKDIR /app

ENV NODE_ENV=production

# Copy build artifacts and runtime files from the builder.
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY entrypoint.sh ./entrypoint.sh

# Normalize line endings (defensive against CRLF on Windows clones) and mark
# executable. Then hand ownership of the app tree to the unprivileged user.
RUN sed -i 's/\r$//' ./entrypoint.sh \
 && chmod +x ./entrypoint.sh \
 && chown -R node:node /app

USER node

# Railway sets $PORT; the app reads it via process.env.PORT (default 3000).
EXPOSE 3000

ENTRYPOINT ["/sbin/tini", "--", "./entrypoint.sh"]
