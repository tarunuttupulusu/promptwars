-- 0006_rls_storage_procedures.sql
-- Milestones M1-M6: Append-only triggers, non-recursive membership helpers,
-- strict RLS policies & grants, private Storage buckets & object policies,
-- and narrow SECURITY DEFINER transactional procedures.

-- =============================================================================
-- 1. Append-only immutability triggers
-- =============================================================================
CREATE OR REPLACE FUNCTION private.forbid_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    RAISE EXCEPTION 'Table %.% is append-only.', TG_TABLE_SCHEMA, TG_TABLE_NAME
        USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER trg_membership_events_immutable
    BEFORE UPDATE OR DELETE ON public.membership_events
    FOR EACH ROW EXECUTE FUNCTION private.forbid_mutation();

CREATE TRIGGER trg_custody_events_immutable
    BEFORE UPDATE OR DELETE ON public.custody_events
    FOR EACH ROW EXECUTE FUNCTION private.forbid_mutation();

CREATE TRIGGER trg_audit_events_immutable
    BEFORE UPDATE OR DELETE ON public.audit_events
    FOR EACH ROW EXECUTE FUNCTION private.forbid_mutation();

-- =============================================================================
-- 2. Non-recursive SECURITY DEFINER membership helpers (fixed search_path = '')
--    Check auth.uid() only; never accept an arbitrary user_id parameter.
-- =============================================================================
CREATE OR REPLACE FUNCTION private.is_active_member(p_campus_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT auth.uid() IS NOT NULL AND EXISTS (
        SELECT 1
          FROM public.campus_memberships m
          JOIN public.campuses c ON c.id = m.campus_id
         WHERE m.user_id = auth.uid()
           AND m.campus_id = p_campus_id
           AND m.state = 'active'
           AND c.active = true
    );
$$;

CREATE OR REPLACE FUNCTION private.is_campus_staff(p_campus_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT auth.uid() IS NOT NULL AND EXISTS (
        SELECT 1
          FROM public.campus_memberships m
          JOIN public.campuses c ON c.id = m.campus_id
         WHERE m.user_id = auth.uid()
           AND m.campus_id = p_campus_id
           AND m.state = 'active'
           AND m.role IN ('staff', 'admin')
           AND c.active = true
    );
$$;

CREATE OR REPLACE FUNCTION private.is_campus_admin(p_campus_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT auth.uid() IS NOT NULL AND EXISTS (
        SELECT 1
          FROM public.campus_memberships m
          JOIN public.campuses c ON c.id = m.campus_id
         WHERE m.user_id = auth.uid()
           AND m.campus_id = p_campus_id
           AND m.state = 'active'
           AND m.role = 'admin'
           AND c.active = true
    );
$$;

-- Allow authenticated callers to resolve RLS policy calls to the 3 helper functions ONLY,
-- while keeping all tables and internal functions in schema private completely inaccessible.
GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_active_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_campus_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_campus_admin(uuid) TO authenticated, service_role;

-- Defense-in-depth: enable RLS on private schema tables with zero client policies
ALTER TABLE private.upload_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.report_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.pickup_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.workflow_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.outbox_events ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 3. Narrow SECURITY DEFINER domain procedures (fixed search_path = '')
-- =============================================================================

-- 3a. Approve claim atomically with sorted UUID locks and conflict-of-interest check
CREATE OR REPLACE FUNCTION public.approve_claim_tx(
    p_claim_id uuid,
    p_expected_version bigint,
    p_safe_message text DEFAULT NULL,
    p_internal_reason text DEFAULT NULL,
    p_request_id text DEFAULT 'sql-rpc'
)
RETURNS public.claims
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor uuid := auth.uid();
    v_claim public.claims%ROWTYPE;
    v_lost public.reports%ROWTYPE;
    v_found public.reports%ROWTYPE;
    v_first_id uuid;
    v_second_id uuid;
    v_in_custody boolean := false;
    v_next_state text;
    v_event_id uuid := pg_catalog.gen_random_uuid();
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
    END IF;

    SELECT * INTO v_claim FROM public.claims WHERE id = p_claim_id FOR UPDATE;
    IF v_claim.id IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    IF NOT private.is_campus_staff(v_claim.campus_id) OR v_claim.claimant_id = v_actor THEN
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    IF v_claim.row_version <> p_expected_version THEN
        RAISE EXCEPTION 'STATE_CONFLICT: stale claim version' USING ERRCODE = '40001';
    END IF;

    IF v_claim.state <> 'under_review' THEN
        RAISE EXCEPTION 'STATE_CONFLICT: claim must be under_review' USING ERRCODE = 'P0001';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.private_evidence WHERE claim_id = v_claim.id) THEN
        RAISE EXCEPTION 'STATE_CONFLICT: claimant evidence required before approval' USING ERRCODE = 'P0001';
    END IF;

    -- Lock reports in deterministic sorted UUID order to prevent deadlocks
    IF v_claim.lost_report_id < v_claim.found_report_id THEN
        v_first_id := v_claim.lost_report_id;
        v_second_id := v_claim.found_report_id;
    ELSE
        v_first_id := v_claim.found_report_id;
        v_second_id := v_claim.lost_report_id;
    END IF;

    PERFORM 1 FROM public.reports WHERE id = v_first_id FOR UPDATE;
    PERFORM 1 FROM public.reports WHERE id = v_second_id FOR UPDATE;

    SELECT * INTO v_lost FROM public.reports WHERE id = v_claim.lost_report_id;
    SELECT * INTO v_found FROM public.reports WHERE id = v_claim.found_report_id;

    IF v_lost.state <> 'open' OR v_found.state <> 'open'
       OR v_lost.row_version <> v_claim.lost_version
       OR v_found.row_version <> v_claim.found_version THEN
        RAISE EXCEPTION 'STATE_CONFLICT: report changed or already reserved' USING ERRCODE = '40001';
    END IF;

    UPDATE public.reports
       SET state = 'reserved',
           reserved_claim_id = v_claim.id,
           row_version = row_version + 1
     WHERE id IN (v_lost.id, v_found.id);

    -- Hide public listing projection once found report is reserved
    UPDATE public.report_listings
       SET publication_state = 'hidden'
     WHERE report_id = v_found.id
       AND publication_state = 'published';

    SELECT action IN ('received', 'moved') INTO v_in_custody
      FROM public.custody_events
     WHERE found_report_id = v_found.id
     ORDER BY created_at DESC
     LIMIT 1;

    v_next_state := CASE WHEN pg_catalog.coalesce(v_in_custody, false) THEN 'ready_for_collection' ELSE 'approved' END;

    UPDATE public.claims
       SET state = v_next_state,
           reviewer_id = v_actor,
           public_reason = p_safe_message,
           internal_reason = p_internal_reason,
           approved_at = pg_catalog.now(),
           row_version = row_version + 1
     WHERE id = v_claim.id
     RETURNING * INTO v_claim;

    INSERT INTO public.audit_events (campus_id, actor_id, actor_type, action, target_type, target_id, request_id)
    VALUES (v_claim.campus_id, v_actor, 'staff', 'claim.' || v_next_state, 'claim', v_claim.id, p_request_id);

    INSERT INTO private.outbox_events (id, aggregate_type, aggregate_id, event_type, safe_payload, dedupe_key)
    VALUES (
        v_event_id,
        'claim',
        v_claim.id,
        'claim.' || v_next_state,
        pg_catalog.jsonb_build_object('campus_id', v_claim.campus_id),
        'claim.' || v_next_state || ':' || v_claim.id || ':' || v_claim.row_version
    )
    ON CONFLICT (dedupe_key) DO NOTHING;

    INSERT INTO public.notifications (recipient_id, campus_id, event_id, type, safe_title, safe_body, target_type, target_id)
    SELECT v_claim.claimant_id,
           v_claim.campus_id,
           v_event_id,
           'claim.' || v_next_state,
           CASE WHEN v_next_state = 'ready_for_collection' THEN 'Ready for collection' ELSE 'Claim approved' END,
           CASE WHEN v_next_state = 'ready_for_collection' THEN 'Request your pickup code.' ELSE 'Campus staff are arranging custody.' END,
           'claim',
           v_claim.id
      WHERE EXISTS (SELECT 1 FROM private.outbox_events WHERE id = v_event_id);

    RETURN v_claim;
END;
$$;

-- 3b. Complete handover atomically (custody + expiry + 5-attempt lockout + salted hash + atomic closure)
--     Incorrect codes increment failed_attempts and return a structured error payload without rolling back.
CREATE OR REPLACE FUNCTION public.complete_handover_tx(
    p_claim_id uuid,
    p_pickup_session_id uuid,
    p_collection_code text,
    p_expected_claim_version bigint,
    p_idempotency_key text,
    p_request_id text DEFAULT 'sql-rpc'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor uuid := auth.uid();
    v_claim public.claims%ROWTYPE;
    v_session private.pickup_sessions%ROWTYPE;
    v_lost public.reports%ROWTYPE;
    v_found public.reports%ROWTYPE;
    v_existing_handover public.handovers%ROWTYPE;
    v_first_id uuid;
    v_second_id uuid;
    v_last_custody public.custody_events%ROWTYPE;
    v_computed_hash bytea;
    v_receipt_id uuid := pg_catalog.gen_random_uuid();
    v_event_id uuid := pg_catalog.gen_random_uuid();
    v_now timestamptz := pg_catalog.now();
    v_competing public.claims%ROWTYPE;
    v_sup_event_id uuid;
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
    END IF;

    SELECT * INTO v_claim FROM public.claims WHERE id = p_claim_id FOR UPDATE;
    IF v_claim.id IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    IF NOT private.is_campus_staff(v_claim.campus_id) OR v_claim.claimant_id = v_actor THEN
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    -- Idempotent replay check: return original receipt when the same idempotency_key already succeeded for this claim
    IF p_idempotency_key IS NOT NULL AND pg_catalog.btrim(p_idempotency_key) <> '' THEN
        SELECT * INTO v_existing_handover
          FROM public.handovers
         WHERE idempotency_key = p_idempotency_key;
        IF v_existing_handover.id IS NOT NULL THEN
            IF v_existing_handover.claim_id <> v_claim.id THEN
                RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT: key used for another claim' USING ERRCODE = '40001';
            END IF;
            RETURN pg_catalog.jsonb_build_object(
                'ok', true,
                'idempotent_replay', true,
                'receipt_id', v_existing_handover.id,
                'completed_at', v_existing_handover.completed_at,
                'found_report_id', v_existing_handover.found_report_id
            );
        END IF;
    END IF;

    IF v_claim.row_version <> p_expected_claim_version THEN
        RAISE EXCEPTION 'STATE_CONFLICT: stale claim version' USING ERRCODE = '40001';
    END IF;

    IF v_claim.state <> 'ready_for_collection' THEN
        RAISE EXCEPTION 'STATE_CONFLICT: claim not ready for collection' USING ERRCODE = 'P0001';
    END IF;

    -- Lock reports in deterministic sorted UUID order
    IF v_claim.lost_report_id < v_claim.found_report_id THEN
        v_first_id := v_claim.lost_report_id;
        v_second_id := v_claim.found_report_id;
    ELSE
        v_first_id := v_claim.found_report_id;
        v_second_id := v_claim.lost_report_id;
    END IF;
    PERFORM 1 FROM public.reports WHERE id = v_first_id FOR UPDATE;
    PERFORM 1 FROM public.reports WHERE id = v_second_id FOR UPDATE;

    SELECT * INTO v_lost FROM public.reports WHERE id = v_claim.lost_report_id;
    SELECT * INTO v_found FROM public.reports WHERE id = v_claim.found_report_id;

    IF v_lost.state <> 'reserved' OR v_lost.reserved_claim_id <> v_claim.id
       OR v_found.state <> 'reserved' OR v_found.reserved_claim_id <> v_claim.id THEN
        RAISE EXCEPTION 'STATE_CONFLICT: item reservation invalid' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_last_custody
      FROM public.custody_events
     WHERE found_report_id = v_found.id
     ORDER BY created_at DESC
     LIMIT 1;

    IF v_last_custody.id IS NULL OR v_last_custody.action NOT IN ('received', 'moved') THEN
        RAISE EXCEPTION 'STATE_CONFLICT: item not in staff custody' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_session
      FROM private.pickup_sessions
     WHERE id = p_pickup_session_id AND claim_id = v_claim.id
     FOR UPDATE;

    IF v_session.id IS NULL
       OR v_session.revoked_at IS NOT NULL
       OR v_session.consumed_at IS NOT NULL
       OR v_session.expires_at <= v_now
       OR v_session.failed_attempts >= 5 THEN
        RETURN pg_catalog.jsonb_build_object('ok', false, 'error_code', 'INVALID_PICKUP_CODE');
    END IF;

    IF p_collection_code IS NULL OR pg_catalog.btrim(p_collection_code) = '' THEN
        UPDATE private.pickup_sessions
           SET failed_attempts = failed_attempts + 1
         WHERE id = v_session.id;

        INSERT INTO public.audit_events (campus_id, actor_id, actor_type, action, target_type, target_id, request_id)
        VALUES (v_claim.campus_id, v_actor, 'staff', 'pickup.invalid_code', 'claim', v_claim.id, p_request_id);

        RETURN pg_catalog.jsonb_build_object('ok', false, 'error_code', 'INVALID_PICKUP_CODE');
    END IF;

    -- Salted HMAC-SHA256 verification against stored token_salt and token_hash
    v_computed_hash := extensions.hmac(pg_catalog.convert_to(p_collection_code, 'UTF8'), v_session.token_salt, 'sha256');
    IF v_computed_hash IS DISTINCT FROM v_session.token_hash THEN
        UPDATE private.pickup_sessions
           SET failed_attempts = failed_attempts + 1
         WHERE id = v_session.id;

        INSERT INTO public.audit_events (campus_id, actor_id, actor_type, action, target_type, target_id, request_id)
        VALUES (v_claim.campus_id, v_actor, 'staff', 'pickup.invalid_code', 'claim', v_claim.id, p_request_id);

        -- Return structured failure so failed_attempts increment commits cleanly
        RETURN pg_catalog.jsonb_build_object('ok', false, 'error_code', 'INVALID_PICKUP_CODE');
    END IF;

    INSERT INTO public.handovers (id, claim_id, found_report_id, lost_report_id, pickup_session_id, staff_id, completed_at, idempotency_key)
    VALUES (v_receipt_id, v_claim.id, v_found.id, v_lost.id, v_session.id, v_actor, v_now, p_idempotency_key);

    UPDATE private.pickup_sessions
       SET consumed_at = v_now
     WHERE id = v_session.id;

    UPDATE public.reports
       SET state = 'returned',
           reserved_claim_id = NULL,
           row_version = row_version + 1
     WHERE id IN (v_lost.id, v_found.id);

    UPDATE public.report_listings
       SET publication_state = 'hidden',
           preview_image_id = NULL
     WHERE report_id = v_found.id;

    UPDATE public.matches
       SET state = 'closed'
     WHERE lost_report_id IN (v_lost.id, v_found.id)
        OR found_report_id IN (v_lost.id, v_found.id);

    FOR v_competing IN
        SELECT * FROM public.claims
         WHERE id <> v_claim.id
           AND (lost_report_id = v_lost.id OR found_report_id = v_found.id)
           AND state IN ('submitted', 'under_review', 'needs_information')
         FOR UPDATE
    LOOP
        UPDATE public.claims
           SET state = 'superseded',
               row_version = row_version + 1
         WHERE id = v_competing.id;

        v_sup_event_id := pg_catalog.gen_random_uuid();
        INSERT INTO private.outbox_events (id, aggregate_type, aggregate_id, event_type, safe_payload, dedupe_key)
        VALUES (
            v_sup_event_id,
            'claim',
            v_competing.id,
            'claim.superseded',
            pg_catalog.jsonb_build_object('campus_id', v_competing.campus_id),
            'claim.superseded:' || v_competing.id || ':' || (v_competing.row_version + 1)
        )
        ON CONFLICT (dedupe_key) DO NOTHING;

        INSERT INTO public.notifications (recipient_id, campus_id, event_id, type, safe_title, safe_body, target_type, target_id)
        VALUES (
            v_competing.claimant_id,
            v_competing.campus_id,
            v_sup_event_id,
            'claim.superseded',
            'Claim closed',
            'The item is no longer available.',
            'claim',
            v_competing.id
        );
    END LOOP;

    UPDATE public.claims
       SET state = 'returned',
           row_version = row_version + 1
     WHERE id = v_claim.id;

    INSERT INTO public.custody_events (found_report_id, campus_id, staff_id, location_id, action)
    VALUES (v_found.id, v_found.campus_id, v_actor, v_last_custody.location_id, 'released');

    INSERT INTO public.audit_events (campus_id, actor_id, actor_type, action, target_type, target_id, request_id)
    VALUES (v_claim.campus_id, v_actor, 'staff', 'handover.completed', 'claim', v_claim.id, p_request_id);

    INSERT INTO private.outbox_events (id, aggregate_type, aggregate_id, event_type, safe_payload, dedupe_key)
    VALUES (
        v_event_id,
        'claim',
        v_claim.id,
        'handover.completed',
        pg_catalog.jsonb_build_object('campus_id', v_claim.campus_id),
        'handover.completed:' || v_claim.id || ':' || (v_claim.row_version + 1)
    )
    ON CONFLICT (dedupe_key) DO NOTHING;

    INSERT INTO public.notifications (recipient_id, campus_id, event_id, type, safe_title, safe_body, target_type, target_id)
    VALUES (
        v_claim.claimant_id,
        v_claim.campus_id,
        v_event_id,
        'handover.completed',
        'Item returned',
        'Staff recorded the completed handover.',
        'claim',
        v_claim.id
    );

    RETURN pg_catalog.jsonb_build_object(
        'ok', true,
        'receipt_id', v_receipt_id,
        'completed_at', v_now,
        'found_report_id', v_found.id
    );
END;
$$;

-- 3c. Reverse approval atomically (revoke pickup sessions, release reservation if owned, return claim to under_review)
CREATE OR REPLACE FUNCTION public.reverse_approval_tx(
    p_claim_id uuid,
    p_expected_version bigint,
    p_reason text,
    p_request_id text DEFAULT 'sql-rpc'
)
RETURNS public.claims
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor uuid := auth.uid();
    v_claim public.claims%ROWTYPE;
    v_first_id uuid;
    v_second_id uuid;
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
    END IF;

    SELECT * INTO v_claim FROM public.claims WHERE id = p_claim_id FOR UPDATE;
    IF v_claim.id IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    IF NOT private.is_campus_staff(v_claim.campus_id) OR v_claim.claimant_id = v_actor THEN
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    IF v_claim.row_version <> p_expected_version THEN
        RAISE EXCEPTION 'STATE_CONFLICT' USING ERRCODE = '40001';
    END IF;

    IF v_claim.state NOT IN ('approved', 'ready_for_collection') THEN
        RAISE EXCEPTION 'STATE_CONFLICT: no active approval to reverse' USING ERRCODE = 'P0001';
    END IF;

    -- Lock reports in deterministic sorted UUID order before releasing reservation
    IF v_claim.lost_report_id < v_claim.found_report_id THEN
        v_first_id := v_claim.lost_report_id;
        v_second_id := v_claim.found_report_id;
    ELSE
        v_first_id := v_claim.found_report_id;
        v_second_id := v_claim.lost_report_id;
    END IF;
    PERFORM 1 FROM public.reports WHERE id = v_first_id FOR UPDATE;
    PERFORM 1 FROM public.reports WHERE id = v_second_id FOR UPDATE;

    UPDATE private.pickup_sessions
       SET revoked_at = pg_catalog.now()
     WHERE claim_id = v_claim.id AND revoked_at IS NULL AND consumed_at IS NULL;

    UPDATE public.reports
       SET state = 'open',
           reserved_claim_id = NULL,
           row_version = row_version + 1
     WHERE reserved_claim_id = v_claim.id AND state = 'reserved';

    UPDATE public.claims
       SET state = 'under_review',
           reviewer_id = v_actor,
           internal_reason = p_reason,
           approved_at = NULL,
           row_version = row_version + 1
     WHERE id = v_claim.id
     RETURNING * INTO v_claim;

    INSERT INTO public.audit_events (campus_id, actor_id, actor_type, action, target_type, target_id, request_id)
    VALUES (v_claim.campus_id, v_actor, 'staff', 'claim.approval_reversed', 'claim', v_claim.id, p_request_id);

    RETURN v_claim;
END;
$$;

-- 3d. Campus-scoped membership decision with last-admin guard
CREATE OR REPLACE FUNCTION public.decide_membership_tx(
    p_membership_id uuid,
    p_action text,
    p_role text DEFAULT NULL,
    p_reason text DEFAULT NULL,
    p_request_id text DEFAULT 'sql-rpc'
)
RETURNS public.campus_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_actor uuid := auth.uid();
    v_mem public.campus_memberships%ROWTYPE;
    v_next_role text;
    v_next_state text;
BEGIN
    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'UNAUTHENTICATED' USING ERRCODE = '28000';
    END IF;

    SELECT * INTO v_mem FROM public.campus_memberships WHERE id = p_membership_id FOR UPDATE;
    IF v_mem.id IS NULL THEN
        RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE = 'P0002';
    END IF;

    IF NOT private.is_campus_admin(v_mem.campus_id) THEN
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    IF p_action NOT IN ('approve', 'revoke', 'change_role') THEN
        RAISE EXCEPTION 'VALIDATION_ERROR' USING ERRCODE = '22023';
    END IF;
    IF p_role IS NOT NULL AND p_role NOT IN ('student', 'staff', 'admin') THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: invalid role' USING ERRCODE = '22023';
    END IF;
    IF p_action = 'change_role' AND (p_role IS NULL OR v_mem.state <> 'active') THEN
        RAISE EXCEPTION 'STATE_CONFLICT: active membership and role required' USING ERRCODE = 'P0001';
    END IF;

    v_next_role := pg_catalog.coalesce(p_role, v_mem.role);
    v_next_state := CASE WHEN p_action = 'revoke' THEN 'revoked' ELSE 'active' END;

    -- Last-admin guard: prevent demoting or revoking the sole active campus admin
    IF v_mem.role = 'admin' AND v_mem.state = 'active'
       AND (v_next_role <> 'admin' OR v_next_state <> 'active') THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.campus_memberships
             WHERE campus_id = v_mem.campus_id
               AND role = 'admin'
               AND state = 'active'
               AND id <> v_mem.id
        ) THEN
            RAISE EXCEPTION 'STATE_CONFLICT: campus requires at least one active admin' USING ERRCODE = 'P0001';
        END IF;
    END IF;

    UPDATE public.campus_memberships
       SET role = v_next_role,
           state = v_next_state,
           approved_by = v_actor
     WHERE id = v_mem.id;

    INSERT INTO public.membership_events (membership_id, actor_id, previous_role, previous_state, next_role, next_state, reason)
    VALUES (v_mem.id, v_actor, v_mem.role, v_mem.state, v_next_role, v_next_state, p_reason);

    INSERT INTO public.audit_events (campus_id, actor_id, actor_type, action, target_type, target_id, request_id)
    VALUES (v_mem.campus_id, v_actor, 'admin', 'membership.decision', 'membership', v_mem.id, p_request_id);

    SELECT * INTO v_mem FROM public.campus_memberships WHERE id = p_membership_id;
    RETURN v_mem;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_claim_tx(uuid, bigint, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_handover_tx(uuid, uuid, text, bigint, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reverse_approval_tx(uuid, bigint, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.decide_membership_tx(uuid, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_claim_tx(uuid, bigint, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_handover_tx(uuid, uuid, text, bigint, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_approval_tx(uuid, bigint, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_membership_tx(uuid, text, text, text, text) TO authenticated;

-- =============================================================================
-- 4. Grants & Row-Level Security (Deny by default on every exposed table)
-- =============================================================================
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Safe minimum grants (mutations happen via narrow API/RPC procedures;
-- sensitive columns like claims.internal_reason are excluded from direct client SELECT)
GRANT SELECT ON public.campuses TO authenticated;
GRANT SELECT ON public.locations TO authenticated;
GRANT SELECT, UPDATE (display_name, avatar_key, department, year) ON public.profiles TO authenticated;
GRANT SELECT ON public.campus_memberships TO authenticated;
GRANT SELECT ON public.membership_events TO authenticated;
GRANT SELECT ON public.reports TO authenticated;
GRANT SELECT ON public.report_listings TO authenticated;
GRANT SELECT ON public.report_images TO authenticated;
GRANT SELECT ON public.listing_flags TO authenticated;
GRANT SELECT ON public.matches TO authenticated;
GRANT SELECT (
    id, match_id, lost_report_id, found_report_id, campus_id, claimant_id,
    state, reviewer_id, row_version, public_reason, approved_at,
    lost_version, found_version, created_at, updated_at
) ON public.claims TO authenticated;
GRANT SELECT ON public.private_evidence TO authenticated;
GRANT SELECT ON public.verification_questions TO authenticated;
GRANT SELECT ON public.custody_events TO authenticated;
GRANT SELECT ON public.handovers TO authenticated;
GRANT SELECT, UPDATE (read_at) ON public.notifications TO authenticated;
GRANT SELECT ON public.audit_events TO authenticated;

ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custody_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- campuses: authenticated users may view active campus names (for signup/selection); anonymous denied
CREATE POLICY campuses_select_authenticated ON public.campuses
    FOR SELECT TO authenticated
    USING (active = true);

-- locations: active members of that campus only
CREATE POLICY locations_select_member ON public.locations
    FOR SELECT TO authenticated
    USING (private.is_active_member(campus_id));

-- profiles: own profile only (never expose peer profiles directly)
CREATE POLICY profiles_select_self ON public.profiles
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY profiles_update_self ON public.profiles
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- campus_memberships: own rows or assigned campus staff/admin
CREATE POLICY memberships_select_self_or_staff ON public.campus_memberships
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR private.is_campus_staff(campus_id));

-- membership_events: assigned campus admin only
CREATE POLICY membership_events_select_admin ON public.membership_events
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.campus_memberships m
             WHERE m.id = membership_id AND private.is_campus_admin(m.campus_id)
        )
    );

-- reports: owner with active membership, or assigned campus staff
CREATE POLICY reports_select_owner_or_staff ON public.reports
    FOR SELECT TO authenticated
    USING (
        (reporter_id = auth.uid() AND private.is_active_member(campus_id))
        OR private.is_campus_staff(campus_id)
    );

-- report_listings: published projections to same-campus active members; all states to staff
CREATE POLICY report_listings_select_scoped ON public.report_listings
    FOR SELECT TO authenticated
    USING (
        (publication_state = 'published' AND private.is_active_member(campus_id))
        OR private.is_campus_staff(campus_id)
    );

-- report_images: report owner with active membership, or assigned campus staff
CREATE POLICY report_images_select_owner_or_staff ON public.report_images
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.reports r
             WHERE r.id = report_id
               AND (
                   (r.reporter_id = auth.uid() AND private.is_active_member(r.campus_id))
                   OR private.is_campus_staff(r.campus_id)
               )
        )
    );

-- listing_flags: own flags (with active campus membership) or assigned campus staff
CREATE POLICY listing_flags_select_own_or_staff ON public.listing_flags
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.reports r
             WHERE r.id = report_id
               AND (
                   (reporter_id = auth.uid() AND private.is_active_member(r.campus_id))
                   OR private.is_campus_staff(r.campus_id)
               )
        )
    );

-- matches: lost report owner (active member) or assigned campus staff
CREATE POLICY matches_select_lost_owner_or_staff ON public.matches
    FOR SELECT TO authenticated
    USING (
        private.is_campus_staff(campus_id)
        OR EXISTS (
            SELECT 1 FROM public.reports r
             WHERE r.id = lost_report_id
               AND r.reporter_id = auth.uid()
               AND private.is_active_member(r.campus_id)
        )
    );

-- claims: claimant (own, active member) or assigned campus staff
CREATE POLICY claims_select_claimant_or_staff ON public.claims
    FOR SELECT TO authenticated
    USING (
        (claimant_id = auth.uid() AND private.is_active_member(campus_id))
        OR private.is_campus_staff(campus_id)
    );

-- private_evidence: author (with active campus membership) or reviewing staff (NEVER finder of found report)
CREATE POLICY private_evidence_select_author_or_staff ON public.private_evidence
    FOR SELECT TO authenticated
    USING (
        (
            report_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM public.reports r
                 WHERE r.id = report_id
                   AND (
                       (author_id = auth.uid() AND private.is_active_member(r.campus_id))
                       OR private.is_campus_staff(r.campus_id)
                   )
            )
        )
        OR (
            claim_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM public.claims c
                 WHERE c.id = claim_id
                   AND (
                       (author_id = auth.uid() AND private.is_active_member(c.campus_id))
                       OR (private.is_campus_staff(c.campus_id) AND c.claimant_id <> auth.uid())
                   )
            )
        )
    );

