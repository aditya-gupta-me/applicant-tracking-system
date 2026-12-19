# Contributing to Applicant Tracking System

> **Documentation:** [README.md](README.md) · [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) · **CONTRIBUTION.md**

Thank you for contributing! This guide covers how the monorepo is organized, how to run and verify changes locally, the conventions we follow, and how to submit clean pull requests.

---

## Table of Contents

- [Prerequisites & Local Environment Setup](#prerequisites--local-environment-setup)
- [Monorepo Overview & Where Code Lives](#monorepo-overview--where-code-lives)
- [Development Scripts Reference](#development-scripts-reference)
- [Coding Conventions](#coding-conventions)
- [Database Migration Workflow](#database-migration-workflow)
- [Adding a New Feature Across the Monorepo](#adding-a-new-feature-across-the-monorepo)
- [Quality Checks & CI](#quality-checks--ci)
- [Submitting Pull Requests & Reporting Issues](#submitting-pull-requests--reporting-issues)

---

## Prerequisites & Local Environment Setup

Follow the **Quick Start** section in [README.md](README.md#quick-start) to install dependencies, configure environment variables, start Docker Compose services, and launch each app.

### Required Tooling

- **Bun `1.4.0`** (monorepo package manager and runtime for `apps/api` and `apps/worker`)
- **Node.js `>=24`**
- **Docker & Docker Compose** (two PostgreSQL 17 instances + RabbitMQ 4)
- **OpenAI-compatible LLM server** (such as LM Studio) for running `apps/worker` resume extraction
- **Resend API key** (`RESEND_EMAIL_API`) when exercising team invitation emails in `apps/api`

### Key Setup Notes for Contributors

- **Run `apps/web-careers` on port `3001`:** `next dev` defaults to port `3000`, which conflicts with `apps/api` (`:3000`). Both `apps/api` CORS rules and Better Auth `trustedOrigins` in `apps/web-careers` expect `http://localhost:3001`. Start it explicitly with:
  ```sh
  PORT=3001 bun --filter web-careers dev
  # or: cd apps/web-careers && bunx next dev -p 3001
  ```
- **Always pass `--config prisma7.config.ts` to Prisma CLI commands:** Both [`apps/api`](apps/api/prisma7.config.ts) and [`apps/web-careers`](apps/web-careers/prisma7.config.ts) use Prisma 7 configuration files named `prisma7.config.ts`. Commands such as `prisma migrate dev`, `prisma migrate deploy`, and `prisma generate` require `--config prisma7.config.ts`.
- **Two isolated PostgreSQL databases:** `apps/api` (and `apps/worker`) share the primary ATS database on port `5432` (`apps/api/docker-compose.yml`), while `apps/web-careers` uses a separate Better Auth database on port `5433` (`apps/web-careers/docker-compose.yml`).
- **Keep `.env` files local:** Never commit `.env` or `.env.*.local` files.

---

## Monorepo Overview & Where Code Lives

This repository is a Turborepo workspace configured in [`package.json`](package.json) with `workspaces: ["apps/*", "packages/*"]`. Use this map to decide where a change belongs:

| Path | Workspace Name | Put Changes Here When... |
| --- | --- | --- |
| [`packages/schema`](packages/schema/src/index.ts) | `@repo/schema` | Adding or updating shared Zod v4 validation schemas, inferred TypeScript types, message event contracts, or normalization helpers (`normalizeSkillName` and `normalizeJobTitle` in [`normalizeName.ts`](packages/schema/src/normalizeName.ts)). |
| [`packages/ui`](packages/ui/src/components) | `@repo/ui` | Building reusable UI primitives, layout pieces, or shared feature cards (such as `JobPostingCard`) consumed by both `web-hiring` and `web-careers`. |
| [`packages/auth`](packages/auth/src/index.ts) | `@repo/auth` | Updating the shared Better Auth client factory (`createAppAuthClient`). |
| [`packages/eslint-config`](packages/eslint-config/package.json) | `@repo/eslint-config` | Changing shared ESLint presets (`base`, `api`, `react-internal`, `next-js`). |
| [`packages/typescript-config`](packages/typescript-config/base.json) | `@repo/typescript-config` | Updating shared `tsconfig` base presets (`base`, `nextjs`, `react-library`). |
| [`apps/api`](apps/api/package.json) | `api` | Adding REST routes, Express middleware, Better Auth hooks, email helpers, Prisma schema/migrations for the primary ATS DB, or transactional `OutboxEvent` writes. |
| [`apps/worker`](apps/worker/package.json) | `worker` | Updating the outbox poller/dispatcher, RabbitMQ topology/retry handling, PDF parsing, LLM extraction, tool calling, or async event consumers. |
| [`apps/web-hiring`](apps/web-hiring/package.json) | `web-hiring` | Working on the employer & hiring-team Vite + React 19 SPA (`:5173`), Zustand stores, routing, and hiring workflows. |
| [`apps/web-careers`](apps/web-careers/package.json) | `web-careers` | Working on the candidate-facing Next.js 16 App Router portal (`:3001`), candidate auth (`prisma/schema.prisma`, `proxy.ts`), job discovery, and application forms. |

---

## Development Scripts Reference

### Root Scripts ([`package.json`](package.json))

Run these from the repository root:

| Command | Action |
| --- | --- |
| `bun run dev` | Runs `turbo run dev` across workspaces (use `PORT=3001` for `web-careers` - see setup notes above). |
| `bun run build` | Runs `turbo run build` (`dependsOn: ["^build"]`). |
| `bun run lint` | Runs `turbo run lint` (`dependsOn: ["^lint"]`). |
| `bun run check-types` | Runs `turbo run check-types` (`dependsOn: ["^check-types"]`). |
| `bun run format` | Formats matching files with `prettier --write "**/*.{ts,tsx,md}"`. |

### Per-App & Per-Package Scripts

| Workspace | Filter Name | Available Scripts | Notes |
| --- | --- | --- | --- |
| [`apps/api`](apps/api/package.json) | `api` | `start`, `build`, `dev`, `lint`, `contract:emit` | `contract:emit` runs `prisma contract emit`. `build` bundles `./src/index.ts` to `./dist` via `bun build`. |
| [`apps/worker`](apps/worker/package.json) | `worker` | `dev` | Runs `bun --watch run index.ts`. |
| [`apps/web-hiring`](apps/web-hiring/package.json) | `web-hiring` | `dev`, `build`, `lint`, `preview` | `build` runs `tsc -b && vite build`. |
| [`apps/web-careers`](apps/web-careers/package.json) | `web-careers` | `dev`, `build`, `start`, `lint` | Pass `PORT=3001` (or `bunx next dev -p 3001`) for `dev` to avoid colliding with `apps/api`. |
| [`packages/schema`](packages/schema/package.json) | `@repo/schema` | `lint`, `typecheck` | Runs `tsc --noEmit`. Run via `bun --filter @repo/schema typecheck` (the script is named `typecheck`, not `check-types`). |
| [`packages/ui`](packages/ui/package.json) | `@repo/ui` | `lint`, `generate:component`, `check-types` | `lint` enforces `--max-warnings 0`; `generate:component` runs `turbo gen react-component`; `check-types` runs `tsc --noEmit`. |
| [`packages/auth`](packages/auth/package.json), [`packages/eslint-config`](packages/eslint-config/package.json), [`packages/typescript-config`](packages/typescript-config/package.json) | `@repo/*` | *(none)* | Consumed directly from source/preset exports. |

---

## Coding Conventions

### Shared Zod Contracts (`@repo/schema`)

- Define request/response payloads, enums, form validation schemas, and async message contracts in [`packages/schema/src/index.ts`](packages/schema/src/index.ts) using Zod v4.
- Import shared types and helpers via the workspace package name (`@repo/schema`) instead of relative paths into `packages/schema/src/`.
- Reuse [`normalizeSkillName`](packages/schema/src/normalizeName.ts) whenever storing, comparing, or normalizing skill names across `apps/api` and `apps/worker`.

### ESLint Presets

- **`@repo/eslint-config/base`** ([`base.js`](packages/eslint-config/base.js)): Used by `@repo/schema` (and extended by `@repo/eslint-config/react-internal` for `@repo/ui`). Includes `eslint-plugin-only-warn` (which downgrades errors to warnings) and `turbo/no-undeclared-env-vars` (`"warn"`). Note that `@repo/ui` runs `eslint . --max-warnings 0`, so warnings fail lint there.
- **`@repo/eslint-config/api`** ([`api.js`](packages/eslint-config/api.js)): Used by `apps/api`. Does **not** include `eslint-plugin-only-warn`, so rule violations fail lint as hard errors:
  - `@typescript-eslint/no-unused-vars`: `"error"` (prefix intentionally unused arguments with `_`)
  - `no-undef`: `"error"`
  - `eqeqeq`: `["error", "always"]`
  - `curly`: `["error", "all"]`
  - `turbo/no-undeclared-env-vars`: `"warn"` (keep `build.env` in [`turbo.json`](turbo.json) up to date when adding build-time env vars)
  - `no-console`: `"off"`
- **`apps/web-hiring`** and **`apps/web-careers`** use their own ESLint configurations (`eslint-plugin-react-hooks` / `eslint-plugin-react-refresh` and `eslint-config-next`, respectively).

### Formatting

- Run `bun run format` from the root to format `**/*.{ts,tsx,md}` with Prettier (`3.9.6`) before opening a PR.

### Frontend Styling & Compilation

- **Tailwind CSS v4 (`@source`):** Both [`apps/web-hiring/src/App.css`](apps/web-hiring/src/App.css) and [`apps/web-careers/app/globals.css`](apps/web-careers/app/globals.css) include:
  ```css
  @source "../../../packages/ui/src";
  ```
  Keep this directive intact so Tailwind scans utility classes used inside `@repo/ui`.
- **Shared UI compatibility:** Components in `packages/ui/src/components/` are consumed by both a Vite SPA (`web-hiring`) and Next.js App Router with React Server Components (`web-careers`). Add `"use client"` where browser APIs, hooks, or event handlers are required.
- **React Compiler (`apps/web-hiring`):** [`apps/web-hiring/vite.config.ts`](apps/web-hiring/vite.config.ts) enables React Compiler via `babel-plugin-react-compiler` (`reactCompilerPreset()`). Follow the Rules of React (keep components and hooks pure, avoid mutating props/state directly). [`apps/web-hiring/tsconfig.app.json`](apps/web-hiring/tsconfig.app.json) also enables `erasableSyntaxOnly: true` and `verbatimModuleSyntax: true`, so prefer `import type` for type-only imports and avoid non-erasable TypeScript syntax (such as runtime `enum` declarations or parameter properties).

### TypeScript Configuration & `.ts` Extensions

- [`packages/typescript-config/base.json`](packages/typescript-config/base.json) sets `"allowImportingTsExtensions": true` alongside `"declaration": true`.
- Shared packages ([`packages/schema`](packages/schema/package.json), [`packages/ui`](packages/ui/package.json)) pass `--noEmit` on the CLI (`tsc --noEmit`).
- All four apps ([`apps/api/tsconfig.json`](apps/api/tsconfig.json), [`apps/worker/tsconfig.json`](apps/worker/tsconfig.json), [`apps/web-hiring/tsconfig.app.json`](apps/web-hiring/tsconfig.app.json), and [`apps/web-careers/tsconfig.json`](apps/web-careers/tsconfig.json)) set both `"allowImportingTsExtensions": true` and `"noEmit": true` explicitly, allowing direct `.ts`/`.tsx` imports under Bun/bundler resolution.

---

## Database Migration Workflow

Always pass `--config prisma7.config.ts` when running Prisma 7 commands.

### Primary ATS Database (`apps/api` - shared by `apps/worker`)

The primary schema lives at [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma), and its generated client (`apps/api/src/generated/prisma`) is used by both `apps/api` and `apps/worker`.

```sh
cd apps/api

# Create and apply a new migration during development
bunx prisma migrate dev --config prisma7.config.ts --name <descriptive_name>

# Regenerate the Prisma client (required so apps/api and apps/worker see schema changes)
bunx prisma generate --config prisma7.config.ts
```

When pulling changes that include new migrations from others, apply them with:

```sh
cd apps/api
bunx prisma migrate deploy --config prisma7.config.ts
bunx prisma generate --config prisma7.config.ts
```

If you need to emit the Prisma contract artifact in `apps/api`:

```sh
bun --filter api contract:emit
```

### Candidate Auth Database (`apps/web-careers`)

Candidate authentication uses its own schema at [`apps/web-careers/prisma/schema.prisma`](apps/web-careers/prisma/schema.prisma) and generates its client into `apps/web-careers/generated/prisma`.

```sh
cd apps/web-careers

# Create and apply a new migration
bunx prisma migrate dev --config prisma7.config.ts --name <descriptive_name>

# Regenerate the candidate auth Prisma client
bunx prisma generate --config prisma7.config.ts
```

---

## Adding a New Feature Across the Monorepo

Follow this end-to-end order when a feature spans multiple workspaces:

1. **Define Shared Contracts (`@repo/schema`)**
   - Add or update Zod v4 schemas, inferred types, and any normalization helpers in [`packages/schema/src/`](packages/schema/src/index.ts).
   - If the feature triggers async work, update `messageEventSchema` (or add a corresponding event payload schema) in `@repo/schema`.
   - Verify with `bun --filter @repo/schema typecheck`.
2. **Apply Database Changes (Prisma 7)**
   - Edit [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma) (or [`apps/web-careers/prisma/schema.prisma`](apps/web-careers/prisma/schema.prisma) if it only affects candidate auth).
   - Run `prisma migrate dev --config prisma7.config.ts --name <descriptive_name>` and `prisma generate --config prisma7.config.ts` so both `apps/api` and `apps/worker` receive the updated client types.
3. **Implement Backend Routes & Outbox Writes (`apps/api`)**
   - Add route handlers under `apps/api/src/routes/` and mount them in `apps/api/src/index.ts`.
   - Protect authenticated employer endpoints with `protectedRoute` and enforce organization/role scoping.
   - Validate request bodies against `@repo/schema` schemas.
   - For workflows that trigger background processing, write domain records and an `OutboxEvent` inside the same `prisma.$transaction` so database state and queued events stay consistent.
4. **Implement Async Processing (`apps/worker`) - *if needed***
   - Add or update the outbox event routing in `apps/worker/src/outbox/`, queue setup in `apps/worker/src/infrastructure/rabbitmq.ts`, consumer logic in `apps/worker/src/consumers/`, and domain services in `apps/worker/src/services/`.
   - Classify errors with `TransientError` (retried via the TTL retry queue) vs `NonRetryableError` (sent straight to the DLQ) and keep consumers idempotent.
5. **Add Shared UI & Portal Views (`@repo/ui`, `apps/web-hiring`, `apps/web-careers`)**
   - Place reusable primitives or cards in [`packages/ui/src/components/`](packages/ui/src/components) (or scaffold one with `bun --filter @repo/ui generate:component`).
   - Wire pages, stores, forms, and API calls in `apps/web-hiring` and/or `apps/web-careers`, validating forms with the same `@repo/schema` schemas.

---

## Quality Checks & CI

### Continuous Integration

On every `push`, [`.github/workflows/lint.yml`](.github/workflows/lint.yml) runs on `ubuntu-latest` with Bun `1.4.0`:

```sh
bun install --frozen-lockfile
bun run lint
```

### Pre-PR Checklist

Run these checks from the repository root before opening a pull request:

```sh
bun run lint
bun run format
bun run check-types
bun --filter @repo/schema typecheck
bun run build
```

If you modified a Prisma schema, also confirm you committed the generated migration directory under `prisma/migrations/` and ran `bunx prisma generate --config prisma7.config.ts`.

---

## Submitting Pull Requests & Reporting Issues

### Submitting a Pull Request

- **Keep changes scoped:** Focus each PR on a single feature, fix, or documentation update so it is straightforward to review.
- **Follow existing boundaries:** Place shared contracts in `@repo/schema`, shared components in `@repo/ui`, and avoid unrelated edits across untouched workspaces.
- **Write a concise PR description:** Briefly explain *what* changed, *why* it was needed, which workspaces are affected, and any manual steps required to test it (such as new environment variables or database migrations).
- **Verify locally first:** Run the [Pre-PR Checklist](#pre-pr-checklist) and note any checks or manual flows you exercised in the PR description. Include screenshots or short recordings for UI changes.
- **Clean up before pushing:** Make sure no `.env` files, local debug artifacts, or unrelated temporary files are staged.

### Reporting Issues

- **Bug reports:** Include a clear title, steps to reproduce, expected vs. actual behavior, which workspace(s) are involved (`api`, `worker`, `web-hiring`, `web-careers`, or `packages/*`), and relevant logs or screenshots.
- **Feature requests:** Describe the problem or workflow you want to support, proposed behavior, which apps or shared packages would be affected, and any constraints or alternatives worth considering.
