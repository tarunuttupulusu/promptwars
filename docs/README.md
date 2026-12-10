# Foundry — implementation documentation pack
Version 1.0 · 10 December 2026 · Initial campus: NIAT × CDU Hyderabad

## What this pack is
An implementation specification for the full Lost & Found Detective application. These documents describe the target system; they do not certify that it is already deployed. The existing demonstration uses browser storage, deterministic matching and simulated review/notifications. Real authentication, database, AI providers and permissions remain implementation work.

## Read in this order
| File | Purpose |
|---|---|
| [PRD.md](PRD.md) | Product scope, personas, requirements and acceptance criteria |
| [WORKFLOWS.md](WORKFLOWS.md) | Complete user journeys, branches and state transitions |
| [TECH_STACK.md](TECH_STACK.md) | Components, runtime boundaries, configuration and deployment |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | Logical tables, fields, constraints and transaction design |
| [RLS_POLICIES.md](RLS_POLICIES.md) | Role/access matrix and database/storage enforcement specification |
| [AGENT_ARCHITECTURE.md](AGENT_ARCHITECTURE.md) | Runtime AI nodes, tools, state, matching and recovery limits |
| [AGENTS.md](AGENTS.md) | Instructions for the coding assistant implementing this project |
| [API_CONTRACT.md](API_CONTRACT.md) | Endpoints, payloads, permissions and error semantics |
| [TEST_AND_RELEASE_PLAN.md](TEST_AND_RELEASE_PLAN.md) | Acceptance tests, evaluation and release gates |

## How to use in Antigravity
Extract this folder into your project. Place AGENTS.md at the project root and the other documents in docs/, updating relative links if moved. Alternatively keep the pack together and explicitly tell the coding agent to read its AGENTS.md.

Paste this instruction:
> Read the entire Foundry documentation pack, starting with README.md, PRD.md and AGENTS.md. Implement the target system in working milestones. Treat DATABASE_SCHEMA.md and RLS_POLICIES.md as specifications requiring tested migrations, not pre-validated SQL. Preserve an honest demo mode when credentials are absent. Finish each milestone with working code, relevant tests and a status update listing actual versus simulated capabilities. Never automatically approve ownership or expose private evidence. Do not claim production readiness until the release gates pass.

## Decisions and consistency
- Campus membership is distinct from profile information. Users cannot self-assign campus access or privileged roles.
- Role values: student, staff, admin. Campus admin powers are campus-scoped, not global.
- Anonymous visitors see welcome content only. Listing visibility means approved members of the same campus, not the public internet.
- Raw reports and private clues are never used as a public listing API. A separate approved listing projection contains only safe fields.
- Report status, claim status and processing status are separate state machines.
- Students submit claims; only staff can approve ownership; only a staff handover transaction can mark a found item returned.
- “Find a device” means report matching, not GPS/IMEI tracking.
- This is a document pack, not runnable backend code or tested SQL migrations.

## Document precedence
For behaviour: PRD and WORKFLOWS. For identity/access: RLS_POLICIES. For field names: DATABASE_SCHEMA. Resolve contradictions explicitly and update affected documents before implementation. Numeric thresholds below are proposed defaults, not benchmark results or legal requirements.
