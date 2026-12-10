# Foundry developer-agent guide
Applies to this project when copied into its root. This is a repository implementation guide, not a runtime AI prompt or reusable skill package.

## Mission
Build the Lost & Found Detective specified by this documentation pack. Produce working, tested increments and accurately describe actual capabilities. Read README, PRD, WORKFLOWS, DATABASE_SCHEMA and RLS_POLICIES before changing architecture.

## Ground rules
- Inspect the repository and preserve established conventions unless they conflict with required behaviour.
- Distinguish current demo from target implementation. Never relabel deterministic demo matching as live AI.
- Use authenticated server-derived identity. Never trust user-supplied role, owner or campus access.
- Keep secrets, pickup codes and private evidence out of browser bundles and ordinary logs.
- An AI suggestion never approves ownership. Only a validated staff decision and handover transaction can return an item.
- Use fictional seed data; do not send real notifications during tests.
- Do not add device tracking, facial recognition, CCTV or other out-of-scope features.
- No special multi-agent delegation is required; implement with the available development workflow.

## Read/implementation order
1. Map repository state to requirements and record gaps.
2. Create migrations, identity/membership boundaries and access tests.
3. Deliver report creation, safe listings and private uploads.
4. Add baseline matching, claims and staff review.
5. Implement transaction-safe custody and handover.
6. Add vision/embeddings and durable graph jobs.
7. Add inbox/delivery retries, responsive polish and release checks.
Do not build an elaborate AI pipeline before the report-to-return path works.

## Coding conventions
Use typed request/response schemas, explicit enums/states and allowlisted updates. Keep routers thin; business invariants belong in domain services/transactions. Shared API errors use code, safe message and request_id. Parameterize queries. Reject unknown sensitive fields. Use expected versions and idempotency for state changes. Never perform migrations silently against production.
Keep dependency lockfiles and .env.example current. No placeholder action should appear functional. Disable unimplemented actions with an honest explanation, or complete them.

## Documentation maintenance
Any field or state change updates DATABASE_SCHEMA, WORKFLOWS and API_CONTRACT together. Permission changes update RLS_POLICIES and negative tests. Record model/scoring versions and changed weights. Do not mark checkboxes complete without corresponding implementation/test evidence.

## Verification required
Run relevant unit/integration tests for business rules, direct database access tests for RLS, and a browser happy path plus rejection path. Test race conditions and repeated handover requests. Read actual tool output before claiming success. If services are unavailable, report exactly which tests were blocked and use local/demo checks where valid.

## Completion report
List implemented pages/endpoints, migration status, real versus simulated integrations, tests run and results, remaining credentials and exact run commands. A document, mockup or untested SQL file is not a production system. Never claim security audit completion from basic automated tests.

## Starting instruction
Implement the first incomplete milestone, complete its acceptance tests and continue through the pack. Make ordinary reversible implementation choices independently. Ask only for genuinely missing product decisions or credentials that block production integration; continue useful demo work meanwhile.
