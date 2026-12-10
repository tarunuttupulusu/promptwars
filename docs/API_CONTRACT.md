# API contract
Version 1.0 · Proposed /api/v1 endpoints; implementation must emit matching OpenAPI

## Common rules
Bearer Supabase access token on protected endpoints. Verify token and active campus membership for the resource. UUIDs are identifiers, never authorisation. Return ISO-8601 UTC instants. Paginate lists using opaque cursor, default limit 20, maximum 50. Bound search text and filter values. Use Idempotency-Key for create/actions; bind it to authenticated actor, method, resource and request-body hash. Same key with different payload returns 409.

Error envelope:
```json
{"error":{"code":"STATE_CONFLICT","message":"This item is no longer available.","request_id":"opaque-request-id"}}
```
Use 400 malformed input, 401 invalid session, 403 denied operation, 404 inaccessible or absent resource where existence should be hidden, 409 state/version conflict, 422 field validation, 429 rate limit, 503 unavailable dependency. Never return raw SQL/provider errors.

## Endpoint inventory
| Method/path | Actor | Behaviour |
|---|---|---|
| GET /me | Logged-in user | Own profile, membership and capabilities |
| PATCH /me | User | Allowlisted profile fields only |
| POST /membership-requests | Verified user | Pending student request; no privileged role input |
| POST /admin/memberships/{id}/decision | Campus admin | Approve/revoke/change role with audit and last-admin guard |
| GET /locations?campus_id= | Active member | Authorised campus locations |
| POST /reports | Active member | Commit report and versioned job; return 201 |
| GET /reports/mine | Active member | Own reports |
| GET /reports/{id} | Owner or campus staff | Raw report DTO excluding private evidence body |
| PATCH /reports/{id} | Owner | Expected version; permitted open-report fields only |
| POST /reports/{id}/cancel | Owner, open only | Cancel through transaction; reserved report routes to staff |
| GET /listings | Active member | Published safe same-campus projections only |
| GET /listings/{id} | Active member | Safe item details |
| POST /reports/{id}/upload-intents | Owner | Bound private upload key, constraints and expiration |
| POST /uploads/{id}/finalize | Owner | Validate bytes, link metadata and queue processing |
| GET /images/{id}/access | Authorised reader | Short-lived signed URL for permitted variant |
| GET /reports/{id}/matches | Lost-report owner or staff | Safe candidates with current evidence |
| POST /claims | Lost-report owner | Create/resolve pair and claim; supports board-originated claims |
| GET /claims/mine | Claimant | Own safe claims |
| GET /claims/{id} | Claimant or campus staff | Role-specific DTO; no internal notes to claimant |
| POST /claims/{id}/evidence | Claimant | Append private evidence; answer information request |
| POST /claims/{id}/withdraw | Claimant | Revoke sessions and release owned reservation atomically |
| POST /staff/claims/{id}/start-review | Staff | submitted → under_review |
| POST /staff/claims/{id}/decision | Staff | Request info, approve or reject using version guard |
| POST /staff/reports/{id}/custody | Staff | Append physical receipt/move/missing event |
| POST /claims/{id}/pickup-session | Approved claimant | Issue/reissue only after custody and readiness checks |
| POST /staff/claims/{id}/handover | Staff | Code check and atomic completion; unique receipt |
| GET /notifications | Recipient | Own paginated inbox |
| POST /notifications/{id}/read | Recipient | Mark own notification read |
| POST /listings/{id}/flags | Member | File moderation flag |
| GET /staff/queue | Staff | Campus claim and custody queue |
| GET /admin/health | Admin | Safe job counts; no checkpoint/evidence payloads |

Auth signup/login/reset/logout use the configured Supabase Auth SDK; do not create a parallel password database. Staff listing approval/hide and approval-reversal actions must be implemented as similarly scoped audited endpoints before release.

## Example report request
```json
{
  "campus_id":"campus-uuid",
  "kind":"lost",
  "title":"Black wireless headphones",
  "description":"Over-ear headphones in a soft case.",
  "category":"electronics",
  "event_start":"2026-12-10T03:30:00Z",
  "event_end":"2026-12-10T04:30:00Z",
  "event_location_id":"location-uuid"
}
```
Server supplies reporter_id, timestamps, row_version=1 and state=open. Private clue uses a separate evidence request. Never accept role/state/reserved_claim_id on this payload.

## Example matching response
```json
{
 "report_id":"lost-uuid",
 "source_version":1,
 "engine":"semantic-v1",
 "results":[{
   "match_id":"match-uuid",
   "listing_id":"found-uuid",
   "score":82,
   "score_label":"match points",
   "supporting":["Same category","Nearby location"],
   "conflicting":[],
   "missing":["Original item photograph"],
   "requires_staff_review":true
 }]
}
```
Example values are illustrative, not measured. Only safe listing data accompanies results. For no match return results=[] and a useful status; no exception required.

## Claim, review and handover
Claim request: lost_report_id, found_report_id and optional initial private_evidence. Validate claimant owns lost report and pair is compatible/same campus; do not require an algorithmic threshold to allow staff review.
Review request: action request_information/approve/reject, expected_version, safe_message and optional internal_reason. Reviewer identity is server-derived. Reserved item conflicts return 409.
Handover request: pickup_session_id, collection_code, expected_claim_version. Staff identity is server-derived. Response: receipt_id, completed_at, safe item identity. Never echo code. Increment failed attempts atomically; return a generic invalid/expired-code error without revealing secrets.

## Frontend states
Use processing labels for asynchronous AI. On 401 request reauthentication. On 409 reload current item/claim; do not overwrite. On 429 show retry-after. On network timeout reuse the same idempotency key. Do not fabricate a successful toast before receiving confirmed outcome. Private views are cleared on logout and membership change.
