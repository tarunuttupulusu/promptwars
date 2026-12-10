# Roles, row-level security and storage policies
Version 1.0 · Security specification, not executable or audited SQL

## Threat model and boundary
Protect against cross-campus reads, guessed UUIDs, self-promotion, private-clue leakage, direct status edits, unsafe signed URLs and compromised model output. The API and database must both enforce permissions. Hiding a button is not authorisation.

Policy vocabulary:
- me: verified auth.uid(). Null/anonymous never satisfies an authenticated predicate.
- member(c): trusted active membership in campus c.
- staff(c): active staff/admin membership in c.
- admin(c): active admin membership in c.
- owner(r): reports.reporter_id = me.
- claimant(q): claims.claimant_id = me.
Roles come from server-managed membership rows, never user-editable metadata.

## Table access matrix
“Procedure only” means no general client INSERT/UPDATE/DELETE grant; a narrow validated domain operation performs the change.

| Data | Student read | Staff/admin read | Client mutations |
|---|---|---|---|
| campuses/locations | Active member's campus; campus signup names may use a separate minimal endpoint | Assigned campus | Admin procedure for campus locations |
| profiles | Own profile only | Minimal operational identity via authorised endpoint | Own display name/avatar/department/year only |
| campus_memberships | Own rows | Assigned campus staff; admin management | None; enrollment/admin procedures only |
| membership_events | None | Campus admin | None; append through service |
| reports | Own reports with active membership | Assigned campus | Report create/edit/cancel procedures only |
| report_listings | Published rows in active campus | Assigned campus including hidden | None; moderation projection service only |
| report_images metadata | Own report images | Assigned campus | Validated upload/finalize procedures only |
| report_features | None | Service endpoint may return safe explanation, not raw feature row | None; worker only |
| private_evidence | Author's own evidence only | Staff on related campus and review task | Submit/amend evidence procedure only; no editing finder evidence |
| matches | Owner of lost report, through safe response | Assigned campus | None; matcher or dismissal procedure |
| claims | Claimant's own records excluding internal notes | Assigned campus | Submit/withdraw/evidence procedures only |
| verification_questions | Claimant for that claim, safe text only | Assigned campus | Question/answer procedures only |
| custody_events | No raw access; safe custody status endpoint | Assigned campus | Custody procedure only |
| pickup_sessions | No raw access, including hash | No raw hash access; safe status endpoint | Issue/reissue/verify procedures only |
| handovers | Claimant's safe receipt | Assigned campus | Completion transaction only |
| notifications | Recipient only | Own notifications only; no general staff override | Mark own read through constrained procedure |
| workflow_jobs/checkpoints/outbox | No access | No raw access; safe health endpoint for admin | Worker only |
| audit_events | No raw access | Assigned campus authorised staff, redacted output | Append-only system procedure |
| listing_flags | Own submission safe status | Assigned campus | Submit/moderate procedures |

Finder ownership of a report does not grant access to claimant evidence. Campus admin management privileges do not automatically provide access to every private field; use only the staff review endpoint when needed and record access. Revoked members lose campus access; account-level deletion/export requests use a separate identity-verified process.

## RLS implementation requirements
Enable RLS on every exposed table. Set both grants and policies; deny by default. Use USING for visible existing rows and WITH CHECK for permitted inserted/updated rows. Limit mutable columns or deny generic mutations altogether. RLS alone does not stop an owner changing sensitive columns if the policy permits the entire row.
Use separate tables/projections or safe response DTOs to hide columns; row policies do not mask individual columns. PostgreSQL views may behave differently from base-table policies: explicitly choose invoker semantics when supported and test grants. This design prefers a physical report_listings projection.

Implement membership helpers carefully to avoid policies recursively querying their own table. If SECURITY DEFINER is needed, use a minimal controlled owner, fully qualified objects, fixed safe search_path, explicit actor checks and restricted EXECUTE grants. Do not expose a helper that returns arbitrary users' private membership data. Service credentials bypass ordinary RLS boundaries and must be isolated to trusted workers, never placed in the client.

## Mutation contracts
Create report: derive reporter from JWT; require active campus; allowlist content fields; force state open; disallow client IDs for privileged relationships.
Edit report: require owner, open state and matching row_version; forbid owner/campus/state/reservation edits; queue projection refresh.
Approve claim: require staff, same campus, actor != claimant, reviewed evidence, current report versions and both reports open; reserve atomically.
Complete handover: require staff, claimant conflict check, valid custody/session/code, approved claim and unique return; see WORKFLOWS.
Membership grant: require campus admin; cannot cross campus; prevent removing the last active admin; bootstrap is operator-only. Record every privilege change.

## Storage
Buckets: report-originals, report-previews, claim-evidence; all private.
Server-generated keys: campus UUID / report or claim UUID / random image UUID. Path naming is not sufficient proof of access. Authorise by database metadata and parent relationship. A guessed prefix never grants read/write.
Raw report image: report owner and authorised campus staff only. Claim evidence: uploader/claimant and reviewing staff only. Preview: active campus member only if associated listing is published and preview approved.
Issue short-lived signed download URLs only after checking access; proposed lifetime five minutes. Treat them as temporary bearer access: revocation of membership does not retroactively cancel a URL already issued. For urgent takedown delete/rotate object or proxy protected downloads.
Upload intents bind an object key, owner, parent, expiry, maximum bytes and accepted MIME types. Finalization checks actual content and metadata before marking usable. No arbitrary overwrite/upsert or client-chosen bucket. Originals never become public. Restrict external URL fetching to avoid SSRF; accept uploaded objects rather than arbitrary remote URLs.

## RLS test identities
Anonymous; campus A student Alice; campus A student Bob; campus B student Cara; campus A staff Sam; campus A admin Ada; revoked member; trusted worker. Verify denials through API and direct database/Storage client paths.
Mandatory negative tests: Bob reads Alice's private report/evidence; Cara reads A listings; Alice changes role or report state; finder reads claimant answers; staff approves own claim; student calls a SECURITY DEFINER function; signed URL issued for another user's raw image; revoked member reads cached API data; service key appears in web bundle.

## Operational controls
Redact sensitive logs. Define institution-approved retention and backup expiry before live collection. Do not claim encryption alone replaces access controls. Store evidence encryption keys outside the database and record key version if application encryption is implemented. Purge temporary uploads and retired previews through an audited job.

## Official references
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Storage access: https://supabase.com/docs/guides/storage/security/access-control
These references establish platform behaviour; the matrix, helpers and restrictions above are proposed Foundry policies requiring integration tests.
