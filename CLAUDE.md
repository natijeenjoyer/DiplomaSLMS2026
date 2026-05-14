# CLAUDE.md — Smart Library Management System (SLMS)

## Project Overview

SLMS is a trilingual (Kazakh, Russian, English) web-based library management platform for universities. It supports three roles — Student/Reader, Librarian, and Administrator — and covers book cataloging, borrowing, reservations, fine calculation, and analytics. The system includes an AI-powered chat assistant (Claude API + RAG over pgvector) that helps users search the catalog, get recommendations, and resolve library queries in natural language, with streaming responses via Socket.IO.

---

## Tech Stack

**Frontend**
- React 18 + TypeScript
- Vite (build tool)
- React Router v6
- Zustand (global state) + TanStack Query (server cache)
- shadcn/ui + Tailwind CSS
- lucide-react (icons)
- i18next + react-i18next (KZ / RU / EN)
- React Hook Form + Zod (forms & validation)
- Axios (HTTP, with JWT refresh interceptor)

**Backend**
- Node.js 20 + NestJS (TypeScript)
- Prisma ORM
- PostgreSQL 16 (ACID, full-text search via tsvector, pgvector for embeddings)
- Redis (session blacklist, rate limiting, BullMQ job queue)
- JWT access token (15 min) + refresh token (7 days, httpOnly cookie)
- bcrypt cost 12
- MinIO / local FS (book covers, PDF e-resources)
- Socket.IO (real-time chat streaming)

**AI Assistant**
- Anthropic Claude API — Sonnet model
- RAG pattern (pgvector similarity search over catalog + policy docs)
- Multilingual embeddings: OpenAI text-embedding-3-small or Cohere multilingual
- Streaming via Socket.IO (token-by-token)

**DevOps & Tooling**
- Docker + docker-compose (postgres, redis, api, web)
- GitHub Actions CI (lint, type-check, build)
- ESLint + Prettier + Husky pre-commit hooks
- Vitest (frontend unit tests), Jest (backend unit tests)
- Playwright (E2E tests)
- Swagger / OpenAPI (auto-generated from NestJS decorators)

---

## Folder Structure

```
diplomaProjectLibraryManagementSystem/
├── apps/
│   ├── api/                  # NestJS + TypeScript backend
│   │   ├── src/
│   │   │   └── modules/      # One module per domain
│   │   └── prisma/           # schema.prisma + migrations + seed
│   └── web/                  # React + Vite + TypeScript frontend
│       ├── src/
│       │   ├── pages/
│       │   ├── components/
│       │   └── ...
│       └── public/
│           └── locales/      # kk.json, ru.json, en.json
├── packages/
│   ├── eslint-config/        # Shared ESLint rules
│   └── tsconfig/             # Shared tsconfig bases
├── docs/
│   └── policies/             # Markdown policy docs (RAG source)
├── .github/
│   └── workflows/
│       └── ci.yml
├── .husky/
├── docker-compose.yml
├── .eslintrc.js
├── .prettierrc
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

---

## Coding Conventions

- **TypeScript strict mode** enabled in all tsconfig files; no `any` without an explicit justification comment.
- **ESLint + Prettier** enforced via Husky pre-commit hook; CI fails on lint errors.
- **Named exports** preferred over default exports throughout the codebase.
- **Zod** is the single source of truth for runtime validation (API DTOs on the backend, form schemas on the frontend).
- **No raw strings in UI** — all user-facing text must go through `i18next` (`t('key')`).
- **No secrets in source** — `.env` files are gitignored from day one; use `.env.example` for documentation.

---

## Workflow Rules

a. **Plan before code** — Always propose a plan (files to create/modify, key decisions) and wait for approval before writing or modifying any files.
b. **Stop after each task** — After completing a task, stop and wait for review before moving to the next one.
c. **Never commit secrets** — `.env` files are gitignored from day one; only `.env.example` is committed.
d. **Lint & type-check before done** — Run `pnpm lint` and `pnpm type-check` (or equivalent) before declaring any task complete.

---

## Implementation Tasks

1. Repository scaffold & tooling
2. Database schema & migrations
3. Authentication module
4. Catalog API
5. Loans, Reservations, Fines
6. Admin module & audit log
7. Frontend shell, routing, theming
8. Internationalization (KZ / RU / EN)
9. Auth pages & protected routes
10. Catalog UI
11. Reader, Librarian, and Admin dashboards
12. AI assistant: backend gateway + RAG
13. AI assistant: chat widget UI
14. Testing, polish, deployment

---

## API Conventions

### Paginated list response shape

Every endpoint that returns a list **must** use this exact envelope — no drift across tasks:

```jsonc
{
  "data": [ /* array of resource objects */ ],
  "meta": {
    "total":      42,   // number — total matching records (before pagination)
    "page":        1,   // number — current page, 1-based
    "pageSize":   20,   // number — items per page (matches the ?pageSize query param)
    "totalPages":  3    // number — Math.ceil(total / pageSize)
  }
}
```

**Rules:**
- Top-level keys are always `data` and `meta` — never flatten `meta` to the root.
- `meta.pageSize` mirrors the `?pageSize` query param (default 20, max 100).
- `meta.page` mirrors the `?page` query param (default 1, min 1).
- All four `meta` fields are always present, even when `total` is 0.
- This shape applies to: books, loans, reservations, fines, admin user lists, audit logs — every paginated resource in Tasks 4–14.

---

## Known Schema Drift

**`reservations_user_book_pending_uidx`** — partial unique index on `reservations ("userId", "bookId") WHERE status = 'PENDING'`. Prevents a user from holding more than one active reservation per book. Added manually to `prisma/migrations/20260512071641_init/migration.sql` because Prisma's schema DSL cannot express `WHERE` clauses on indexes. `prisma migrate dev` will warn about drift on future schema changes; this is expected and safe to ignore. `prisma migrate deploy` (used in CI/production) is unaffected.

**`books.search_vector` + `books_search_vector_trigger`** — tsvector column and BEFORE INSERT/UPDATE trigger on `books`, added in `prisma/migrations/20260512080000_add_books_fts/migration.sql`. `array_to_string` is `STABLE` (not `IMMUTABLE`) in PostgreSQL so a `GENERATED ALWAYS AS STORED` column is not possible; a trigger is the standard workaround. Prisma is unaware of this column — do not add it to `schema.prisma`. The trigger updates `search_vector` automatically on every write; the seeded rows are backfilled by the migration. `prisma migrate dev` will warn about drift; safe to ignore.

---

## Current Status

**Task 1 — ✅ complete**
**Task 2 — ✅ complete**
**Task 3 — ✅ complete**
**Task 4 — ✅ complete** (Catalog API)
**Task 5 — ✅ complete** (Loans, Reservations, Fines)
**Task 6 — ✅ complete** (Admin module & audit log)
**Task 7 — ✅ complete** (Frontend shell, routing, theming)
**Task 8 — ✅ complete** (Internationalization KZ / RU / EN)
**Task 9 — ✅ complete** (Auth pages & protected routes)
**Task 10 — ✅ complete** (Catalog UI)
**Task 11 — ✅ complete** (Reader/Admin/Librarian dashboards)
**Task 12 — intentionally deferred** (Real RAG backend — post-predefense; clean swap point isolated in src/lib/assistant.ts → getResponse())
**Task 13 — ✅ complete** (Rule-based AI assistant widget — intent detection over live catalog + loans/fines; upgrade path: swap getResponse() only)
