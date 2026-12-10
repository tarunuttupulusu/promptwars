# Foundry Supabase Migrations

> [!IMPORTANT]
> These SQL migrations (`0001_schemas_identity.sql` through `0007_seed_demo.sql`) were authored against `docs/DATABASE_SCHEMA.md` and `docs/RLS_POLICIES.md` and **have not been executed against a live Supabase or PostgreSQL instance in this local workspace**. They **must be validated on a clean target Supabase/PostgreSQL database** (including direct RLS negative tests with non-privileged JWT sessions) before any production use.
>
> Currently, `services/api` runs against a local SQLite store (`services/api/app/store.py`) when `DATABASE_URL` is unset, and explicitly refuses to start if `DATABASE_URL` is set until a PostgreSQL runtime adapter is implemented.

## Ordered Migration Sequence

Apply `0001` through `0006` in order for every environment. Apply `0007` **only** in local/staging demo environments.

1. `0001_schemas_identity.sql` — Enables `pgcrypto` and `vector` in `extensions`, creates restricted `private` schema, `private.set_updated_at()`, `campuses`, `locations` (`UNIQUE(campus_id, name)`, `UNIQUE(id, campus_id)`), `profiles` (FK to `auth.users`, no editable role column), `campus_memberships`, and append-only `membership_events`.
2. `0002_reports_listings_images.sql` — Creates `reports`, `report_images`, `private.upload_intents`, `report_listings` (safe campus projection with zero private clues/raw keys/serials), and `private.report_features` (`vector(1536)`).
3. `0003_matches_claims_evidence.sql` — Creates `matches`, `claims`, circular `reports.reserved_claim_id` FK, partial unique indexes (one active claim per claimant+found item; at most one approved/ready claim per lost or found report), pair-integrity triggers (`validate_match_pair`, `validate_claim_pair`), `private_evidence` (XOR parent check), and `verification_questions`.
4. `0004_custody_sessions_handovers.sql` — Creates `custody_events` (with found-report validation trigger), `private.pickup_sessions` (salted `token_hash` + `token_salt`, never plaintext codes, no `now()` in partial index), `handovers` (unique claim/found/lost/session/`idempotency_key`), and `private.idempotency_keys`.
5. `0005_jobs_outbox_audit_flags.sql` — Creates `private.workflow_jobs`, `private.outbox_events`, `notifications`, append-only `audit_events`, `listing_flags`, and documented operational/RLS indexes.
6. `0006_rls_storage_procedures.sql` — Attaches append-only triggers, creates non-recursive `SECURITY DEFINER` helpers (`private.is_active_member`, `private.is_campus_staff`, `private.is_campus_admin`) with `SET search_path = ''`, enables RLS + strict grants/policies on all `public` and `private` tables, provisions private Storage buckets (`report-originals`, `report-previews`, `claim-evidence`) + `storage.objects` policies, and defines narrow transactional procedures (`approve_claim_tx`, `complete_handover_tx`, `reverse_approval_tx`, `decide_membership_tx`).
7. `0007_seed_demo.sql` — **NON-PRODUCTION DEMO SEED ONLY**: Fictional `NIAT × CDU Hyderabad` and `Fictional Campus B` campuses, locations/collection points, demo users (`@foundry.invalid`), and sample published listings.

## Applying Migrations to a Supabase Project

### Option A: Supabase CLI (Recommended)

```bash
# 1. Local disposable Supabase stack (runs 0001..0007 if placed/linked in supabase/migrations)
supabase start
supabase db reset

# 2. Remote Supabase project (production/staging):
#    Move or omit 0007_seed_demo.sql before pushing to production!
supabase link --project-ref <your-project-ref>
supabase db push
```

### Option B: Supabase SQL Editor (Manual Ordered Execution)

1. Open **SQL Editor** in your Supabase project dashboard.
2. Execute `0001_schemas_identity.sql` through `0006_rls_storage_procedures.sql` **one file at a time in exact numerical order**.
3. For demo/staging only, execute `0007_seed_demo.sql`. **Do not run `0007_seed_demo.sql` in production.**

## Bootstrapping the First Campus Admin

Campus roles (`student`, `staff`, `admin`) live exclusively in `public.campus_memberships` and cannot be self-assigned from the client. Bootstrap the first campus and campus admin using an operator SQL session (`postgres` role in Supabase SQL Editor):

1. Have the designated operator sign up through Supabase Auth and confirm their email address, then copy their `id` from **Authentication → Users** (or `SELECT id, email FROM auth.users;`).
2. Create the campus and initial locations if not already seeded:

```sql
INSERT INTO public.campuses (name, timezone, active)
VALUES ('NIAT × CDU Hyderabad', 'Asia/Kolkata', true)
RETURNING id;

-- Replace <campus-uuid> with the returned campus id
INSERT INTO public.locations (campus_id, name, aliases, is_collection_point)
VALUES
    ('<campus-uuid>'::uuid, 'Collection Desk', ARRAY['Security Desk', 'Lost & Found Desk'], true),
    ('<campus-uuid>'::uuid, 'Library', ARRAY['Central Library'], false);
```

3. Create the admin's `profiles` row, active `admin` membership, and initial `membership_events` audit entry in one transaction:

```sql
BEGIN;

INSERT INTO public.profiles (user_id, display_name, department)
VALUES ('<admin-user-uuid>'::uuid, 'Campus Administrator', 'Student Affairs')
ON CONFLICT (user_id) DO NOTHING;

WITH inserted_membership AS (
    INSERT INTO public.campus_memberships (user_id, campus_id, role, state, approved_by)
    VALUES ('<admin-user-uuid>'::uuid, '<campus-uuid>'::uuid, 'admin', 'active', '<admin-user-uuid>'::uuid)
    RETURNING id, role, state
)
INSERT INTO public.membership_events (
    membership_id, actor_id, previous_role, previous_state, next_role, next_state, reason
)
SELECT id, '<admin-user-uuid>'::uuid, 'student', 'pending', role, state, 'Initial operator bootstrap'
FROM inserted_membership;

COMMIT;
```

Once active, this campus admin can approve pending student requests and promote staff via `public.decide_membership_tx(...)` (which enforces campus scoping and prevents removing the last active campus admin).

## Required Post-Migration Validation

Before declaring a Supabase deployment ready:

- Run negative RLS checks as `authenticated` (not `service_role` or `postgres`) using `SET LOCAL ROLE authenticated` and `request.jwt.claims`:
  - Anonymous user cannot read any `public.*` or `private.*` table.
  - Campus B user cannot read Campus A `locations`, `reports`, `report_listings`, `claims`, or `storage.objects`.
  - Student cannot read another student's `reports`, `private_evidence`, or `claims.internal_reason`.
  - Finder cannot read claimant `private_evidence` or `claim-evidence` Storage objects.
  - Student calling `approve_claim_tx`, `complete_handover_tx`, `reverse_approval_tx`, or `decide_membership_tx` receives `42501` (`FORBIDDEN`).
  - Revoked member loses all campus read access immediately.
