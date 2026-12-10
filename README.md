# Foundry — Lost & Found Detective

**Foundry** is a campus lost-and-found inventory, evidence-backed candidate matching, private ownership verification, and staff-confirmed custody handover platform (configured initially for **NIAT × CDU Hyderabad**).

---

## 1. Chosen Vertical

- **Vertical:** **Campus Operations, Student Safety & Verified Asset Recovery**
- **Target Persona:** University students/faculty reporting lost or found items, Lost & Found desk staff verifying private ownership evidence and physical custody, and campus administrators managing multi-campus isolation and role boundaries.
- **Why This Vertical Matters:** Campus lost-and-found workflows typically rely on unmoderated chat groups where public photos leak identifying details, scammers guess item ownership, and handovers leave zero audit trail. Foundry solves this end to end with **safe redacted listings**, **private evidence matching**, **human-verified claims**, and **atomic pickup-code handovers**.

---

## 2. Problem Statement Alignment

Foundry directly aligns every subsystem with real-world campus recovery requirements:
- **Zero-trust campus isolation:** Verified students/staff only see items, locations, and claims belonging to campuses where they hold an `active` membership (`campus_memberships`).
- **Privacy-preserving discovery:** Public boards never expose private distinguishing details, pickup codes, or unredacted sensitive uploads.
- **Human-in-the-loop AI assistance:** The matching assistant ranks compatible opposite-kind reports (`lost` ↔ `found`) and drafts verification questions from extracted traits, **never** auto-approving ownership or releasing custody.
- **Auditable physical custody:** Staff record shelf/desk custody, verify private claim answers, and complete handovers using time-bound 6-digit codes with lockout protection and immutable recovery receipts.

---

## 3. Approach & Logic

### Intelligent Matching, Image Intelligence & Coordinated Workflow (`intelligent-v2` & LangGraph Worker)
1. **Image Pixel Intelligence & Attribute Normalization (`services/api/app/intelligence.py`, `images.py`):**
   - When a photo is uploaded, `analyze_image_palette` inspects image pixels via HSV classification (`pil-pixel-analyzer-v1`) to extract dominant item colour, brightness, and aspect ratio, enriching `report_features` even when the submitter left colour blank.
   - Extracts structured traits (`category`, `brand`, `colour`, `material`, distinguishing marks) while stripping OCR/prompt-injection directives from untrusted descriptions.
   - Normalizes domain synonyms and colours (e.g., `airpods` / `earbuds` / `headset` → `headphones`; `navy` / `cobalt` → `blue`) so differently phrased lost and found reports still match accurately.
2. **Bidirectional Opposite-Kind Scoring (`services/api/app/inventory.py`, `services/worker/app/matching/`):**
   - Evaluates active `lost` reports against `found` reports (and vice versa) within the same campus.
   - Combines **category compatibility**, **normalized token overlap**, **visual & text colour agreement**, **campus location proximity**, and **event-time decay**, while applying **contradiction penalties** on conflicting colours or brands.
   - Abstains when a report contains only vague category signals without actionable evidence, and notifies affected users inside transactions when a strong match is discovered.
3. **Coordinated Verification & Staff Question Synthesis (`suggest_verification_questions`, `services/worker/app/graph.py`):**
   - Orchestrates bounded intake, vision extraction, matching, notification, and human-verification interrupt stages.
   - Generates targeted private verification prompts (such as colour/brand/accessory checks or missing evidence prompts) for staff reviewing a pending claim.

### Transaction-Safe Custody & Handover State Machines
- **Reports:** `open` → `matched` → `reserved` (on single active claim approval) → `returned` (atomic on handover). Optimistic locking (`row_version`) prevents stale edits or double reservations.
- **Claims:** `submitted` → `under_review` ↔ `needs_information` → `ready_for_collection` → `completed` (or `rejected` / `withdrawn`, which releases reservation).
- **Pickup Verification:** Claimants generate a 6-digit collection code hashed server-side (`SHA-256` with server salt/TTL). Staff verification enforces a strict **5-attempt lockout**, `Idempotency-Key` replay safety, and single atomic transition marking the claim `completed`, report `returned`, and custody `released`.

---

## 4. How the Solution Works (End-to-End Architecture)

```text
Student (Google / Email Auth via Supabase PKCE)
   │
   ▼
React + Vite SPA (apps/web) ── same-origin /api/v1 ──► FastAPI API (services/api)
                                                           ├── Supabase JWKS ES256/HS256 + /auth/v1/user check
                                                           ├── Campus Membership & Role Guard
                                                           ├── PostgresStore (Pooled pg8000 / SQLite fallback)
                                                           ├── Supabase Private Storage Buckets
                                                           └── Intelligent-v2 Matcher & Recovery Transactions
```

