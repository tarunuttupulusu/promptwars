# Foundry — Lost & Found Detective

Campus Lost & Found inventory, evidence-backed candidate matching, private ownership verification, and staff-confirmed handover system (initial campus: NIAT × CDU Hyderabad).

## Overview & Architecture

Foundry enforces strict campus isolation, server-derived identity, and human-in-the-loop ownership verification:

- **`apps/web/`** — React + TypeScript + Vite + Tailwind CSS client application (SPA with `vercel.json` rewrites).
- **`services/api/`** — FastAPI + Pydantic backend (`/api/v1/*`) enforcing campus scoping, optimistic `row_version` concurrency, `Idempotency-Key` semantics, magic-byte upload checks, 6-digit pickup-code hashing with 5-attempt lockout, and atomic handover completion.
- **`services/worker/`** — LangGraph workflow, deterministic baseline & provider-neutral AI adapters (`VisionExtractor`, `TextEmbedder`, `QuestionGenerator`), outbox dispatcher, and retrieval evaluation harness.
- **`supabase/`** — Ordered PostgreSQL + pgvector + RLS + Storage migrations (`0001`–`0007`) and operator setup guide (`supabase/README.md`).
- **`tests/`** — Pytest API (`tests/api/`), Pytest worker (`tests/worker/`), and Playwright end-to-end (`tests/e2e/`) suites.
- **`docs/`** — Product, workflow, database, RLS, API, architecture, and test specifications.

## Real vs. Simulated / Local-Demo Capabilities

| Component | Current Status | Notes |
|---|---|---|
| FastAPI `/api/v1/*` | **Implemented (local SQLite)** | Enforces campus isolation, `row_version`, `Idempotency-Key`, MIME + magic-byte validation, signed image URLs, 6-digit pickup hash + 5-attempt lockout, and atomic handover. |
| Demo Mode (`DEMO_MODE=true`) | **Simulated personas** | Uses `Bearer demo-<persona>` tokens (`alice`, `bob`, `cara`, `sam`, `ada`, `dan`, `pending`) and fictional NIAT × CDU Hyderabad seed data. Rejected at startup when `ENV=production`. |
| Web Frontend (`apps/web`) | **Implemented (React + Vite)** | Connects to FastAPI when available and includes an explicit offline browser demo fallback when `VITE_DEMO_MODE=true`; supports Supabase Auth when `VITE_SUPABASE_*` vars are configured. |
| Supabase SQL & RLS (`supabase/migrations/`) | **Authored SQL, unexecuted locally** | `0001`–`0007` target a live Supabase/PostgreSQL database and must be validated via `supabase db reset` / `supabase db push` + negative RLS tests before production use. `services/api` refuses startup if `DATABASE_URL` is set until a Postgres adapter is wired. |
| Matching & AI Worker (`services/worker`) | **Deterministic baseline + OpenAI-compatible adapter** | Baseline mode scores category, token overlap, location, and time proximity without external keys; live extraction/embeddings run only when `AI_PROVIDER` and `AI_API_KEY` are configured. Never auto-approves ownership. |
| Notifications | **Local inbox (`local_inbox`)** | Writes outbox and recipient-scoped notifications inside transactions; external email delivery is disabled unless `EMAIL_PROVIDER` and `EMAIL_API_KEY` are configured. |

## Environment Configuration

