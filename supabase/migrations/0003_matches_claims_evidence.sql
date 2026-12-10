-- 0003_matches_claims_evidence.sql
-- Milestone M3: Candidate matches, claims, circular reservation FK, pair-validation triggers,
-- partial unique constraints, private evidence, and verification questions.

-- Candidate matches (versioned, unique per lost/found report pair)
CREATE TABLE IF NOT EXISTS public.matches (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    lost_report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    found_report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    lost_version bigint NOT NULL CHECK (lost_version >= 1),
    found_version bigint NOT NULL CHECK (found_version >= 1),
    score numeric(5,2) NOT NULL CHECK (score >= 0 AND score <= 100),
    evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
    scoring_version text NOT NULL,
    state text NOT NULL DEFAULT 'suggested'
        CHECK (state IN ('suggested', 'dismissed', 'stale', 'closed')),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    UNIQUE (lost_report_id, found_report_id),
    CHECK (lost_report_id <> found_report_id)
);

CREATE TRIGGER trg_matches_updated_at
    BEFORE UPDATE ON public.matches
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Ownership claims
CREATE TABLE IF NOT EXISTS public.claims (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    match_id uuid NOT NULL REFERENCES public.matches(id),
    lost_report_id uuid NOT NULL REFERENCES public.reports(id),
    found_report_id uuid NOT NULL REFERENCES public.reports(id),
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    claimant_id uuid NOT NULL REFERENCES public.profiles(user_id),
    state text NOT NULL DEFAULT 'submitted' CHECK (state IN (
        'submitted',
        'under_review',
        'needs_information',
        'approved',
        'ready_for_collection',
        'returned',
        'rejected',
        'withdrawn',
        'superseded'
    )),
    reviewer_id uuid REFERENCES public.profiles(user_id),
    row_version bigint NOT NULL DEFAULT 1 CHECK (row_version >= 1),
    public_reason text,
    internal_reason text,
    approved_at timestamptz,
    lost_version bigint NOT NULL CHECK (lost_version >= 1),
    found_version bigint NOT NULL CHECK (found_version >= 1),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CHECK (reviewer_id IS NULL OR reviewer_id <> claimant_id),
    CHECK (lost_report_id <> found_report_id)
);

CREATE TRIGGER trg_claims_updated_at
    BEFORE UPDATE ON public.claims
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Circular reservation FK on reports now that claims exists
ALTER TABLE public.reports
    ADD CONSTRAINT fk_reports_reserved_claim
    FOREIGN KEY (reserved_claim_id) REFERENCES public.claims(id);

ALTER TABLE public.reports
    ADD CONSTRAINT chk_reports_reserved_claim_consistency
    CHECK ((state = 'reserved') = (reserved_claim_id IS NOT NULL));

-- Partial unique constraints preventing duplicate active or parallel approved claims
CREATE UNIQUE INDEX IF NOT EXISTS uq_claims_active_claimant_found
    ON public.claims (claimant_id, found_report_id)
    WHERE state IN ('submitted', 'under_review', 'needs_information', 'approved', 'ready_for_collection');

CREATE UNIQUE INDEX IF NOT EXISTS uq_claims_approved_found
    ON public.claims (found_report_id)
    WHERE state IN ('approved', 'ready_for_collection');

CREATE UNIQUE INDEX IF NOT EXISTS uq_claims_approved_lost
    ON public.claims (lost_report_id)
    WHERE state IN ('approved', 'ready_for_collection');

-- Pair-integrity triggers (same campus, opposite report kinds, claimant owns lost report and != finder)
CREATE OR REPLACE FUNCTION private.validate_match_pair()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_lost public.reports%ROWTYPE;
    v_found public.reports%ROWTYPE;