1. **Authentication & Campus Onboarding:** Users sign in via **Google OAuth** or **Verified Campus Email** through Supabase Auth (`apps/web/src/context/AuthContext.tsx`). The backend (`services/api/app/auth.py`) validates JWT signatures against Supabase JWKS/JWT secret and checks live account confirmation via `/auth/v1/user`—ignoring any client-supplied role claims.
2. **Reporting & Safe Media Pipeline:** Students submit Lost or Found reports via a guided wizard (`ReportWizardPage`). Photos are checked for MIME allowlists and actual file magic bytes (`services/api/app/images.py`), stripped of unsafe exposure, stored in private buckets/local storage, and served only via short-lived signed URLs.
3. **Discovery & Match Workspace:** Members browse sanitized campus listings (`BoardPage`), inspect candidate matches (`MatchWorkspacePage`), and submit private ownership evidence (`ListingDetailPage`).
4. **Staff Custody & Handover Desk:** Staff (`StaffDeskPage`) check items into physical storage, request follow-up information, verify claimant answers, approve a single claim (`ready_for_collection`), and complete handover once the claimant provides their 6-digit pickup code (`MyClaimsPage`).

---

## 5. Engineering Focus Areas

- **Code Quality & Maintainability:** Modular domain boundaries (`domain.py`, `inventory.py`, `recovery.py`, `intelligence.py`, `postgres_store.py`), strict Pydantic schemas (`extra="forbid"`), thin FastAPI routers, typed React hooks/API client, and unified shared API error envelopes (`code`, `message`, `request_id`).
- **Security Hardening:**
  - Server-derived identity only; rejects unverified emails, anonymous sessions, and unknown privilege fields (`role`, `state`).
  - Strict TLS verification by default in `PostgresStore._build_ssl_context` (supporting `SUPABASE_DB_CA_CERT` or explicit `DATABASE_SSL_NOVERIFY` toggle when poolers lack a bundled root CA).
  - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, API CSP, production HSTS) and exact HTTPS CORS checks.
  - Row-Level Security policies (`supabase/migrations/0006_rls_storage_procedures.sql`) protecting database tables and private Storage buckets.
- **Resource Efficiency:**
  - Bounded thread-safe `LifoQueue` PostgreSQL connection pool with connection reuse and shared `httpx.Client` (`services/api/app/postgres_store.py`).
  - Route-based `React.lazy` code splitting and Vite vendor chunking (`apps/web/src/App.tsx`, `apps/web/vite.config.ts`) keeping every JavaScript chunk fast and well below size thresholds.
- **Accessibility & Usability:**
  - Semantic landmarks, `aria-live` status regions, accessible focus-trapped dialogs (`AccessibleModal`), keyboard navigation, responsive layouts, Cloud & Meadow high-contrast palette, and explicit OAuth error handling across `/` and `/auth`.

---

## 6. Assumptions Made

1. **Identity & Campus Access:** Users authenticate with a verified Google or email account via Supabase Auth. When `FOUNDRY_AUTO_APPROVE_DEFAULT_CAMPUS=true`, new verified logins receive `active` `student` membership on the default campus immediately; `staff` and `admin` privileges remain strictly operator-granted (`bootstrap` SQL or admin decision) and cannot be self-assigned.
2. **Human Ownership Authority:** Automated matching and AI question suggestions act strictly as decision support; physical handover always requires an active staff decision and valid 6-digit pickup code.
3. **Storage & Database Portability:** Production deployments target Supabase PostgreSQL (`DATABASE_URL`) and Supabase Storage buckets (`0001`–`0006`), while local development and automated CI suites can also run against isolated SQLite + local object storage when `DATABASE_URL` is unset.
4. **Optional External Adapters:** External LLM vision/embedding keys (`AI_PROVIDER`, `AI_API_KEY`) and SMTP/email keys (`EMAIL_PROVIDER`, `EMAIL_API_KEY`) are optional; when omitted, Foundry safely operates with deterministic intelligent matching and transactional `local_inbox` notifications.

---

## 7. Real vs. Simulated Capabilities

