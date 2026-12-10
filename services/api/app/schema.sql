PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS campuses (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata', active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, department TEXT, year TEXT
);
CREATE TABLE IF NOT EXISTS campus_memberships (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles, campus_id TEXT NOT NULL REFERENCES campuses,
    role TEXT NOT NULL CHECK(role IN ('student','staff','admin')),
    state TEXT NOT NULL CHECK(state IN ('pending','active','revoked')),
    approved_by TEXT REFERENCES profiles, UNIQUE(user_id,campus_id)
);
CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY, campus_id TEXT NOT NULL REFERENCES campuses, name TEXT NOT NULL COLLATE NOCASE,
    aliases TEXT NOT NULL DEFAULT '[]', parent_id TEXT, is_collection_point INTEGER NOT NULL DEFAULT 0,
    UNIQUE(campus_id,name), UNIQUE(id,campus_id),
    FOREIGN KEY(parent_id,campus_id) REFERENCES locations(id,campus_id)
);
CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY, campus_id TEXT NOT NULL REFERENCES campuses, reporter_id TEXT NOT NULL REFERENCES profiles,
    kind TEXT NOT NULL CHECK(kind IN ('lost','found')), title TEXT NOT NULL, description TEXT NOT NULL,
    category TEXT NOT NULL, brand TEXT, model TEXT, colour TEXT, event_start TEXT NOT NULL, event_end TEXT NOT NULL,
    event_location_id TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open' CHECK(state IN ('open','reserved','returned','cancelled')),
    row_version INTEGER NOT NULL DEFAULT 1, reserved_claim_id TEXT REFERENCES claims(id),
    processing_state TEXT NOT NULL DEFAULT 'queued', submitted_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    FOREIGN KEY(event_location_id,campus_id) REFERENCES locations(id,campus_id),
    CHECK(event_start <= event_end), CHECK((state = 'reserved') = (reserved_claim_id IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS report_listings (
    report_id TEXT PRIMARY KEY REFERENCES reports, campus_id TEXT NOT NULL REFERENCES campuses,
    safe_title TEXT NOT NULL, safe_description TEXT NOT NULL, category TEXT NOT NULL,
    approximate_location_id TEXT NOT NULL REFERENCES locations, event_date TEXT NOT NULL,
    safe_attributes TEXT NOT NULL DEFAULT '{}', preview_image_id TEXT REFERENCES report_images,
    publication_state TEXT NOT NULL DEFAULT 'pending' CHECK(publication_state IN ('pending','published','hidden')),
    source_version INTEGER NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS upload_intents (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL REFERENCES reports, owner_id TEXT NOT NULL REFERENCES profiles,
    media_type TEXT NOT NULL, byte_size INTEGER NOT NULL, expires_at TEXT NOT NULL,
    source_version INTEGER NOT NULL, completed_at TEXT, staged INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS report_images (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL REFERENCES reports, uploader_id TEXT NOT NULL REFERENCES profiles,
    raw_object_key TEXT NOT NULL UNIQUE, preview_object_key TEXT UNIQUE, media_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL, checksum TEXT NOT NULL,
    moderation_state TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS report_features (
    report_id TEXT NOT NULL REFERENCES reports,
    source_version INTEGER NOT NULL,
    attributes TEXT NOT NULL DEFAULT '{}',
    provenance TEXT NOT NULL DEFAULT '{}',
    normalized_text TEXT NOT NULL,
    embedding_model TEXT NOT NULL,
    extraction_model TEXT NOT NULL,
    feature_version TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY(report_id, source_version, embedding_model)
);
CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY, campus_id TEXT NOT NULL REFERENCES campuses,
    lost_report_id TEXT NOT NULL REFERENCES reports, found_report_id TEXT NOT NULL REFERENCES reports,
    lost_version INTEGER NOT NULL, found_version INTEGER NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
    evidence TEXT NOT NULL, scoring_version TEXT NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('suggested','dismissed','stale','closed')), updated_at TEXT NOT NULL,
    UNIQUE(lost_report_id,found_report_id)
);
CREATE TABLE IF NOT EXISTS claims (
    id TEXT PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches, campus_id TEXT NOT NULL REFERENCES campuses,
    lost_report_id TEXT NOT NULL REFERENCES reports, found_report_id TEXT NOT NULL REFERENCES reports,
    claimant_id TEXT NOT NULL REFERENCES profiles, reviewer_id TEXT REFERENCES profiles,
    state TEXT NOT NULL CHECK(state IN ('submitted','under_review','needs_information','approved','ready_for_collection','returned','rejected','withdrawn','superseded')),
    row_version INTEGER NOT NULL DEFAULT 1, public_reason TEXT, internal_reason TEXT,
    approved_at TEXT, lost_version INTEGER NOT NULL, found_version INTEGER NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, CHECK(reviewer_id IS NULL OR reviewer_id != claimant_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS claim_active_owner_found ON claims (claimant_id,found_report_id)
    WHERE state IN ('submitted','under_review','needs_information','approved','ready_for_collection');
CREATE UNIQUE INDEX IF NOT EXISTS claim_active_found ON claims (found_report_id)
    WHERE state IN ('approved','ready_for_collection');
CREATE UNIQUE INDEX IF NOT EXISTS claim_active_lost ON claims (lost_report_id)
    WHERE state IN ('approved','ready_for_collection');
CREATE TABLE IF NOT EXISTS private_evidence (
    id TEXT PRIMARY KEY, report_id TEXT REFERENCES reports, claim_id TEXT REFERENCES claims,
    author_id TEXT NOT NULL REFERENCES profiles, body TEXT NOT NULL, created_at TEXT NOT NULL,
    CHECK((report_id IS NULL) != (claim_id IS NULL))
);
CREATE TABLE IF NOT EXISTS verification_questions (
    id TEXT PRIMARY KEY,
    claim_id TEXT NOT NULL REFERENCES claims,
    question_text TEXT NOT NULL,
    creator_type TEXT NOT NULL CHECK(creator_type IN ('template','model','staff')),
    evidence_reference TEXT REFERENCES private_evidence,
    state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','answered')),
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS custody_events (
    id TEXT PRIMARY KEY, found_report_id TEXT NOT NULL REFERENCES reports, campus_id TEXT NOT NULL REFERENCES campuses,
    staff_id TEXT NOT NULL REFERENCES profiles, location_id TEXT NOT NULL REFERENCES locations,
    action TEXT NOT NULL CHECK(action IN ('received','moved','missing','released')), note_private TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pickup_sessions (
    id TEXT PRIMARY KEY, claim_id TEXT NOT NULL REFERENCES claims, token_hash BLOB NOT NULL, token_salt BLOB NOT NULL,
    expires_at TEXT NOT NULL, failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK(failed_attempts BETWEEN 0 AND 5),
    revoked_at TEXT, consumed_at TEXT, issued_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS pickup_open ON pickup_sessions(claim_id) WHERE revoked_at IS NULL AND consumed_at IS NULL;
CREATE TABLE IF NOT EXISTS handovers (
    id TEXT PRIMARY KEY, claim_id TEXT NOT NULL UNIQUE REFERENCES claims, found_report_id TEXT NOT NULL UNIQUE REFERENCES reports,
    lost_report_id TEXT NOT NULL UNIQUE REFERENCES reports, pickup_session_id TEXT NOT NULL UNIQUE REFERENCES pickup_sessions,
    staff_id TEXT NOT NULL REFERENCES profiles, completed_at TEXT NOT NULL, idempotency_key TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS workflow_jobs (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL REFERENCES reports, kind TEXT NOT NULL,
    source_version INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'queued', attempt_count INTEGER NOT NULL DEFAULT 0,
    available_at TEXT NOT NULL, dedupe_key TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS outbox_events (
    id TEXT PRIMARY KEY, aggregate_type TEXT NOT NULL, aggregate_id TEXT NOT NULL,
    event_type TEXT NOT NULL, safe_payload TEXT NOT NULL, dedupe_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, recipient_id TEXT NOT NULL REFERENCES profiles, campus_id TEXT NOT NULL REFERENCES campuses,
    event_id TEXT NOT NULL REFERENCES outbox_events, type TEXT NOT NULL, safe_title TEXT NOT NULL,
    safe_body TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL, read_at TEXT, created_at TEXT NOT NULL,
    UNIQUE(recipient_id,event_id,type)
);
CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY, campus_id TEXT NOT NULL REFERENCES campuses, actor_id TEXT NOT NULL REFERENCES profiles,
    action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL, request_id TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS membership_events (
    id TEXT PRIMARY KEY, membership_id TEXT NOT NULL REFERENCES campus_memberships, actor_id TEXT NOT NULL REFERENCES profiles,
    previous_role TEXT NOT NULL, previous_state TEXT NOT NULL, next_role TEXT NOT NULL, next_state TEXT NOT NULL, reason TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS listing_flags (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL REFERENCES reports, reporter_id TEXT NOT NULL REFERENCES profiles,
    reason TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open', reviewed_by TEXT REFERENCES profiles, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS idempotency (
    actor_id TEXT NOT NULL REFERENCES profiles, method TEXT NOT NULL, resource TEXT NOT NULL, key TEXT NOT NULL,
    fingerprint TEXT NOT NULL, status INTEGER NOT NULL, response TEXT NOT NULL,
    PRIMARY KEY(actor_id,method,resource,key)
);
CREATE INDEX IF NOT EXISTS report_scope ON reports(campus_id,kind,state);
CREATE INDEX IF NOT EXISTS report_owner ON reports(reporter_id,submitted_at);
CREATE INDEX IF NOT EXISTS listing_scope ON report_listings(campus_id,publication_state,category);
CREATE INDEX IF NOT EXISTS claim_scope ON claims(campus_id,state,created_at);
CREATE INDEX IF NOT EXISTS inbox_scope ON notifications(recipient_id,campus_id,created_at);
CREATE INDEX IF NOT EXISTS custody_latest ON custody_events(found_report_id,created_at);
