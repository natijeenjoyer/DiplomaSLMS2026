# Smart Library Management System (SLMS)

A trilingual (Kazakh, Russian, English) web-based library management platform for universities with an AI-powered assistant.

## Prerequisites

- [Node.js 20 LTS](https://nodejs.org/) (use `.nvmrc`: `nvm use`)
- [pnpm 9.15+](https://pnpm.io/) (`npm install -g pnpm@9.15.0`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

## Quick Start

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start infrastructure (Postgres + Redis)

```bash
docker compose up -d
```

Postgres is available at `localhost:5432`, Redis at `localhost:6379`.

### 3. Configure environment

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Edit `apps/api/.env` and set real secrets for `JWT_SECRET` and `JWT_REFRESH_SECRET`.

### 4. Run both apps in development

```bash
pnpm dev
```

- API: http://localhost:3000
- Web: http://localhost:5173

## Useful Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start all apps in watch mode |
| `pnpm build` | Production build for all apps |
| `pnpm lint` | Lint all workspaces |
| `pnpm type-check` | Type-check all workspaces |
| `docker compose up -d` | Start Postgres and Redis |
| `docker compose down` | Stop infrastructure |
| `docker compose down -v` | Stop and remove volumes |

## Workspace Structure

```
apps/api    — NestJS backend (port 3000)
apps/web    — React + Vite frontend (port 5173)
packages/   — Shared ESLint config and tsconfig bases
docs/       — Policy documents (used by AI RAG pipeline)
```

## Environment Variables

See `apps/api/.env.example` and `apps/web/.env.example` for all required variables. Never commit `.env` files.

## Development email

The API ships with a development-only `EmailService` (`apps/api/src/email/email.service.ts`) that does **not** send real email. Instead, every outbound message is printed to the API server log as a clearly delimited block — copy-paste the value out of the terminal to continue the flow.

For the forgot-password flow, submit your email at `/forgot-password`, then look in the terminal running `pnpm dev` (or `pnpm --filter api dev`) for a block of the form:

```
==== PASSWORD RESET LINK ====
to:   user@example.com
link: http://localhost:5173/reset-password?token=…
=============================
```

Open the `link` in the browser to complete the reset. Reservation-ready notices and loan reminders use the same pattern (`==== RESERVATION READY ====`, `==== LOAN REMINDER (…) ====`). A real transport (Resend / SMTP / etc.) will be wired into `EmailService` before the June defense; the method signatures are the contract and will not change.