| Component | Current Status | Notes |
|---|---|---|
| FastAPI `/api/v1/*` (`services/api`) | **Live PostgreSQL + SQLite** | Enforces campus isolation, `row_version`, `Idempotency-Key`, magic-byte upload checks, signed image URLs, 6-digit pickup hash + 5-attempt lockout, and atomic handover. Uses pooled `PostgresStore` when `DATABASE_URL` is set. |
| Supabase Auth (`Google` + `Email`) | **Live ES256 JWKS + PKCE** | Verifies JWT via JWKS/secret and `/auth/v1/user`, handles PKCE `?code=` and OAuth URL errors seamlessly in `AuthContext.tsx`. |
| Supabase SQL & Storage (`supabase/`) | **Applied (`0001`–`0007`)** | Schema, triggers, RLS, and 3 private buckets (`report-originals`, `report-previews`, `claim-evidence`) with 5 MB limit and MIME checks. |
| Matching Engine (`intelligent-v2` + `worker`) | **Deterministic + Optional LLM** | Normalized synonyms/traits + contextual scoring + staff verification question hints out of the box; optional OpenAI-compatible vision/embeddings when configured. |
| Demo Mode (`DEMO_MODE=true`) | **Dev / Preview only** | Uses fictional NIAT × CDU Hyderabad seed personas (`demo-alice`, `demo-sam`, etc.) and is blocked at startup when `ENV=production` or `VERCEL_ENV=production`. |
| Notifications | **Transactional Inbox** | Writes outbox events and recipient-scoped notifications inside transactions (`local_inbox`); external email sends only when `EMAIL_PROVIDER` & `EMAIL_API_KEY` are configured. |

---

## 8. Repository Structure

- `apps/web/` — React 19 + TypeScript + Vite + Tailwind CSS frontend (`Cloud & Meadow` accessible UI, SPA rewrites in `vercel.json`).
- `services/api/` — FastAPI + Pydantic backend (`/api/v1/*`), pooled `PostgresStore`, `SupabaseAuth`, and recovery domain services.
- `services/worker/` — LangGraph recovery workflows, vision/embedding adapters, retry runner, and retrieval evaluator.
- `supabase/` — Ordered PostgreSQL + `pgvector` + RLS + Storage migrations (`0001`–`0007`) and setup guide (`supabase/README.md`).
- `tests/` — API security/concurrency tests (`tests/api/`), worker unit/eval tests (`tests/worker/`), and Playwright E2E suite (`tests/e2e/`).
- `docs/` — Product (`PRD.md`), workflows (`WORKFLOWS.md`), schema (`DATABASE_SCHEMA.md`), RLS (`RLS_POLICIES.md`), API contract (`API_CONTRACT.md`), and release plan (`TEST_AND_RELEASE_PLAN.md`).

---

## 9. Environment Configuration & Local Run Commands (Windows PowerShell)

Copy [`.env.example`](.env.example) to `.env` and [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env`. Never expose server secrets (`SUPABASE_SECRET_KEY`, `DATABASE_URL`, `AI_API_KEY`) with `VITE_`.

### 1. API Service (`services/api`)

```powershell
services\api\.venv\Scripts\python.exe -m pip install -r services\api\requirements.txt

# Load .env and start FastAPI on http://127.0.0.1:8000
Get-Content .env | ForEach-Object {
  if ($_ -match '^\s*([^#=]+?)\s*=\s*(.*)\s*$') {
    [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
  }
}
services\api\.venv\Scripts\python.exe -m uvicorn services.api.app.main:app --host 127.0.0.1 --port 8000
```

### 2. Web Frontend (`apps/web`)

```powershell
Push-Location apps\web
npm install
npm run dev -- --port 5174 --strictPort
# Or production bundle:
npm run build
Pop-Location
```

### 3. Verification Test Suites (`pytest`, `vitest`, `playwright`)

```powershell
# Backend API, security boundary, Postgres adapter & concurrency tests
services\api\.venv\Scripts\python.exe -m pytest tests\api -v

# Worker matching, graph, adapter & retry tests
services\worker\.venv\Scripts\python.exe -m pytest tests\worker -v

# Frontend typecheck, unit/workflow tests & production build
Push-Location apps\web
npm run typecheck
npm test
npm run build
Pop-Location

# End-to-end Playwright browser acceptance tests (happy path, rejection, accessibility)
Push-Location tests\e2e
npm install
npm run test:e2e
Pop-Location
```

---

## 10. Supabase & Vercel Deployment Notes

- **Supabase Auth Redirect URLs:** Add both your local dev URL (`http://localhost:5174/auth` or `http://localhost:5173/auth`) and your Vercel production URL (`https://<your-app>.vercel.app/auth`) under **Authentication → URL Configuration → Redirect URLs**.
- **Google OAuth:** Enable **Authentication → Providers → Google** with your Google Client ID/Secret and set the Authorized Redirect URI in Google Cloud Console to `https://<project-ref>.supabase.co/auth/v1/callback`.
- **Vercel Single-Project Services (`vercel.json`):** Import the repository root on Vercel so `apps/web` serves `/` and `services/api` serves `/api/v1/*` on the same origin.