BEGIN
    SELECT * INTO v_lost FROM public.reports WHERE id = NEW.lost_report_id;
    SELECT * INTO v_found FROM public.reports WHERE id = NEW.found_report_id;

    IF v_lost.id IS NULL OR v_found.id IS NULL THEN
        RAISE EXCEPTION 'Invalid report reference on match.' USING ERRCODE = '23503';
    END IF;
    IF v_lost.kind <> 'lost' OR v_found.kind <> 'found' THEN
        RAISE EXCEPTION 'Match must pair one lost report and one found report.' USING ERRCODE = '23514';
    END IF;
    IF v_lost.campus_id <> NEW.campus_id OR v_found.campus_id <> NEW.campus_id THEN
        RAISE EXCEPTION 'Match and both reports must belong to the same campus.' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_matches_validate_pair
    BEFORE INSERT OR UPDATE OF campus_id, lost_report_id, found_report_id ON public.matches
    FOR EACH ROW EXECUTE FUNCTION private.validate_match_pair();

CREATE OR REPLACE FUNCTION private.validate_claim_pair()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_lost public.reports%ROWTYPE;
    v_found public.reports%ROWTYPE;
    v_match public.matches%ROWTYPE;
BEGIN
    SELECT * INTO v_lost FROM public.reports WHERE id = NEW.lost_report_id;
    SELECT * INTO v_found FROM public.reports WHERE id = NEW.found_report_id;
    SELECT * INTO v_match FROM public.matches WHERE id = NEW.match_id;

    IF v_lost.id IS NULL OR v_found.id IS NULL OR v_match.id IS NULL THEN
        RAISE EXCEPTION 'Invalid report or match reference.' USING ERRCODE = '23503';
    END IF;
    IF v_lost.kind <> 'lost' OR v_found.kind <> 'found' THEN
        RAISE EXCEPTION 'Claim must reference one lost report and one found report.' USING ERRCODE = '23514';
    END IF;
    IF v_lost.campus_id <> NEW.campus_id
       OR v_found.campus_id <> NEW.campus_id
       OR v_match.campus_id <> NEW.campus_id THEN
        RAISE EXCEPTION 'Claim, match, and both reports must belong to the same campus.' USING ERRCODE = '23514';
    END IF;
    IF v_match.lost_report_id <> NEW.lost_report_id OR v_match.found_report_id <> NEW.found_report_id THEN
        RAISE EXCEPTION 'Claim pair must match the referenced match record.' USING ERRCODE = '23514';
    END IF;
    IF NEW.claimant_id <> v_lost.reporter_id OR NEW.claimant_id = v_found.reporter_id THEN
        RAISE EXCEPTION 'Claimant must own the lost report and cannot claim own found report.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_claims_validate_pair
    BEFORE INSERT OR UPDATE OF match_id, lost_report_id, found_report_id, campus_id, claimant_id ON public.claims
    FOR EACH ROW EXECUTE FUNCTION private.validate_claim_pair();

-- Private evidence (exactly one parent: either a report or a claim)
CREATE TABLE IF NOT EXISTS public.private_evidence (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    report_id uuid REFERENCES public.reports(id) ON DELETE CASCADE,
    claim_id uuid REFERENCES public.claims(id) ON DELETE CASCADE,
    author_id uuid NOT NULL REFERENCES public.profiles(user_id),
    encrypted_body text NOT NULL,
    key_version text NOT NULL DEFAULT 'v1',
    evidence_object_key text,
    retention_due_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    CHECK ((report_id IS NOT NULL)::int + (claim_id IS NOT NULL)::int = 1)
);

CREATE TRIGGER trg_private_evidence_updated_at
    BEFORE UPDATE ON public.private_evidence
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Non-leading verification questions (never store expected answers in question_text)
CREATE TABLE IF NOT EXISTS public.verification_questions (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    claim_id uuid NOT NULL REFERENCES public.claims(id) ON DELETE CASCADE,
    question_text text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(question_text)) BETWEEN 1 AND 500),
    creator_type text NOT NULL CHECK (creator_type IN ('template', 'model', 'staff')),
    evidence_reference uuid REFERENCES public.private_evidence(id),
    state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'answered')),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TRIGGER trg_verification_questions_updated_at
    BEFORE UPDATE ON public.verification_questions
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
