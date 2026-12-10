# Database schema specification
Version 1.0 · Logical design; implement and test SQL migrations separately

## Conventions
UUID primary keys default to generated UUIDs. Foreign keys use UUID unless stated otherwise. All operational tables use created_at and updated_at timestamptz. Store instants in UTC; display Asia/Kolkata for initial campus. Use text plus CHECK or enums for canonical states. jsonb fields require application validation; do not dump raw model output into user-facing fields.

Use public schema for exposed RLS-controlled data and a non-exposed private schema for secrets, worker state and internal evidence. Schema placement alone does not replace grants and RLS. Do not cascade-delete audit history blindly.

## Identity and campus
| Table | Fields and constraints |
|---|---|
| campuses | id PK; name text NOT NULL; timezone text default Asia/Kolkata; active boolean |
| locations | id PK; campus_id FK; name text; aliases text[]; parent_id nullable self FK; is_collection_point boolean; UNIQUE(campus_id,name); UNIQUE(id,campus_id) |
| profiles | user_id PK FK auth.users; display_name text; avatar_key nullable; department/year nullable; no editable role column |
| campus_memberships | id PK; user_id FK profiles; campus_id FK; role student/staff/admin; state pending/active/revoked; approved_by nullable FK profiles; UNIQUE(user_id,campus_id) |
| membership_events | id PK; membership_id FK; actor_id FK; previous_role/state; next_role/state; reason; created_at; append-only |

Campus roles belong to membership rows. Server-controlled enrollment creates pending students; trusted invitation or admin approval activates membership. A campus admin cannot grant privileges in another campus. Bootstrap first admin through a documented operator procedure.

## Reports and safe listings
| Table | Fields and constraints |
|---|---|
| reports | id PK; reporter_id FK profiles; campus_id FK; kind lost/found; title text(80); description text(2000); category text; brand/model/colour nullable; event_start/event_end timestamptz; event_location_id FK; state open/reserved/returned/cancelled; row_version bigint; reserved_claim_id nullable; processing_state; submitted_at |
| report_listings | report_id PK FK reports; campus_id; safe_title; safe_description; category; approximate_location_id; event_date date; safe_attributes jsonb; preview_image_id nullable; publication_state pending/published/hidden; source_version bigint |
| report_images | id PK; report_id FK; uploader_id FK; raw_object_key text UNIQUE; preview_object_key nullable UNIQUE; media_type; byte_size; checksum; moderation_state pending/approved/rejected; created_at |
| report_features | report_id FK; source_version bigint; attributes jsonb; provenance jsonb; normalized_text; embedding vector(D); embedding_model; extraction_model; feature_version; PK(report_id,source_version,embedding_model) |
| private_evidence | id PK; report_id nullable FK; claim_id nullable FK; author_id FK; encrypted_body text; key_version; evidence_object_key nullable; retention_due_at nullable; CHECK exactly one parent is non-null |
| custody_events | id PK; found_report_id FK reports; campus_id; staff_id FK; location_id FK; action received/moved/missing/released; note_private; created_at; append-only |

Reports are owner/staff records. report_listings is a deliberately restricted projection for same-campus discovery. It contains no reporter contact, raw photo key, private clue, OCR transcript or serial number.

Checks: event_start <= event_end; location campus must match report campus via composite FK (event_location_id,campus_id) → locations(id,campus_id). Unknown event time may use a documented bounded interval; do not fabricate precision. D must match the selected embedding model; separate storage/indexes for incompatible models. Feature rows are internal, not a public search endpoint.