Copy [`.env.example`](.env.example) to `.env` for backend/worker configuration and [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env` for Vite browser variables. Never prefix server secrets (`SUPABASE_JWT_SECRET`, `DATABASE_URL`, `AI_API_KEY`, `EMAIL_API_KEY`) with `VITE_`.

## Exact Local Run Commands (Windows PowerShell)

### 1. API Service (`services/api`)

```powershell
# Optional: install/update dependencies
services\api\.venv\Scripts\python.exe -m pip install -r services\api\requirements.txt

# Start FastAPI on http://127.0.0.1:8000 in Demo Mode
$env:ENV = "development"
$env:DEMO_MODE = "true"
$env:ALLOWED_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
services\api\.venv\Scripts\uvicorn.exe services.api.app.main:app --host 127.0.0.1 --port 8000
```

### 2. Worker & Retrieval Evaluation (`services/worker`)

```powershell
# Optional: install/update worker dependencies
services\worker\.venv\Scripts\python.exe -m pip install -r services\worker\requirements.txt

# Run the deterministic retrieval benchmark against the fictional evaluation dataset
Push-Location services\worker
.\.venv\Scripts\python.exe -m app.eval_retrieval --json
Pop-Location
```

### 3. Web Frontend (`apps/web`)

```powershell
Push-Location apps\web
npm install
# Dev server at http://localhost:5173 (proxies /api -> http://localhost:8000)
npm run dev
# Production bundle output to apps/web/dist/
npm run build
Pop-Location
```

### 4. Test Suites (`pytest`, `vitest`, `playwright`)

```powershell
# API acceptance, security boundary, and concurrency tests (pytest)
services\api\.venv\Scripts\python.exe -m pytest tests\api -v

# Worker matching, graph, adapter, and retry tests (pytest — run from repo root)
services\worker\.venv\Scripts\python.exe -m pytest tests\worker -v

# Frontend unit & component tests (vitest)
Push-Location apps\web
npm test
Pop-Location

# End-to-end browser acceptance tests (playwright — requires built apps/web/dist)
Push-Location apps\web
npm run build
Pop-Location
Push-Location tests\e2e
npm install
npm run test:e2e
Pop-Location
```

## Supabase Setup Guide (Auth + SQL Migrations + Storage)

Detailed SQL notes and the operator admin-bootstrap procedure live in [`supabase/README.md`](supabase/README.md).

1. **Create a Supabase Project** and ensure the `pgcrypto` and `vector` (`pgvector`) extensions are available (enabled by `0001_schemas_identity.sql`).
2. **Configure Supabase Auth**:
   - In **Authentication → Providers → Email**, enable Email/Password sign-in and **Confirm email** (the API verifies `email_confirmed_at` and rejects unverified or anonymous sessions).
   - Under **Authentication → URL Configuration**, add your local (`http://localhost:5173`) and deployed Vercel (`https://<your-app>.vercel.app`) URLs to **Redirect URLs**.
   - Collect the project credentials:
     - Browser-safe: `VITE_SUPABASE_URL` (`https://<project-ref>.supabase.co`) and `VITE_SUPABASE_PUBLISHABLE_KEY` (anon/publishable key).
     - Server-only: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWT_ISSUER` (`https://<project-ref>.supabase.co/auth/v1`), and `SUPABASE_JWT_SECRET` (for HS256 projects, or rely on JWKS ES256/RS256 verification).
3. **Apply SQL Migrations (`0001`–`0006`)**:
   - Run `supabase/migrations/0001_schemas_identity.sql` through `supabase/migrations/0006_rls_storage_procedures.sql` in exact numerical order (`supabase db push` or Supabase SQL Editor).
   - Only in local/staging demo environments, optionally run `supabase/migrations/0007_seed_demo.sql` (never in production).
   - Bootstrap your first campus and campus admin using the operator SQL snippet in [`supabase/README.md`](supabase/README.md).
4. **Verify Storage Buckets & Policies**:
   - Migration `0006_rls_storage_procedures.sql` provisions three **private** buckets (`report-originals`, `report-previews`, `claim-evidence`) with a 5 MB file limit, MIME restrictions, and metadata-authorised `storage.objects` `SELECT` policies.
   - Direct client uploads/overwrites on `storage.objects` are denied; files enter via server-bound upload intents and are read via short-lived signed URLs.

## Vercel Deployment Guide (`apps/web`)

Deploy the React frontend to Vercel and host `services/api` + `services/worker` separately on a Python-capable platform (such as Render, Railway, Fly.io, or Cloud Run) over HTTPS:

1. **Import Repository in Vercel** and set **Root Directory** to `apps/web`.
2. **Build & Output Settings**:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - SPA routing fallback (`/(.*) -> /index.html`) is already configured in [`apps/web/vercel.json`](apps/web/vercel.json).
3. **Configure Vercel Environment Variables** (browser-safe `VITE_*` only):
   - `VITE_SUPABASE_URL` = `https://<project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = `<your-supabase-publishable-key>`
   - `VITE_API_BASE_URL` = `https://<your-python-api-host>/api/v1`
   - `VITE_DEMO_MODE` = `false`
4. **Link CORS on the Python API Host**:
   - On `services/api`, set:
     - `ENV=production`
     - `DEMO_MODE=false` (startup fails if `DEMO_MODE=true` when `ENV=production`)
     - `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app` (comma-separated exact HTTPS origins; wildcard `*` and HTTP non-localhost origins are rejected at startup)
     - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWT_ISSUER`, and (if HS256) `SUPABASE_JWT_SECRET`.
   - Deploy `services/worker` as a separate background process alongside the API (never rely on in-request tasks for durable processing).
