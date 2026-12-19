# System Architecture

> Documentation navigation: [`README.md`](README.md) · [`CONTRIBUTION.md`](CONTRIBUTION.md)

This document describes the architecture, design decisions, workflows, HTTP APIs, and database schemas of the Applicant Tracking System (ATS) monorepo.

---

## Table of Contents

- [Overview & Component Breakdown](#overview--component-breakdown)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [High-Level Architecture Diagram](#high-level-architecture-diagram)
- [Key Architectural & Design Decisions](#key-architectural--design-decisions)
- [End-to-End Application Workflows](#end-to-end-application-workflows)
- [API Endpoints Overview](#api-endpoints-overview)
- [Database Design](#database-design)

---

## Overview & Component Breakdown

The repository is a **Turborepo** monorepo orchestrated with **Bun (`1.4.0`)** and **Node.js (`>=24`)**, composed of **four applications** (`apps/*`) and **five shared workspace packages** (`packages/*`).

### Applications

| Workspace | Role | Core Stack | Default Local Port |
| --- | --- | --- | --- |
| [`apps/web-hiring`](apps/web-hiring/package.json) | Employer and hiring-team portal (SPA) | React 19, Vite 8, React Router 7, Zustand, Tailwind CSS v4 | `5173` |
| [`apps/web-careers`](apps/web-careers/package.json) | Candidate-facing careers portal | Next.js 16 (App Router), Better Auth, Prisma 7, Tailwind CSS v4 | `3001` *(run with `PORT=3001` / `-p 3001`)* |
| [`apps/api`](apps/api/package.json) | Primary REST API & employer auth server | Express 5, Better Auth, Prisma 7, Multer, Resend, Zod v4 | `3000` |
| [`apps/worker`](apps/worker/package.json) | Asynchronous outbox dispatcher & resume parser | Bun, RabbitMQ (`amqplib`), `pdf-parse`, OpenAI SDK, Zod v4 | - *(background process)* |

### Shared Workspace Packages (`@repo/*`)

| Package | Path | Responsibility |
| --- | --- | --- |
| `@repo/auth` | [`packages/auth`](packages/auth/package.json) | Exports `createAppAuthClient(baseURL)` wrapping Better Auth's React client (`createAuthClient` from `better-auth/react`). Consumed by both `apps/web-hiring` and `apps/web-careers`. |
| `@repo/schema` | [`packages/schema`](packages/schema/package.json) | Shared Zod v4 validation schemas, inferred TypeScript types, and canonical normalizers (`normalizeSkillName`, `normalizeJobTitle`) used across `api`, `worker`, `ui`, `web-hiring`, and `web-careers`. |
| `@repo/ui` | [`packages/ui`](packages/ui/package.json) | Reusable UI primitives built with `@base-ui/react`, `radix-ui`, Tailwind CSS v4, Lucide/Hugeicons, plus domain components such as `JobPostingCard`. |
| `@repo/eslint-config` | [`packages/eslint-config`](packages/eslint-config/package.json) | Shared ESLint presets: `base`, `api`, `next-js`, and `react-internal`. |
| `@repo/typescript-config` | [`packages/typescript-config`](packages/typescript-config/package.json) | Shared TypeScript configuration presets: `base`, `nextjs`, and `react-library`. |

---

## Technology Stack

- **Monorepo & Tooling:** Turborepo (`^2.10.13`), Bun (`1.4.0`), Node.js (`>=24`), TypeScript (`7.x` root/`api`/`ui`/`schema`), Prettier (`3.9.6`), ESLint (`@repo/eslint-config`, standalone configs in frontend apps).
- **Employer Frontend (`apps/web-hiring`):** React `19.3.0`, Vite `8.3.0`, React Compiler (`babel-plugin-react-compiler`), React Router DOM `7.18.4`, Zustand `5.0.15`, Tailwind CSS v4 (`@tailwindcss/vite`), React Hook Form, Zod, Axios, `@base-ui/react`, `radix-ui`, Lucide & Hugeicons.
- **Candidate Frontend (`apps/web-careers`):** Next.js `16.4.2` (`cacheComponents`, `partialPrefetching`), React `19.3.0`, Tailwind CSS v4 (`@tailwindcss/postcss`), React Hook Form, Zod, Axios, Prisma `7` + `@prisma/adapter-pg`, Better Auth `1.7.12`.
- **Backend API (`apps/api`):** Express `5.2.1`, Better Auth `1.7.3` + `@better-auth/prisma-adapter`, Prisma `7` + `@prisma/adapter-pg` + `pg`, Multer `2.5.0`, Resend `6.30.0`, `slugify`, Zod `4.6.5`, CORS, `dotenv`.
- **Background Worker (`apps/worker`):** Bun runtime, `amqplib` `2.4.0`, `pdf-parse` `2.4.5`, `openai` `7.64.0` (OpenAI-compatible Chat Completions for local inference servers such as LM Studio / `llama.cpp`), Zod `4.6.7`, `dotenv`.
- **Infrastructure:** Two PostgreSQL `17` instances (Docker Compose) and RabbitMQ `4` (`rabbitmq:4-management`, AMQP `:5672`, Management UI `:15672`).

---

## Project Structure

```text
.
├── .github/workflows/lint.yml            # CI workflow: bun install --frozen-lockfile && bun run lint
├── package.json                          # Root workspaces & Turborepo scripts
├── turbo.json                            # Turborepo pipeline (build, lint, check-types, dev)
├── apps/
│   ├── api/                              # Express 5 backend + primary ATS PostgreSQL DB
│   │   ├── docker-compose.yml            # Postgres 17 (:5432) & RabbitMQ 4 (:5672, :15672)
│   │   ├── prisma/
│   │   │   ├── schema.prisma             # 24 models, 6 enums
│   │   │   └── migrations/               # Prisma SQL migrations (incl. CHECK constraints)
│   │   ├── prisma7.config.ts             # Prisma 7 CLI datasource & migration config
│   │   └── src/
│   │       ├── index.ts                  # Express app, CORS, Better Auth & route mounting
│   │       ├── environment.d.ts          # NodeJS.ProcessEnv augmentations
│   │       ├── lib/
│   │       │   ├── auth.ts               # Better Auth server instance + signup Onboarding hook
│   │       │   └── prisma.ts             # PrismaClient singleton using @prisma/adapter-pg
│   │       ├── middleware/
│   │       │   └── auth.middleware.ts    # protectedRoute session verification
│   │       ├── routes/
│   │       │   ├── health.ts             # Liveness & DB readiness endpoints
│   │       │   ├── user.ts               # Current employer profile lookup
│   │       │   ├── organization.ts       # Org CRUD, invites, joining, team members
│   │       │   ├── organizationAdmin.ts  # Admin membership check
│   │       │   ├── department.ts         # Department creation & listing
│   │       │   ├── skills.ts             # Skill category & normalized skill endpoints
│   │       │   ├── job-posting.ts        # Authenticated job CRUD & public PDF apply
│   │       │   ├── public-jobs.ts        # Public published-job discovery endpoints
│   │       │   └── uploads/              # Local disk directory for uploaded PDFs
│   │       └── utils/
│   │           ├── emailService.ts       # Resend email helper (sendEmail)
│   │           ├── extractName.ts        # Name splitting helper (breakdownName)
│   │           ├── keyGen.ts             # Invite token generator (generateRandomSecretKey)
│   │           └── slugGenerator.ts      # Short ID suffix generator (randomShortId)
│   ├── worker/                           # Async outbox dispatcher & resume parser
│   │   ├── index.ts                      # Starts 5s outbox interval + RabbitMQ consumer
│   │   ├── tools/
│   │   │   ├── normalizeSkillsName.ts    # OpenAI tool: normalize_skills_name
│   │   │   └── normalizeJobTitles.ts     # OpenAI tool: normalize_job_titles
│   │   └── src/
│   │       ├── environment.d.ts          # Worker NodeJS.ProcessEnv augmentations
│   │       ├── consumers/
│   │       │   └── resume-parse.consumer.ts
│   │       ├── errors/
│   │       │   └── worker.errors.ts      # TransientError & NonRetryableError
│   │       ├── infrastructure/
│   │       │   ├── rabbitmq.ts           # Singleton manager, quorum topology, confirms, retries
│   │       │   └── storage.ts            # Local filesystem reader via FILE_PATH
│   │       ├── lib/
│   │       │   └── openai.ts             # OpenAI-compatible SDK client (normalizes /v1 suffix)
│   │       ├── outbox/
│   │       │   ├── outbox.dispatcher.ts  # Overlap-guarded polling & event-to-queue routing
│   │       │   └── outbox.repository.ts  # FOR UPDATE SKIP LOCKED claiming & state transitions
│   │       └── services/
│   │           ├── resume-parser.service.ts
│   │           └── resume-information-extractor.ts
│   ├── web-hiring/                       # Vite + React 19 hiring portal SPA (:5173)
│   │   └── src/
│   │       ├── main.tsx                  # React Router tree & status bootstrap providers
│   │       ├── api/api.ts                # Axios client (withCredentials: true)
│   │       ├── lib/auth-client.ts        # @repo/auth client targeting VITE_API_BASE_URL
│   │       ├── store/                    # Zustand stores (org, admin, department, teamMembers)
│   │       ├── components/               # Layouts, sidebar, forms, status bootstraps
│   │       └── pages/                    # Auth, Onboarding, Admin, Job Posting, Dashboard, Organization, User, UI
│   └── web-careers/                      # Next.js 16 candidate portal (:3001)
│       ├── docker-compose.yml            # Isolated Postgres 17 (:5433) for candidate auth
│       ├── prisma/
│       │   ├── schema.prisma             # 4 Better Auth models
│       │   └── migrations/
│       ├── prisma7.config.ts             # Prisma 7 CLI config
│       ├── proxy.ts                      # Next.js request proxy enforcing Better Auth sessions
│       └── app/
│           ├── api/auth/[...all]/route.ts # Local Better Auth route handler (toNextJsHandler)
│           ├── lib/                      # auth.ts, auth-client.ts, prisma.ts
│           ├── components/               # Navbar, Loading, Login/Signup forms
│           ├── login/                    # Candidate sign-in page
│           ├── signup/                   # Candidate sign-up page
│           ├── jobs/                     # Server Component open positions listing
│           ├── job-detail/[id]/          # Server Component job description & skill breakdown
│           └── job-apply/[id]/           # Client Component multipart PDF application form
└── packages/
    ├── auth/                             # @repo/auth: createAppAuthClient(baseURL)
    ├── schema/                           # @repo/schema: Zod v4 schemas, types & normalizers
    │   └── src/
    │       ├── index.ts
    │       └── normalizeName.ts          # normalizeSkillName & normalizeJobTitle
    ├── ui/                               # @repo/ui: shared component library & JobPostingCard
    ├── eslint-config/                    # @repo/eslint-config: base, api, next-js, react-internal
    └── typescript-config/                # @repo/typescript-config: base, nextjs, react-library
```

---

## High-Level Architecture Diagram

```mermaid
flowchart TB
  subgraph Clients["Frontend Portals"]
    WH["web-hiring SPA (Vite + React 19, :5173)"]
    WC["web-careers Portal (Next.js 16, :3001)"]
  end

  subgraph CareersBoundary["Candidate Auth Boundary"]
    WCAuth["Local Better Auth (/api/auth/*)"]
    WCDB[("Careers Postgres (:5433) - 4 Auth Models")]
    WC -->|"Session & Auth"| WCAuth
    WCAuth --> WCDB
  end

  subgraph Backend["Primary ATS Backend"]
    API["apps/api (Express 5 + Better Auth, :3000)"]
    APIDB[("ATS Postgres (:5432) - 24 Models, incl. outbox_event")]
    Uploads[("Local Disk Storage (apps/api/src/routes/uploads)")]
    Resend["Resend Email API (Team Invites)"]

    WH -->|"REST + Session Cookies"| API
    WC -->|"Public Jobs + Multipart PDF Apply"| API
    API -->|"Prisma 7 Transactions"| APIDB
    API -->|"Multer diskStorage"| Uploads
    API -->|"sendEmail()"| Resend
  end

  subgraph AsyncPipeline["Asynchronous Resume Extraction Pipeline"]
    Outbox["Outbox Dispatcher (5s poll, FOR UPDATE SKIP LOCKED)"]
    RMQ_Main[["RabbitMQ: resume_extraction (Quorum)"]]
    RMQ_Retry[["RabbitMQ: resume_extraction.retry.30s (30s TTL)"]]
    RMQ_DLQ[["RabbitMQ: resume_extraction.dlq (Quorum DLQ)"]]
    RMQ_Score[["RabbitMQ: application_scoring (Quorum)"]]
    RMQ_ScoreDLQ[["RabbitMQ: application_scoring.dlq (Quorum DLQ)"]]
    Worker["apps/worker Consumer (prefetch=1, pdf-parse)"]
    LLM["OpenAI-Compatible LLM (Structured JSON + Normalization Tools)"]

    APIDB -->|"Poll unpublished events"| Outbox
    Outbox -->|"resume.parse.requested"| RMQ_Main
    Outbox -->|"application.score.requested"| RMQ_Score
    RMQ_Score -->|"Dead-letter"| RMQ_ScoreDLQ
    RMQ_Main -->|"Consume"| Worker
    Uploads -->|"Read via FILE_PATH"| Worker
    Worker -->|"Chat Completions + Tool Loop"| LLM
    Worker -->|"Persist candidate profile, extraction & scoring outbox event"| APIDB
    Worker -->|"TransientError (up to 3 retries)"| RMQ_Retry
    RMQ_Retry -->|"30s TTL via retry.dlx"| RMQ_Main
    Worker -->|"NonRetryableError or retries exhausted"| RMQ_DLQ
  end
```

---

## Key Architectural & Design Decisions

### 1. Two Separate Databases & Better Auth Boundaries (`apps/api` vs `apps/web-careers`)

- **Employer boundary (`apps/api`):** Runs Better Auth mounted at `ALL /api/auth/{*any}` via `toNodeHandler(auth)` against the primary ATS PostgreSQL database (`:5432`). Manages employer `User`, `Session`, `Account`, `Verification`, and `Onboarding` records alongside all multi-tenant hiring entities.
- **Candidate boundary (`apps/web-careers`):** Runs a separate Better Auth instance at `/api/auth/[...all]` via `toNextJsHandler(auth)` backed by a dedicated PostgreSQL instance (`:5433`) containing only the four Better Auth models. [`apps/web-careers/proxy.ts`](apps/web-careers/proxy.ts) validates sessions directly against that database and gates matched routes (`/login`, `/dashboard`, `/settings`, `/my-account`, `/jobs`, `/jobs/:id`, `/job-detail/:id`, `/job-apply/:id`).
- **Rationale:** Decouples candidate session state and auth storage from multi-tenant employer workspace tables. `apps/web-careers` interacts with `apps/api` exclusively through public HTTP endpoints (`GET /api/public/jobs`, `GET /api/public/jobs/:id`, and `POST /api/job-posting/apply`).

### 2. Transactional Outbox with `FOR UPDATE SKIP LOCKED`

- **Atomic writes:** Both event producers write domain state and `OutboxEvent` records in the same `prisma.$transaction`:
  - `POST /api/job-posting/apply` in [`apps/api/src/routes/job-posting.ts`](apps/api/src/routes/job-posting.ts) creates `Candidate`, `Application`, `ApplicationResume`, `ResumeExtraction` (`PENDING`, `runNumber: 1`), and `OutboxEvent` (`eventType: "resume.parse.requested"`, `aggregateType: "ApplicationResume"`).
  - `parseResume` in [`apps/worker/src/services/resume-parser.service.ts`](apps/worker/src/services/resume-parser.service.ts) persists extracted candidate records, marks `ResumeExtraction` as `SUCCEEDED`, and inserts an `OutboxEvent` (`eventType: "application.score.requested"`, `aggregateType: "Application"`).
- **Concurrency-safe polling & claiming:** [`apps/worker/index.ts`](apps/worker/index.ts) schedules `dispatchOutboxEvents()` every **5 seconds**. [`outbox.dispatcher.ts`](apps/worker/src/outbox/outbox.dispatcher.ts) guards against overlapping ticks with an `isDispatching` flag and routes each event through `resolveQueueForEventType(event.eventType)` using `EVENT_QUEUE_MAP`.
- **PostgreSQL row leasing:** [`outbox.repository.ts`](apps/worker/src/outbox/outbox.repository.ts) executes a raw SQL CTE selecting up to **50** due rows (`publishedAt IS NULL`, `nextAttemptAt` null or elapsed, `lockedUntil` null or elapsed) ordered by `createdAt` with `FOR UPDATE SKIP LOCKED`, setting `lockedBy = 'dispatcher-A'`, a **1-minute** `lockedUntil` lease, and incrementing `attempts`.
- **Delivery confirmation & backoff:** Events are published on RabbitMQ confirm channels (`waitForConfirms()`) before `markAsPublished` sets `publishedAt` and clears lock/error columns. Failed dispatches call `scheduleRetry`, which serializes the error message into `lastError`, clears the lock, and schedules `nextAttemptAt` **5 minutes** in the future.
- **Rationale:** Eliminates dual-write anomalies between PostgreSQL and RabbitMQ and allows multiple dispatcher instances to claim disjoint event batches safely without blocking.

### 3. RabbitMQ Quorum Topology, Delayed Retries & DLQ

Defined in [`apps/worker/src/infrastructure/rabbitmq.ts`](apps/worker/src/infrastructure/rabbitmq.ts), managed by the `RabbitMQManager` singleton using confirm channels (`createConfirmChannel()`) and persistent messages (`persistent: true`). All queues are durable **quorum** queues (`x-queue-type: "quorum"`).

| Resource | Name | Type & Key Arguments |
| --- | --- | --- |
| Main DLX | `resume_extraction.dlx` | Durable `direct` exchange routing to `resume_extraction.dlq` |
| Retry DLX | `resume_extraction.retry.dlx` | Durable `direct` exchange routing back to `resume_extraction` |
| Main Queue | `resume_extraction` | Quorum queue, `x-delivery-limit: 5`, DLX `resume_extraction.dlx`, DL routing key `resume_extraction` |
| Retry Queue | `resume_extraction.retry.30s` | Quorum queue, `x-message-ttl: 30_000`, DLX `resume_extraction.retry.dlx`, DL routing key `resume_extraction` |
| Main DLQ | `resume_extraction.dlq` | Quorum dead-letter queue for exhausted or non-retryable messages |
| Scoring DLX | `application_scoring.dlx` | Durable `direct` exchange routing to `application_scoring.dlq` |
| Scoring Queue | `application_scoring` | Quorum queue, `x-delivery-limit: 5`, DLX `application_scoring.dlx`, DL routing key `application_scoring` |
| Scoring DLQ | `application_scoring.dlq` | Quorum dead-letter queue for scoring messages |

- **Consumer semantics ([`resume-parse.consumer.ts`](apps/worker/src/consumers/resume-parse.consumer.ts)):**
  - Runs with `prefetch(1)` and explicit acknowledgements (`noAck: false`).
  - Validates JSON parsing and `messageEventSchema` (`@repo/schema`); malformed payloads are immediately rejected to the DLQ via `nack(msg, false, false)`.
  - Checks idempotency before processing: if `ResumeExtraction.status === 'SUCCEEDED'`, the message is acknowledged and skipped.
  - Updates `status: "PROCESSING"`, `startedAt`, and `deliveryAttempts` before invoking `parseResume`.
  - Distinguishes [`TransientError` vs `NonRetryableError`](apps/worker/src/errors/worker.errors.ts):
    - **`TransientError`** (while `retryCount < MAX_RETRY_ATTEMPTS`, where `MAX_RETRY_ATTEMPTS = 3`): reverts status to `PENDING`, persists `errorCode`/`errorMessage`, publishes to `resume_extraction.retry.30s` with incremented `x-retry-count`, and `ack`s the original delivery.
    - **`NonRetryableError`** or retries exhausted (after 4 total attempts): persists `FAILED`, `errorCode`, `errorMessage`, and `completedAt`, then calls `nack(msg, false, false)` to route directly to `resume_extraction.dlq`.

### 4. Local File Storage Layout

- Uploaded PDFs are persisted by Multer `diskStorage` in [`apps/api/src/routes/job-posting.ts`](apps/api/src/routes/job-posting.ts) under `apps/api/src/routes/uploads/` with filenames formatted as `${Date.now()}-${file.originalname}` and MIME-filtered to `application/pdf`.
- The generated filename is stored in `ApplicationResume.storageKey` alongside `originalFileName`, `mimeType`, `sizeBytes`, and `version`.
- The worker resolves and reads the file from `path.join(process.env.FILE_PATH, storageKey)` via `downloadFile` in [`apps/worker/src/infrastructure/storage.ts`](apps/worker/src/infrastructure/storage.ts). Missing files (`ENOENT`) raise `NonRetryableError("RESUME_FILE_MISSING")`.
- The storage module encapsulates file I/O behind `downloadFile` / `deleteFile` so the underlying local directory can be swapped for S3/R2 object storage without altering service logic.

### 5. PDF Extraction, OpenAI-Compatible LLM Pipeline & Post-Processing

Implemented in [`resume-parser.service.ts`](apps/worker/src/services/resume-parser.service.ts), [`resume-information-extractor.ts`](apps/worker/src/services/resume-information-extractor.ts), and [`apps/worker/src/lib/openai.ts`](apps/worker/src/lib/openai.ts):

1. **PDF text and hyperlink annotation extraction:**
   - Uses `pdf-parse` (`PDFParse`) to call both `parser.getText({ parseHyperlinks: true, pageJoiner: "" })` and `parser.getInfo({ parsePageInfo: true })`.
   - Deduplicates link annotations by `text::url` so URLs embedded behind icons or text labels (LinkedIn, GitHub, portfolios, live demos, coding profiles) are explicitly supplied to the LLM alongside clean text.
   - Persists `extractedText` to `ResumeExtraction` before LLM inference, and calls `parser.destroy()` in a `finally` block.
2. **OpenAI-compatible client configuration:**
   - [`openai.ts`](apps/worker/src/lib/openai.ts) loads `apps/worker/.env`, normalizes `OPENAI_BASE_URL` to ensure a `/v1` suffix, and creates `localAI` with `OPENAI_API_KEY`.
   - Requests use `localAI.chat.completions.create` with `temperature: 0` and `response_format: { type: "json_schema", json_schema }`.
   - SDK errors map cleanly: `APIConnectionError`, `APIConnectionTimeoutError`, `RateLimitError`, and `InternalServerError` become `TransientError("LLM_UNAVAILABLE")`; other request errors become `NonRetryableError("LLM_REQUEST_REJECTED")`.
3. **Grammar compatibility (`stripRegexConstraints`):**
   - Wraps `candidateSchema` (`@repo/schema`) via `zodResponseFormat(candidateSchema, "candidate_response")`.
   - Recursively removes `pattern` and `format` properties from `"type": "string"` JSON Schema nodes before sending the schema to the LLM.
   - **Rationale:** Local inference engines (LM Studio / `llama.cpp`) compile JSON Schema regexes (such as Zod v4 ISO date and RFC email patterns) into GBNF grammars that can stall compilation. Stripping regex constraints preserves strict object/array/enum/nullable structure during generation while full Zod validation enforces every pattern afterward.
4. **Tool-calling normalization loop:**
   - Supplies two strict function tools to the model (`strict: true`):
     - `normalize_skills_name` ([`apps/worker/tools/normalizeSkillsName.ts`](apps/worker/tools/normalizeSkillsName.ts)) wrapping `normalizeSkillName` from `@repo/schema`.
     - `normalize_job_titles` ([`apps/worker/tools/normalizeJobTitles.ts`](apps/worker/tools/normalizeJobTitles.ts)) wrapping `normalizeJobTitle` from `@repo/schema`.
   - Executes up to `MAX_TOOL_ROUNDS = 5` tool-calling turns. On round `5`, `tools` are omitted from the request to compel final structured JSON output.
   - Refusals raise `NonRetryableError("LLM_REFUSAL")`; empty responses raise `TransientError("LLM_EMPTY_RESPONSE")`; invalid JSON raises `NonRetryableError("LLM_INVALID_JSON")`.
5. **Deterministic post-processing & full Zod validation:**
   - `normalizeCandidateDates`: converts partial dates (`YYYY` → `YYYY-01-01`, `YYYY-MM` → `YYYY-MM-01`) across work experience, projects, and education.
   - `normalizeCandidateJobTitles`: applies `normalizeJobTitle` across `candidateWorkExperience[].jobTitle`.
   - `deduplicateSkills`: normalizes every skill with `normalizeSkillName` and removes case/alias duplicates.
   - Validates the processed object with full `candidateSchema.safeParse`; any schema violation raises `NonRetryableError("LLM_ZOD_VALIDATION_FAILED")` with formatted issue paths.
6. **Transactional profile persistence:**
   - Inside `prisma.$transaction`, `parseResume` replaces candidate profile child tables (`CandidateExperience`, `CandidateProject`, `CandidateEducation`, `CandidateSkill`, `CandidateSocial`) for the `candidateId`, fills `Candidate.currentCity` when empty, deduplicates socials by lowercase platform and skills by normalized name, updates `ResumeExtraction` (`status: "SUCCEEDED"`, `structuredData`, `llmProvider: "lm-studio"`, `llmModel`, `completedAt`), and emits the `application.score.requested` `OutboxEvent`.

### 6. `@repo/auth` & Resend Email Integration

- **Shared auth client ([`packages/auth/src/index.ts`](packages/auth/src/index.ts)):** Exports `createAppAuthClient(baseURL)` so both frontends instantiate Better Auth React clients consistently against their respective auth origins (`VITE_API_BASE_URL` for `apps/web-hiring`, `NEXT_PUBLIC_API_BASE_URL` for `apps/web-careers`).
- **Lifecycle hook:** [`apps/api/src/lib/auth.ts`](apps/api/src/lib/auth.ts) registers a Better Auth `hooks.after` middleware that inserts an `Onboarding` record whenever `/sign-up/email` or `/sign-up/social` creates a new user session.
- **Transactional emails ([`apps/api/src/utils/emailService.ts`](apps/api/src/utils/emailService.ts)):** Wraps the Resend SDK (`RESEND_EMAIL_API`) via `sendEmail(from, to, subject, html)` (defaulting `from` to `onboarding@resend.dev`) to dispatch organization invite links formatted as `${WEB_URL}/invite/${inviteToken}`.

---

## End-to-End Application Workflows

### 1. Employer Authentication, Organization Onboarding & Team Invites

1. **Sign up / sign in:** In `apps/web-hiring`, users authenticate via `/signup` or `/login` against `apps/api`'s Better Auth endpoints (`/api/auth/*`). On sign-up, the Better Auth `after` hook creates an `Onboarding` record for the user.
2. **Client session & role bootstrap:** `apps/web-hiring/src/main.tsx` mounts `OrganizationStatusBootstrap` (`GET /api/organization/user-exists-in-org`) and `AdminStatusBootstrap` (`GET /api/organization/admin/is-admin`), updating `useOrganizationStore` and `useAdminStore` (Zustand).
3. **Organization creation:** Submitting `/onboarding/organization/create` calls `POST /api/organization/create`, validated with `createOrganizationSchema`. `apps/api` generates a unique slug using `slugify` (with `randomShortId()` appended on collision) and atomically creates `Organization` and `OrganizationMember` (`role: "ADMIN"`).
4. **Team invitations:** Inviting a registered user via `POST /api/organization/create-invite` verifies that the user exists and is not already in an organization, checks for an active `PENDING` invite, generates a token via `generateRandomSecretKey(14)`, persists a 24-hour `OrganizationInvite`, and sends `${WEB_URL}/invite/<token>` through Resend.
5. **Invite acceptance:** Visiting `/invite/:inviteToken` submits `POST /api/organization/join`, which runs a transaction matching email, token, `status: "PENDING"`, and `expiresAt > now()` to create `OrganizationMember` and update invite status to `ACCEPTED`.

### 2. Departments, Skills Taxonomy & Job Posting Creation

1. **Departments:** Admins create departments via `POST /api/department/create` (enforcing `organization.adminId` ownership). Organization members fetch them via `GET /api/department/getAll` into `useDepartmentStore`.
2. **Skills taxonomy:** Organization members create `SkillCategory` entries (`POST /api/skill/create-skills-category`) and `Skill` entries (`POST /api/skill/create-skills`). `apps/api` normalizes skill names with `normalizeSkillName` (`@repo/schema`) and verifies that the referenced category belongs to the caller's organization.
3. **Job posting creation:** Submitting `POST /api/job-posting/create` validates payload structure and skill weights (`isRequired`, `importance` 1-5, `minimumYearsExperience` 0-5) with `createJobPostingSchema`, then creates `Job` (`status: "PUBLISHED"`) and `JobSkill` rows in a single `prisma.$transaction`. Members inspect jobs via `GET /api/job-posting/get` and `GET /api/job-posting/get/:jobId`.

### 3. Candidate Discovery, Application & Async Resume Extraction

1. **Candidate session:** Candidates sign up or log in through `apps/web-careers` (`/signup`, `/login`), backed by local Better Auth (`/api/auth/[...all]`) and the careers Postgres database (`:5433`). `proxy.ts` redirects unauthenticated requests on protected routes to `/login` and authenticated `/login` requests to `/jobs`.
2. **Job discovery:**
   - `/jobs` (Server Component) fetches `GET /api/public/jobs` and renders `JobPostingCard` components from `@repo/ui`.
   - `/job-detail/[id]` (Server Component) fetches `GET /api/public/jobs/:id` and links to `/job-apply/[id]`.
3. **Application submission:** The client-side `JobApplyForm` validates fields (including PDF constraints and Indian mobile format `/^[6-9]\d{9}$/`) against `applyForJobSchema` and sends `multipart/form-data` to `POST /api/job-posting/apply`.
4. **Ingest & outbox write:** `apps/api` writes the PDF to `apps/api/src/routes/uploads/` and atomically creates `Candidate`, `Application`, `ApplicationResume` (`version: 1`), `ResumeExtraction` (`runNumber: 1`, `status: "PENDING"`), and `OutboxEvent` (`eventType: "resume.parse.requested"`).
5. **Dispatch, parse & persist:**
   - `apps/worker`'s outbox dispatcher claims due events every 5 seconds via `FOR UPDATE SKIP LOCKED`, resolves `resume_extraction` via `EVENT_QUEUE_MAP`, publishes with confirms, and marks `publishedAt`.
   - `consumeResumeMessage` validates `messageEventSchema`, skips already-`SUCCEEDED` rows, sets `PROCESSING`, extracts PDF text and hyperlink annotations, runs the LLM extraction + normalization tool loop + Zod validation, replaces candidate profile child tables, marks `ResumeExtraction` as `SUCCEEDED`, and enqueues an `application.score.requested` outbox event.
   - Transient failures route through `resume_extraction.retry.30s` (up to 3 retries with 30s delay); non-retryable or exhausted messages are marked `FAILED` and routed to `resume_extraction.dlq`.

---

## API Endpoints Overview

### Primary ATS API (`apps/api`, default `http://localhost:3000`)

- **CORS:** Allows `http://localhost:3001`, `http://localhost:5173`, and requests without an `Origin` header (`credentials: true`, headers `Content-Type`, `Authorization`, methods `GET`, `POST`, `PUT`, `DELETE`).
- **Auth middleware (`protectedRoute`):** Validates Better Auth session cookies/headers via `fromNodeHeaders(req.headers)` and attaches `req.user` and `req.session` (`401` if unauthenticated).

| Group | Method & Path | Auth / Access | Behavior |
| --- | --- | --- | --- |
| **Root & Auth** | `GET /` | Public | Basic service response (`{ message: "Hello world!" }`) |
| | `ALL /api/auth/{*any}` | Better Auth | Better Auth endpoints (`toNodeHandler(auth)`); sign-up hook creates `Onboarding` |
| **Health** | `GET /api/health` | Public | Liveness check (`status`, `timestamp`, `uptime`) |
| | `GET /api/health/ready` | Public | Database readiness probe executing `SELECT 1` (`200` / `503`) |
| **User** | `GET /api/user/get-details` | `protectedRoute` | Returns `{ user: { name, email, imageUrl, createdAt } }` |
| **Organization** | `POST /api/organization/create` | `protectedRoute` | Validates `createOrganizationSchema` (`422`), creates `Organization` + `ADMIN` membership (`201`) |
| | `GET /api/organization/user-exists-in-org` | `protectedRoute` | Returns `{ exists: boolean }` for membership check |
| | `POST /api/organization/create-invite` | `protectedRoute` | Validates `inviteUserInOrganizationSchema` (`422`), verifies user exists (`404`) and is org-free (`409`), creates 24h `PENDING` invite, emails link via Resend (`503` on email failure) |
| | `POST /api/organization/join` | `protectedRoute` | Matches `inviteToken`, caller email, `PENDING`, and unexpired invite; atomically creates membership and marks `ACCEPTED` (`404` if invalid/expired) |
| | `GET /api/organization/team-members` | `protectedRoute` | Returns active organization members and valid `PENDING` invites |
| | `GET /api/organization/details` | `protectedRoute` | Returns `{ org: { image, name, email, website, foundedOn } }` or join prompt |
| | `POST /api/organization/update` | `protectedRoute` | Validates `updateOrganizationSchema` and updates organization profile |
| | `GET /api/organization/admin/is-admin` | `protectedRoute` | Checks `OrganizationMember` with `role: "ADMIN"` and returns `{ exists: boolean }` |
| **Department** | `POST /api/department/create` | `protectedRoute` + Org `adminId` (`403`) | Validates `createDepartmentSchema` (`400`), creates department (`409` on duplicate name) |
| | `GET /api/department/getAll` | `protectedRoute` + Org Member (`403`) | Lists organization departments ordered by `name` |
| **Skills** | `GET /api/skill/get-skills-category` | `protectedRoute` + Org Member (`403`) | Lists organization skill categories with skill counts |
| | `GET /api/skill/get-skills` | `protectedRoute` + Org Member (`403`) | Lists organization skills with parent category metadata |
| | `POST /api/skill/create-skills-category` | `protectedRoute` + Org Member (`403`) | Validates `createSkillCategorySchema` (`400`), creates category (`409` on duplicate) |
| | `POST /api/skill/create-skills` | `protectedRoute` + Org Member (`403`) | Validates `createSkillsSchema`, normalizes with `normalizeSkillName`, verifies org-owned category (`404`), creates skill (`409` on duplicate) |
| **Job Posting** | `POST /api/job-posting/create` | `protectedRoute` + Org Member (`403`) | Validates `createJobPostingSchema`, atomically creates `Job` (`PUBLISHED`) and `JobSkill[]`, returns `{ jobId }` |
| | `GET /api/job-posting/get`, `GET /api/job-posting/view` | `protectedRoute` + Org Member (`403`) | Lists organization jobs including `department` and `jobSkills.skill` |
| | `GET /api/job-posting/get/:jobId` | `protectedRoute` + Org Member (`403`) | Fetches a single organization job (`404` if not found) |
| | `POST /api/job-posting/apply` | Public (`multipart/form-data`) | Multer PDF upload (`upload.single("resume")`) + `applyForJobSchema`; atomically creates `Candidate`, `Application`, `ApplicationResume`, `ResumeExtraction`, and `OutboxEvent` |
| **Public Jobs** | `GET /api/public/jobs` | Public | Lists `PUBLISHED` jobs where `applyBy` is null or `>= now`, ordered by `publishedAt desc` |
| | `GET /api/public/jobs/:id` | Public | Fetches a single open `PUBLISHED` job (`{ job }`) |

### Candidate Portal Local Handler (`apps/web-careers`, default `http://localhost:3001`)

| Method & Path | Handler | Behavior |
| --- | --- | --- |
| `GET`, `POST /api/auth/[...all]` | `toNextJsHandler(auth)` | Candidate Better Auth endpoints backed by the isolated careers PostgreSQL database (`:5433`) |

---

## Database Design

### 1. Primary ATS Database ([`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma))

PostgreSQL `17` (`:5432`) using Prisma `7` with the generated `prisma-client` emitted to `apps/api/src/generated/prisma` (imported directly by both `apps/api` and `apps/worker` via `@prisma/adapter-pg`).

#### Enums (6)

| Enum | Values |
| --- | --- |
| `OrganizationMemberRole` | `ADMIN`, `RECRUITER`, `HIRING_MANAGER` |
| `OrganizationInviteStatus` | `PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED` |
| `JobType` | `FULL_TIME`, `INTERNSHIP`, `CONTRACT`, `PART_TIME`, `TEMPORARY` |
| `JobStatus` | `DRAFT`, `PUBLISHED`, `CLOSED`, `ARCHIVED` |
| `ProficiencyLevel` | `BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXPERT` |
| `ResumeExtractionStatus` | `PENDING`, `PROCESSING`, `SUCCEEDED`, `FAILED` |

#### Models (24)

| Domain Group | Model (`@@map` Table) | Key Fields, Constraints & Relations |
| --- | --- | --- |
| **Auth & Onboarding (5)** | `User` (`user`) | Unique `email`; `emailVerified`, `isActive`; relations to `Onboarding`, `Organization`, `OrganizationMember[]`, `Job[]`, `Session[]`, `Account[]` |
| | `Session` (`session`) | Unique `token`, indexed `userId`; cascades on `User` delete |
| | `Account` (`account`) | Unique `[providerId, accountId]`, indexed `userId`; cascades on `User` delete |
| | `Verification` (`verification`) | Indexed `identifier`; stores verification tokens and expirations |
| | `Onboarding` (`onboarding`) | Unique `userId` (1:1 with `User`); `organizationCompleted`, `profileCompleted`, `tourCompleted` |
| **Organizations & Structure (5)** | `Organization` (`organizations`) | Unique `slug`, unique `adminId` (1:1 creator admin `User`); owns departments, locations, jobs, skill categories, skills, members, invites |
| | `OrganizationMember` (`organization_members`) | Composite PK `[userId, orgId]`, indexed `orgId`; stores `OrganizationMemberRole` and `joinedAt` |
| | `OrganizationInvite` (`organization_invites`) | `inviteToken` PK, `orgId` FK, `email`, `role`, `expiresAt`, `status` (default `PENDING`) |
| | `Department` (`department`) | Unique `[organizationId, id]` (enables tenant-safe composite FK from `Job`), unique `[organizationId, name]` |
| | `Location` (`locations`) | Indexed `organizationId`; `name`, `Decimal` `latitude`/`longitude`, `formattedAddress` |
| **Jobs & Skills Taxonomy (4)** | `SkillCategory` (`skill_category`) | Unique `[organizationId, categoryName]`, unique `[organizationId, id]`, indexed `organizationId` |
| | `Skill` (`skill`) | Unique `[organizationId, normalizedName]`, composite FK `[organizationId, categoryId]` → `SkillCategory`, indexed `categoryId` & `organizationId` |
| | `Job` (`jobs`) | Composite FK `[organizationId, departmentId]` → `Department`, `userId` FK → `User`, `type` (`JobType`), `status` (`JobStatus`, default `DRAFT`), indexed `organizationId`, `departmentId`, `status` |
| | `JobSkill` (`job_skill`) | Composite PK `[jobId, skillId]`, indexed `skillId`; `isRequired`, `importance`, `minimumYearsExperience` |
| **Candidates & Applications (7)** | `Candidate` (`candidate`) | Unique `email`; optional `lastName`; required `firstName`, `contactNumber`, `currentCity`; relations to socials, experiences, education, projects, skills, applications |
| | `CandidateSocial` (`candidate_social`) | Unique `[candidateId, platform]`, indexed `candidateId`; `platform`, `url` |
| | `CandidateExperience` (`candidate_experience`) | Indexed `candidateId`; `title`, `organizationName`, `startDate`, optional `endDate`, `location`, `description` (`String[]`) |
| | `CandidateEducation` (`candidate_education`) | Indexed `candidateId`; `institutionName`, `programmeName`, optional `address`/`gpa` (`Decimal(4,2)`)/`startDate`/`endDate`/`major`/`minor`, `relevantCoursework` (`String[]`), `awardsAndAchievement` (`String[]`, default `[]`) |
| | `CandidateProject` (`candidate_project`) | `candidateId` FK (cascade delete); `title`, `description`, optional `startDate`/`endDate`, `technologiesUsed`, optional `gitHubUrl`/`deployedUrl`, `otherUrls` (`String[]`) |
| | `CandidateSkill` (`candidate_skill`) | Unique `[candidateId, skillName]`, indexed `candidateId`; `skillName`, optional `proficiencyLevel` (`ProficiencyLevel`), optional `yearOfExperience` (`Decimal(4,1)`), `isPrimary` (default `false`) |
| | `Application` (`application`) | Unique `[candidateId, jobId]`; cascades on `Candidate` and `Job` delete; owns `ApplicationResume[]` |
| **Resume Pipeline & Outbox (3)** | `ApplicationResume` (`application_resume`) | Unique `[applicationId, version]`, indexed `[applicationId, uploadedAt]`; `storageKey`, `originalFileName`, `mimeType`, `sizeBytes`, optional `checkSumSha256`, `version` (default `1`) |
| | `ResumeExtraction` (`resume_extraction`) | Unique `[resumeId, runNumber]`, indexed `[resumeId, createdAt]` & `[status, createdAt]`; `status` (`PENDING` default), `deliveryAttempts`, `extractedText`, `structuredData` (`Json`), extractor/LLM metadata, timestamps, `errorCode`/`errorMessage` |
| | `OutboxEvent` (`outbox_event`) | Indexed `[publishedAt, nextAttemptAt, createdAt]`; `eventType`, `aggregateType`, `aggregateId`, `payload` (`Json`), `publishedAt`, `attempts`, `nextAttemptAt`, `lockedBy`, `lockedUntil`, `lastError` |

#### SQL `CHECK` Constraints

Defined in [`apps/api/prisma/migrations/20260911183149_schema_init/migration.sql`](apps/api/prisma/migrations/20260911183149_schema_init/migration.sql):

| Table | Constraint Name | Expression |
| --- | --- | --- |
| `job_skill` | `non_negative_minYOE` | `"minimumYearsExperience" >= 0` |
| `job_skill` | `importance_range` | `"importance" BETWEEN 1 AND 5` |
| `candidate_experience` | `endDate_greater_than_startDate` | `"endDate" > "startDate"` |
| `candidate_education` | `non_negative_gpa` | `"gpa" >= 0` |
| `candidate_education` | `endDate_greater_than_startDate` | `"endDate" > "startDate"` |
| `candidate_skill` | `non_negative_YOE` | `"yearOfExperience" >= 0` |

### 2. Candidate Careers Auth Database ([`apps/web-careers/prisma/schema.prisma`](apps/web-careers/prisma/schema.prisma))

Isolated PostgreSQL `17` (`:5433`) using Prisma `7` with the generated client emitted to `apps/web-careers/generated/prisma`. Contains **4 Better Auth models**:

| Model (`@@map` Table) | Key Fields & Constraints |
| --- | --- |
| `User` (`user`) | String PK `id`, unique `email`, `name`, `emailVerified`, optional `image`, `sessions[]`, `accounts[]` |
| `Session` (`session`) | String PK `id`, unique `token`, indexed `userId` FK → `User` (cascade delete), `expiresAt`, optional `ipAddress`/`userAgent` |
| `Account` (`account`) | String PK `id`, `accountId`, `providerId`, indexed `userId` FK → `User` (cascade delete), OAuth token/expiry fields, optional `scope`/`password` |
| `Verification` (`verification`) | String PK `id`, indexed `identifier`, `value`, `expiresAt` |