-- verification_questions: claimant for that claim (active member) or assigned campus staff
CREATE POLICY verification_questions_select_claimant_or_staff ON public.verification_questions
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.claims c
             WHERE c.id = claim_id
               AND (
                   (c.claimant_id = auth.uid() AND private.is_active_member(c.campus_id))
                   OR private.is_campus_staff(c.campus_id)
               )
        )
    );

-- custody_events: assigned campus staff only (students receive safe custody state via API)
CREATE POLICY custody_events_select_staff ON public.custody_events
    FOR SELECT TO authenticated
    USING (private.is_campus_staff(campus_id));

-- handovers: claimant (active member) or assigned campus staff
CREATE POLICY handovers_select_claimant_or_staff ON public.handovers
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.claims c
             WHERE c.id = claim_id
               AND (
                   (c.claimant_id = auth.uid() AND private.is_active_member(c.campus_id))
                   OR private.is_campus_staff(c.campus_id)
               )
        )
    );

-- notifications: recipient only (no staff override)
CREATE POLICY notifications_select_recipient ON public.notifications
    FOR SELECT TO authenticated
    USING (recipient_id = auth.uid() AND private.is_active_member(campus_id));

CREATE POLICY notifications_update_recipient ON public.notifications
    FOR UPDATE TO authenticated
    USING (recipient_id = auth.uid() AND private.is_active_member(campus_id))
    WITH CHECK (recipient_id = auth.uid() AND private.is_active_member(campus_id));

