# Applicant Tracking System (ATS)

A full-stack, multi-tenant Applicant Tracking System for managing hiring organizations, open roles, and candidate applications - complete with an AI-assisted background pipeline that extracts structured information from PDF resumes.

> **Looking for deeper docs?**
> - [`SYSTEM_ARCHITECTURE.md`](SYSTEM_ARCHITECTURE.md) - Architecture diagrams, end-to-end workflows, API reference, and database design.
> - [`CONTRIBUTION.md`](CONTRIBUTION.md) - Development scripts, coding conventions, database migrations, and contribution guidelines.

---

## Project Overview

This repository is a Turborepo monorepo managed with **Bun (`1.4.0`)** and **Node.js (`>=24`)**. It includes four applications and five shared workspace packages:

| App | Purpose | Stack | Local Port |
| --- | --- | --- | --- |
| [`apps/web-hiring`](apps/web-hiring/package.json) | Employer & hiring-team portal | React 19, Vite 8, React Router, Zustand | `5173` |
| [`apps/web-careers`](apps/web-careers/package.json) | Candidate-facing careers portal | Next.js 16, Better Auth, Prisma 7 | `3001` |
| [`apps/api`](apps/api/package.json) | REST API & employer auth server | Express 5, Better Auth, Prisma 7, Multer, Resend | `3000` |
| [`apps/worker`](apps/worker/package.json) | Background resume extraction worker | Bun, RabbitMQ, `pdf-parse`, OpenAI SDK | - *(background process)* |

Shared internal packages (`@repo/*`): [`packages/auth`](packages/auth/package.json) (shared auth client helper), [`packages/schema`](packages/schema/package.json) (validation schemas, shared types, and skill-name normalization), [`packages/ui`](packages/ui/package.json) (reusable UI components), [`packages/eslint-config`](packages/eslint-config/package.json), and [`packages/typescript-config`](packages/typescript-config/package.json).

---

## Key Features

- **Accounts, Organizations & Team Invites**
  - Email and password sign-up and login for hiring teams.
  - Create a hiring organization with a unique slug and automatic `ADMIN` membership.
  - Invite `RECRUITER` and `HIRING_MANAGER` teammates with 24-hour expiring invite links delivered by email via Resend.
- **Departments & Skills Taxonomy**
  - Create and view organization-scoped departments.
  - Organize skills into categories and normalize common skill aliases (for example, `"js"` to `"javascript"` and `"react.js"` to `"react"`).
- **Job Postings & Public Careers Portal**
  - Publish jobs linked to departments with required or optional skills, importance ratings (1-5), and minimum years of experience.
  - Dedicated candidate sign-up and login on the careers portal, separate from employer accounts.
  - Browse open positions, inspect job requirements, and submit applications with a PDF resume (up to 5 MB).
- **Background AI Resume Extraction**
  - Submitted applications queue a background job reliably through the database and RabbitMQ with automatic retries.
  - Reads PDF text and embedded hyperlinks (such as LinkedIn, GitHub, and portfolio links).
  - Extracts structured candidate details, work experience, projects, education, and normalized skills using an OpenAI-compatible LLM server, validates the result, and saves it alongside the application.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Monorepo & Tooling** | Turborepo, Bun (`1.4.0`), Node.js (`>=24`), TypeScript, Prettier, ESLint |
| **Hiring Portal** | React 19, Vite 8, React Router, Zustand, Tailwind CSS v4, React Hook Form, Zod, Axios |
| **Careers Portal** | Next.js 16 (App Router), React 19, Tailwind CSS v4, React Hook Form, Zod, Axios, Better Auth, Prisma 7 |
| **Backend API** | Express 5, Better Auth, Prisma 7, Multer, Resend, Zod, `slugify` |
| **Background Worker** | Bun, RabbitMQ (`amqplib`), `pdf-parse`, OpenAI SDK, Zod |
| **Infrastructure** | PostgreSQL 17 (two isolated databases), RabbitMQ 4 (with management UI) |

---

## High-Level Project Structure

```text
.
├── package.json                  # Root workspace config and Turbo scripts
├── turbo.json                    # Monorepo task pipeline
├── apps/
│   ├── api/                      # Express 5 API, Prisma 7 schema, Postgres & RabbitMQ Compose file
│   ├── worker/                   # Background job dispatcher and AI resume parser
│   ├── web-hiring/               # Hiring-team web app (Vite + React, :5173)
│   └── web-careers/              # Candidate careers portal (Next.js, :3001) + Auth Postgres Compose file
└── packages/
    ├── auth/                     # Shared Better Auth client factory (@repo/auth)
    ├── schema/                   # Shared Zod validation schemas & skill normalization (@repo/schema)
    ├── ui/                       # Shared UI components (@repo/ui)
    ├── eslint-config/            # Shared ESLint presets (@repo/eslint-config)
    └── typescript-config/        # Shared TypeScript configs (@repo/typescript-config)
```

