# Technical architecture and stack
Version 1.0 · Proposed architecture, not a dependency lockfile

## Component choices
| Component | Choice | Responsibility |
|---|---|---|
| Web client | React, TypeScript, Vite | Forms, routing, dashboards and accessible interaction |
| Styling | Tailwind CSS | Shared tokens, responsive composition |
| API | FastAPI, Pydantic | JWT validation, request validation and business actions |
| Database | Supabase PostgreSQL | Relational data, transactions, RLS and outbox |
| Identity | Supabase Auth | Signup, verification, recovery and sessions |
| Files | Supabase private Storage | Raw images, private evidence and approved previews |
| Retrieval | pgvector | Same-model semantic search |
| Workflow | LangGraph in Python worker | Persisted node execution and staff-review pauses |
| Jobs | Postgres workflow_jobs plus outbox workers | Leases, retries, idempotency and delivery |
| AI adapter | Provider-neutral vision and embeddings interfaces | Structured extraction and vectors |
| Tests | pytest and Playwright | Business/access tests and browser journeys |

Select compatible stable versions when implementing and commit lockfiles. Do not assume this document pins current APIs or service pricing.

## Deployment topology
```mermaid
flowchart TD
 W[React web app] -->|Bearer session| A[FastAPI]
 W --> U[Supabase Auth]
 A --> D[Postgres with RLS]
 A --> S[Private Storage]
 D --> J[Worker and LangGraph]
 J --> P[Configured AI provider]
 J --> N[Notification adapter]
```
Deploy frontend to a static host such as Vercel; deploy API and long-running worker to a Python-capable host. Use separate processes for API and jobs. Do not rely on an in-request background task surviving process termination. Use HTTPS and exact allowed web origins. A single repository and one database are enough for the MVP.

## Authentication boundary
Browser obtains a Supabase session. API verifies signature, issuer, audience and expiry against configured project keys; never trust a merely decoded token. Ordinary reads use a user-scoped database client carrying the user's token, preserving RLS. Privileged domain operations use narrowly scoped stored procedures with actor checks. Isolate elevated worker credentials; never use a service-role client as the default for arbitrary student requests.
Vite is a client-rendered app. Supabase SSR cookie helpers are not required unless switching architectures; do not mix cookie and bearer designs accidentally.

## Suggested repository layout
| Path | Contents |
|---|---|
| apps/web/src | routes, components, forms, API client, session handling |
| services/api/app | routers, schemas, authorization, domain services |
| services/worker | job runner, graph, provider adapters |
| supabase/migrations | tables, functions, RLS, grants and storage rules |
| tests | access integration, concurrency and end-to-end fixtures |
| docs | this specification pack |

## Configuration contract
Browser-safe: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_API_BASE_URL, VITE_DEMO_MODE.
Server-only: SUPABASE_URL, SUPABASE_JWT_ISSUER, DATABASE_URL, restricted worker credentials, AI_PROVIDER, AI_API_KEY, VISION_MODEL, EMBEDDING_MODEL, EMBEDDING_DIMENSION, EMAIL_PROVIDER, EMAIL_API_KEY, ALLOWED_ORIGINS, DEMO_MODE.
Names are proposed; the implementation must publish .env.example and validate required configuration at startup. Never prefix secrets with VITE_. Production startup must reject demo role bypasses and seed credentials. Provider calls remain server-side.

## Runtime robustness
Commit report and outbox job atomically. Worker claims jobs using a lease and supports recovery after crashes; dedupe key includes report_id and row_version. Retry transient provider/network failures with jitter, maximum three attempts by default. Validation and authorisation failures are not retried. Old model responses are discarded if report version changed.

## AI interfaces
VisionExtractor.extract(image) → attributes, uncertainties, source references.
TextEmbedder.embed(text) → vector, model_version, dimension.
QuestionGenerator.propose(evidence metadata) → non-leading questions.
No adapter can mutate roles or approve a claim. Keep private verification clues out of generic retrieval text.

## Observability
Record request ID, job ID, durations, result codes and model usage. Do not log raw private evidence, codes, tokens or photos. Measure queue age and failed deliveries. Alerts should indicate stalled jobs and custody inconsistencies. Backups and restoration must be tested before production.

## Sources and scope
Official platform references checked during preparation:
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/storage/security/access-control
- https://supabase.com/docs/guides/ai/vector-columns
- https://docs.langchain.com/oss/python/langgraph/overview
The architecture and defaults above are project design decisions; hosting tiers, limits, costs and exact models need verification at implementation time.
