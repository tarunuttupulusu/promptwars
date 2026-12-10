-- 0004_custody_sessions_handovers.sql
-- Milestone M4: Staff custody ledger, private pickup sessions, handovers, and API idempotency records.

-- Append-only physical custody events for found items
CREATE TABLE IF NOT EXISTS public.custody_events (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    found_report_id uuid NOT NULL REFERENCES public.reports(id),
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    staff_id uuid NOT NULL REFERENCES public.profiles(user_id),
    location_id uuid NOT NULL,
    action text NOT NULL CHECK (action IN ('received', 'moved', 'missing', 'released')),
    note_private text,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    FOREIGN KEY (location_id, campus_id) REFERENCES public.locations(id, campus_id)
);

CREATE OR REPLACE FUNCTION private.validate_custody_report()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_found public.reports%ROWTYPE;
BEGIN
    SELECT * INTO v_found FROM public.reports WHERE id = NEW.found_report_id;
    IF v_found.id IS NULL THEN
        RAISE EXCEPTION 'Invalid found report reference on custody event.' USING ERRCODE = '23503';
    END IF;
    IF v_found.kind <> 'found' THEN
        RAISE EXCEPTION 'Custody events may only reference found reports.' USING ERRCODE = '23514';
    END IF;
    IF v_found.campus_id <> NEW.campus_id THEN
        RAISE EXCEPTION 'Custody event campus must match found report campus.' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_custody_events_validate_report
    BEFORE INSERT ON public.custody_events
    FOR EACH ROW EXECUTE FUNCTION private.validate_custody_report();

-- Private pickup sessions (stored in private schema so token_hash and token_salt are never exposed to clients)
CREATE TABLE IF NOT EXISTS private.pickup_sessions (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    claim_id uuid NOT NULL REFERENCES public.claims(id),
    token_hash bytea NOT NULL,
    token_salt bytea NOT NULL,
    expires_at timestamptz NOT NULL,
    failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 5),
    revoked_at timestamptz,
    consumed_at timestamptz,
    issued_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

-- At most one active unrevoked, unconsumed session per claim (never use volatile now() in predicate)
CREATE UNIQUE INDEX IF NOT EXISTS uq_pickup_sessions_active_claim
    ON private.pickup_sessions (claim_id)
    WHERE revoked_at IS NULL AND consumed_at IS NULL;

-- Atomic handover receipts (unique per claim, found report, lost report, session, and idempotency key)
CREATE TABLE IF NOT EXISTS public.handovers (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    claim_id uuid NOT NULL UNIQUE REFERENCES public.claims(id),
    found_report_id uuid NOT NULL UNIQUE REFERENCES public.reports(id),
    lost_report_id uuid NOT NULL UNIQUE REFERENCES public.reports(id),
    pickup_session_id uuid NOT NULL UNIQUE REFERENCES private.pickup_sessions(id),
    staff_id uuid NOT NULL REFERENCES public.profiles(user_id),
    completed_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    idempotency_key text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TRIGGER trg_handovers_updated_at
    BEFORE UPDATE ON public.handovers
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Server-side idempotency ledger bound to actor, method, resource, and request payload digest
CREATE TABLE IF NOT EXISTS private.idempotency_keys (
    actor_id uuid NOT NULL REFERENCES public.profiles(user_id),
    method text NOT NULL,
    resource text NOT NULL,
    key text NOT NULL,
    fingerprint text NOT NULL,
    status integer NOT NULL,
    response jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    PRIMARY KEY (actor_id, method, resource, key)
);