-- audit_events: assigned campus staff/admin only
CREATE POLICY audit_events_select_staff ON public.audit_events
    FOR SELECT TO authenticated
    USING (private.is_campus_staff(campus_id));

-- =============================================================================
-- 5. Supabase Storage private buckets and metadata-authorised object policies
--    Direct client INSERT/UPDATE/DELETE on storage.objects is intentionally denied;
--    uploads use server-issued bound signed upload URLs after intent validation.
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('report-originals', 'report-originals', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('report-previews', 'report-previews', false, 5242880, ARRAY['image/webp']),
    ('claim-evidence', 'claim-evidence', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
    SET public = false,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Raw report image: report owner (active member) or assigned campus staff only
CREATE POLICY storage_report_originals_read ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'report-originals'
        AND EXISTS (
            SELECT 1
              FROM public.report_images img
              JOIN public.reports r ON r.id = img.report_id
             WHERE img.raw_object_key = storage.objects.name
               AND (
                   (r.reporter_id = auth.uid() AND private.is_active_member(r.campus_id))
                   OR private.is_campus_staff(r.campus_id)
               )
        )
    );

-- Approved preview image: active campus member ONLY when associated listing is published and preview approved
CREATE POLICY storage_report_previews_read ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'report-previews'
        AND EXISTS (
            SELECT 1
              FROM public.report_images img
              JOIN public.report_listings l ON l.preview_image_id = img.id
              JOIN public.reports r ON r.id = l.report_id
             WHERE img.preview_object_key = storage.objects.name
               AND img.moderation_state = 'approved'
               AND l.publication_state = 'published'
               AND r.state = 'open'
               AND l.source_version = r.row_version
               AND (private.is_active_member(l.campus_id) OR private.is_campus_staff(l.campus_id))
        )
    );

-- Claim evidence object: uploader/claimant (active member) or reviewing campus staff (excluding claimant self-review)
CREATE POLICY storage_claim_evidence_read ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'claim-evidence'
        AND EXISTS (
            SELECT 1
              FROM public.private_evidence pe
              JOIN public.claims c ON c.id = pe.claim_id
             WHERE pe.evidence_object_key = storage.objects.name
               AND (
                   (pe.author_id = auth.uid() AND private.is_active_member(c.campus_id))
                   OR (private.is_campus_staff(c.campus_id) AND c.claimant_id <> auth.uid())
               )
        )
    );