## Matching, ownership and pickup
| Table | Fields and constraints |
|---|---|
| matches | id PK; campus_id; lost_report_id FK; found_report_id FK; lost_version; found_version; score numeric CHECK 0..100; evidence jsonb; scoring_version; state suggested/dismissed/stale/closed; UNIQUE(lost_report_id,found_report_id) |
| claims | id PK; match_id FK; lost_report_id FK; found_report_id FK; campus_id; claimant_id FK; state per WORKFLOWS; reviewer_id nullable FK; row_version; public_reason nullable; internal_reason nullable; approved_at nullable |
| verification_questions | id PK; claim_id FK; question_text; creator_type template/model/staff; evidence_reference nullable private FK; state pending/answered; created_at; never store an expected answer in question_text |
| pickup_sessions | id PK; claim_id FK; token_hash; token_salt; expires_at; failed_attempts integer; revoked_at nullable; consumed_at nullable; issued_at; code plaintext never stored |
| handovers | id PK; claim_id UNIQUE FK; found_report_id UNIQUE FK; lost_report_id UNIQUE FK; pickup_session_id UNIQUE FK; staff_id FK; completed_at; idempotency_key UNIQUE |

Service/trigger checks beyond foreign keys: lost_report_id refers to kind lost, found_report_id to kind found; both share campus; claim references same pair as match; claimant owns the lost report; claimant is not found reporter; reviewer differs from claimant. Prevent a student from injecting a different pair through duplicated IDs.
Partial unique constraints: one nonterminal claim per claimant and found item; at most one approved/ready_for_collection claim per found report and per lost report. Do not include now() in an index predicate for session expiry. Revoke prior active session explicitly before issuing another.

## Jobs and audit
| Table | Fields and constraints |
|---|---|
| workflow_jobs | id PK; report_id/claim_id nullable; kind; source_version; state queued/running/retry_wait/succeeded/failed; attempt_count; available_at; lease_until; error_code; dedupe_key UNIQUE; graph_thread_id |
| workflow_checkpoints | backend-managed checkpoint storage; separate namespace and access; use chosen LangGraph saver schema rather than inventing an incompatible table |
| outbox_events | id PK; aggregate_type/id; event_type; safe_payload jsonb; dedupe_key UNIQUE; delivered_at nullable; attempt_count; next_attempt_at |
| notifications | id PK; recipient_id FK; campus_id; event_id FK outbox_events; type; safe_title/body; target_type/id; read_at nullable; UNIQUE(recipient_id,event_id,type) |
| audit_events | id PK; campus_id; actor_id nullable; actor_type; action; target_type/id; safe_metadata jsonb; request_id; created_at; append-only |
| listing_flags | id PK; report_id FK; reporter_id FK; reason; state open/resolved; reviewed_by nullable; created_at |

## Indexes
Reports (campus_id,kind,state,event_start), (reporter_id,created_at); listings (campus_id,publication_state,category,event_date); memberships (user_id,campus_id,state); claims (campus_id,state,created_at), (claimant_id,created_at); notifications (recipient_id,read_at,created_at); jobs (state,available_at); audit (campus_id,created_at). Add vector index only after validating dimensions, metric and retrieval workload. Index columns used by access predicates and foreign keys where useful.

## Atomic operations
Approval: lock both reports in sorted UUID order; verify states, campus, actor and version; update claim; reserve both reports; emit audit/outbox; commit. Unique constraints are a second line of defence.
Handover: lock reports/claim/session in documented consistent order; verify approved state, custody, actor, expiry, attempts and code hash; insert unique receipt; consume session; mark reports returned and claim returned; close related matches and supersede conflicting claims; emit events; commit. Incorrect attempts must commit their increment without rolling back as an exception; return a domain error response afterwards.
Report edit: optimistic row_version guard; save changed fields; hide stale listing until reapproved; invalidate features/matches; enqueue versioned job; commit.
Approval reversal: revoke sessions; release reservation only if reserved_claim_id matches; return claim to review; append audit; commit.

## Migration sequence
1. Schemas/extensions and campus/identity tables.
2. Reports/images/listings and access policies.
3. Matches/claims/evidence; add circular reservation FK after claims exists.
4. Custody, sessions and handovers.
5. Outbox, worker/checkpoints and audit.
6. Domain procedures, grants, RLS and indexes.
7. Fictional demo seed in a separate non-production command.
Use forward migrations and test on an empty database. Destructive schema changes need an explicit backup and migration plan. These documents contain no executed migrations.
