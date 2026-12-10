-- 0002_reports_listings_images.sql
-- Milestone M2: Reports, safe listing projections, private image metadata, upload intents, and extracted features.
-- Note: private_evidence (references claims) is created in 0003, custody_events in 0004, and listing_flags in 0005.

-- Lost and found reports (owner & assigned campus staff only)
CREATE TABLE IF NOT EXISTS public.reports (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    reporter_id uuid NOT NULL REFERENCES public.profiles(user_id),
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    kind text NOT NULL CHECK (kind IN ('lost', 'found')),
    title text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) BETWEEN 1 AND 80),
    description text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(description)) BETWEEN 1 AND 2000),
    category text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(category)) BETWEEN 1 AND 80),
    brand text CHECK (brand IS NULL OR pg_catalog.char_length(pg_catalog.btrim(brand)) <= 80),
    model text CHECK (model IS NULL OR pg_catalog.char_length(pg_catalog.btrim(model)) <= 80),
    colour text CHECK (colour IS NULL OR pg_catalog.char_length(pg_catalog.btrim(colour)) <= 80),
    event_start timestamptz NOT NULL,
    event_end timestamptz NOT NULL,
    event_location_id uuid NOT NULL,
    state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'reserved', 'returned', 'cancelled')),
    row_version bigint NOT NULL DEFAULT 1 CHECK (row_version >= 1),
    reserved_claim_id uuid, -- FK to public.claims(id) added in 0003 after claims exists
    processing_state text NOT NULL DEFAULT 'queued'
        CHECK (processing_state IN ('queued', 'running', 'succeeded', 'retry_wait', 'failed')),
    submitted_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    FOREIGN KEY (event_location_id, campus_id) REFERENCES public.locations(id, campus_id),
    CHECK (event_start <= event_end)
);

CREATE TRIGGER trg_reports_updated_at
    BEFORE UPDATE ON public.reports
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Private report image metadata (raw keys never exposed to general campus members)
CREATE TABLE IF NOT EXISTS public.report_images (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    uploader_id uuid NOT NULL REFERENCES public.profiles(user_id),
    raw_object_key text NOT NULL UNIQUE,
    preview_object_key text UNIQUE,
    media_type text NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png', 'image/webp')),
    byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
    checksum text NOT NULL,
    moderation_state text NOT NULL DEFAULT 'pending'
        CHECK (moderation_state IN ('pending', 'approved', 'rejected')),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TRIGGER trg_report_images_updated_at
    BEFORE UPDATE ON public.report_images
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Upload intents (internal tracking of bound upload constraints)
CREATE TABLE IF NOT EXISTS private.upload_intents (
    id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
    report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    owner_id uuid NOT NULL REFERENCES public.profiles(user_id),
    media_type text NOT NULL CHECK (media_type IN ('image/jpeg', 'image/png', 'image/webp')),
    byte_size integer NOT NULL CHECK (byte_size > 0 AND byte_size <= 5242880),
    expires_at timestamptz NOT NULL,
    source_version bigint NOT NULL CHECK (source_version >= 1),
    staged boolean NOT NULL DEFAULT false,
    completed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

-- Safe same-campus listing projection (physical projection containing NO reporter contact, raw keys, private clues, OCR transcripts, or serials)
CREATE TABLE IF NOT EXISTS public.report_listings (
    report_id uuid PRIMARY KEY REFERENCES public.reports(id) ON DELETE CASCADE,
    campus_id uuid NOT NULL REFERENCES public.campuses(id),
    safe_title text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(safe_title)) BETWEEN 1 AND 80),
    safe_description text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(safe_description)) BETWEEN 1 AND 2000),
    category text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(category)) BETWEEN 1 AND 80),
    approximate_location_id uuid NOT NULL,
    event_date date NOT NULL,
    safe_attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
    preview_image_id uuid REFERENCES public.report_images(id),
    publication_state text NOT NULL DEFAULT 'pending'
        CHECK (publication_state IN ('pending', 'published', 'hidden')),
    source_version bigint NOT NULL CHECK (source_version >= 1),
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    FOREIGN KEY (approximate_location_id, campus_id) REFERENCES public.locations(id, campus_id)
);

CREATE TRIGGER trg_report_listings_updated_at
    BEFORE UPDATE ON public.report_listings
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Internal extracted features & semantic embeddings (private schema; dimension D=1536 matches EMBEDDING_DIMENSION default)
CREATE TABLE IF NOT EXISTS private.report_features (
    report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
    source_version bigint NOT NULL CHECK (source_version >= 1),
    attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
    provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
    normalized_text text NOT NULL,
    embedding extensions.vector(1536),
    embedding_model text NOT NULL,
    extraction_model text NOT NULL,
    feature_version text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
    PRIMARY KEY (report_id, source_version, embedding_model)
);

CREATE TRIGGER trg_report_features_updated_at
    BEFORE UPDATE ON private.report_features
    FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
