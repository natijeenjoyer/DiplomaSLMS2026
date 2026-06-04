#!/bin/sh
set -e

# Apply any pending Prisma migrations before booting the app. `migrate deploy`
# is the production-safe variant: applies pending migrations, never generates
# new ones, never resets the DB. Call the binary directly to avoid pulling
# pnpm/corepack into the runtime container.
echo "[entrypoint] running prisma migrate deploy..."
./node_modules/.bin/prisma migrate deploy

echo "[entrypoint] starting Nest application..."
exec node dist/src/main.js