---

## Quick Start

### Prerequisites

- **Bun `1.4.0`**
- **Node.js `>=24`**
- **Docker** (with Docker Compose)
- **OpenAI-compatible LLM server** (such as **LM Studio** or `llama.cpp` server) running a model that supports structured JSON outputs and tool calling
- **Resend API key** for sending organization invitation emails

### 1. Install Dependencies

```sh
bun install
```

### 2. Configure Environment Variables

Create a `.env` file inside each app **before** starting Docker Compose or running database migrations.

#### `apps/api/.env`

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | Yes | Port for the API server (use `3000`) |
| `DATABASE_URL` | Yes | Primary ATS PostgreSQL connection string (port `5432`) |
| `BETTER_AUTH_SECRET` | Yes | Secret key used by Better Auth |
| `BETTER_AUTH_URL` | Yes | Backend auth base URL (`http://localhost:3000`) |
| `WEB_URL` | Yes | Hiring portal base URL used in invite links (`http://localhost:5173`) |
| `RESEND_EMAIL_API` | Yes *(for invites)* | Resend API key for sending team invite emails |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Yes *(for Docker)* | PostgreSQL credentials used by `apps/api/docker-compose.yml` |
| `NODE_ENV` | No | Runtime environment |

#### `apps/worker/.env`

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Same primary ATS PostgreSQL connection string as `apps/api` |
| `FILE_PATH` | Yes | Directory where uploaded resume PDFs are saved (e.g., `<repo>/apps/api/src/routes/uploads`) |
| `OPENAI_BASE_URL` | Yes | Base URL of your OpenAI-compatible LLM server (e.g., `http://localhost:1234`) |
| `OPENAI_API_KEY` | Yes | API key for the LLM client (e.g., `lm-studio` for local LM Studio) |
| `OPENAI_MODEL` | Yes | Model identifier loaded in your LLM server |
| `NODE_ENV` | No | Runtime environment (`development` or `production`) |

#### `apps/web-hiring/.env`

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | `apps/api` base URL (`http://localhost:3000`) |

#### `apps/web-careers/.env`

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Candidate auth PostgreSQL connection string (port `5433`) |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | Careers portal base URL for candidate auth (`http://localhost:3001`) |
| `NEXT_PUBLIC_API_WEBHOOK_URL` | No *(default: `http://localhost:3000`)* | `apps/api` base URL used for submitting applications |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Yes *(for Docker)* | PostgreSQL credentials used by `apps/web-careers/docker-compose.yml` |

### 3. Start Databases and RabbitMQ

```sh
# Primary ATS PostgreSQL (:5432) and RabbitMQ (:5672, management UI :15672)
docker compose -f apps/api/docker-compose.yml --env-file apps/api/.env up -d

# Candidate Auth PostgreSQL (:5433)
docker compose -f apps/web-careers/docker-compose.yml --env-file apps/web-careers/.env up -d
```

### 4. Run Database Migrations and Generate Prisma Clients

Both database apps use `prisma7.config.ts`, so pass `--config prisma7.config.ts` to Prisma CLI commands:

```sh
# Primary ATS database and client (shared by apps/api and apps/worker)
cd apps/api
bunx prisma migrate deploy --config prisma7.config.ts
bunx prisma generate --config prisma7.config.ts

# Candidate auth database and client
cd ../web-careers
bunx prisma migrate deploy --config prisma7.config.ts
bunx prisma generate --config prisma7.config.ts

cd ../..
```

### 5. Run the Applications

Start each service from the repository root in its own terminal. Note that `apps/api` uses port `3000` and `apps/web-careers` runs on port `3001` so both can run side by side:

```sh
# Terminal 1: REST API (http://localhost:3000)
bun --filter api dev

# Terminal 2: Candidate Careers Portal (http://localhost:3001)
PORT=3001 bun --filter web-careers dev

# Terminal 3: Hiring-Team Portal (http://localhost:5173)
bun --filter web-hiring dev

# Terminal 4: Background Resume Worker
bun --filter worker dev
```

---

## Common Scripts

Run these from the repository root:

| Command | Description |
| --- | --- |
| `bun run dev` | Start workspace development tasks with Turborepo |
| `bun run build` | Build workspaces in dependency order |
| `bun run lint` | Run ESLint across workspaces |
| `bun run check-types` | Run Turborepo type-checking tasks |
| `bun run format` | Format TypeScript and Markdown files with Prettier |

See [`CONTRIBUTION.md`](CONTRIBUTION.md) for the full list of per-app scripts, migration commands, and repository conventions.

---

## Documentation

- **[`SYSTEM_ARCHITECTURE.md`](SYSTEM_ARCHITECTURE.md)** - Comprehensive architecture overview, system diagrams, application workflows, API endpoint reference, and database design.
- **[`CONTRIBUTION.md`](CONTRIBUTION.md)** - Development scripts, coding conventions, database migration workflows, and guidelines for contributing.
