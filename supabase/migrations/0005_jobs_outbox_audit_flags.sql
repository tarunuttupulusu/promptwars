-- 0005_jobs_outbox_audit_flags.sql
-- Milestones M5 & M6: Durable workflow jobs, outbox events, recipient notifications,
-- append-only audit log, moderation listing flags, and documented operational indexes.

-- Durable worker job queue (private schema; exposed to admins only through safe aggregate counts)
CREATE TABLE IF NOT EXISTS private.workflow_jobs (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    report_id uuid REFERENCES public.reports(id) ON DELETE CASCADE,
    claim_id uuid REFERENCES public.claims(id) ON DELETE CASCADE,
    kind text NOT NULL,
    source_version bigint NOT NULL CHECK (source_version >= 1),
    state text NOT NULL DEFAULT 'queued'
        CHECK (state IN ('queued', 'running', 'retry_wait', 'succeeded', 'failed')),
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    available_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    lease_until timestamptz,
    error_code text,
    dedupe_key text NOT NULL UNIQUE,
    graph_thread_id text,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CHECK (report_id IS NOT NULL OR claim_id IS NOT NULL)
);

CREATE TRIGGER trg_workflow_jobs_updated_at
    BEFORE UPDATE ON private.workflow_jobs
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Outbox events (private schema; transactional fan-out without leaking sensitive data)
CREATE TABLE IF NOT EXISTS private.outbox_events (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    aggregate_type text NOT NULL,
    aggregate_id uuid NOT NULL,
    event_type text NOT NULL,
    safe_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    dedupe_key text NOT NULL UNIQUE,
    delivered_at timestamptz,
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    next_attempt_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TRIGGER trg_outbox_events_updated_at
    BEFORE UPDATE ON private.outbox_events
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Recipient-scoped inbox notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    recipient_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    event_id uuid NOT NULL REFERENCES private.outbox_events(id),
    type text NOT NULL,
    safe_title text NOT NULL,
    safe_body text NOT NULL,
    target_type text NOT NULL,
    target_id uuid NOT NULL,
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    UNIQUE (recipient_id, event_id, type)
);

CREATE TRIGGER trg_notifications_updated_at
    BEFORE UPDATE ON public.notifications
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Append-only audit events (never cascade-deleted)
CREATE TABLE IF NOT EXISTS public.audit_events (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    actor_id uuid REFERENCES public.profiles(user_id),
    actor_type text NOT NULL DEFAULT 'user' CHECK (actor_type IN ('user', 'staff', 'admin', 'worker', 'system')),
    action text NOT NULL,
    target_type text NOT NULL,
    target_id uuid NOT NULL,
    safe_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    request_id text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

-- Moderation flags filed by active campus members
CREATE TABLE IF NOT EXISTS public.listing_flags (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    reporter_id uuid NOT NULL REFERENCES public.profiles(user_id),
    reason text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(reason)) BETWEEN 1 AND 2000),
    state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'resolved')),
    reviewed_by uuid REFERENCES public.profiles(user_id),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TRIGGER trg_listing_flags_updated_at
    BEFORE UPDATE ON public.listing_flags
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- =============================================================================
-- Documented indexes (docs/DATABASE_SCHEMA.md) & RLS/FK lookup indexes
-- Note: pgvector HNSW/IVFFlat index should be added only after validating
-- dimensions, metric, and retrieval workload in production.
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_reports_scope
    ON public.reports (campus_id, kind, state, event_start);
CREATE INDEX IF NOT EXISTS idx_reports_owner
    ON public.reports (reporter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_scope
    ON public.report_listings (campus_id, publication_state, category, event_date DESC);
CREATE INDEX IF NOT EXISTS idx_memberships_lookup
    ON public.campus_memberships (user_id, campus_id, state);
CREATE INDEX IF NOT EXISTS idx_claims_scope
    ON public.claims (campus_id, state, created_at);
CREATE INDEX IF NOT EXISTS idx_claims_claimant
    ON public.claims (claimant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_inbox
    ON public.notifications (recipient_id, read_at, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflow_jobs_poll
    ON private.workflow_jobs (state, available_at);
CREATE INDEX IF NOT EXISTS idx_outbox_pending
    ON private.outbox_events (next_attempt_at)
    WHERE delivered_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_audit_campus
    ON public.audit_events (campus_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_custody_latest
    ON public.custody_events (found_report_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_images_report
    ON public.report_images (report_id);
CREATE INDEX IF NOT EXISTS idx_private_evidence_report
    ON public.private_evidence (report_id)
    WHERE report_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_private_evidence_claim
    ON public.private_evidence (claim_id)
    WHERE claim_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_verification_questions_claim
    ON public.verification_questions (claim_id);
CREATE INDEX IF NOT EXISTS idx_listing_flags_report
    ON public.listing_flags (report_id, state);
