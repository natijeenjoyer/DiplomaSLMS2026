#!/usr/bin/env bash
set -euo pipefail

# Creates slms_test database in the running Docker Postgres container
# and applies all migrations. Safe to run multiple times (idempotent).

CONTAINER="${POSTGRES_CONTAINER:-slms_postgres}"
PG_USER="${PG_USER:-slms}"
PG_PASS="${PG_PASS:-slms_dev}"
TEST_DB="slms_test"

echo "▶  Ensuring test database '$TEST_DB' exists..."
docker exec -e PGPASSWORD="$PG_PASS" "$CONTAINER" \
  psql -U "$PG_USER" -d postgres -tc \
  "SELECT 1 FROM pg_database WHERE datname='$TEST_DB'" \
  | grep -q 1 \
  || docker exec -e PGPASSWORD="$PG_PASS" "$CONTAINER" \
       psql -U "$PG_USER" -d postgres -c "CREATE DATABASE $TEST_DB;"

echo "▶  Enabling pgvector extension in '$TEST_DB'..."
docker exec -e PGPASSWORD="$PG_PASS" "$CONTAINER" \
  psql -U "$PG_USER" -d "$TEST_DB" -c "CREATE EXTENSION IF NOT EXISTS vector;"

echo "▶  Running migrations against '$TEST_DB'..."
DATABASE_URL="postgresql://${PG_USER}:${PG_PASS}@localhost:5432/${TEST_DB}" \
  pnpm --filter api exec prisma migrate deploy

echo "✓  Test database ready."
