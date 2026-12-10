# Website and business workflows
Version 1.0 · Canonical state transitions

## Overall recovery flow
```mermaid
flowchart TD
 A[Login and campus membership] --> B[Submit lost or found report]
 B --> C[Validate and process evidence]
 C --> D{Useful candidate?}
 D -->|No| E[Keep open and await new evidence]
 E --> C
 D -->|Yes| F[Notify lost-report owner]
 F --> G[Submit private claim]
 G --> H{Staff review}
 H -->|More information| G
 H -->|Reject| I[Close claim; keep reports open]
 H -->|Approve| J[Reserve item and verify custody]
 J --> K[Issue collection code]
 K --> L[Staff checks person and code]
 L --> M[Atomic handover and closure]
```

## 1. Login and membership
Signup → email verification → profile → request campus membership or redeem a trusted invitation → campus admin approval → discovery. Verified users awaiting membership see their request status, not campus inventory. Session expiry prompts login while preserving a non-sensitive form draft. Auth failures use neutral messages. Logout clears private cached views.

## 2. Lost report
Student enters category, description and approximate event interval, with optional photo and private distinguishing detail. Server derives user identity from verified credentials, checks campus membership, validates fields and commits report plus processing job in one transaction. UI returns report ID immediately and shows processing state. Private clue never enters public description or retrieval embeddings.

Owner edits use expected row_version. A successful edit invalidates old features and queues a new version. A worker cannot overwrite newer data. Reserved/returned reports cannot be edited through the ordinary edit endpoint; disputed evidence goes to staff.

## 3. Found report and custody
Finder submits report; raw photo is private. Listing projection is approved only after safe content/preview review. Finder receives deposit instructions. Staff record receipt, physical storage location and custody event. Matching may occur before deposit, but a claim cannot become ready_for_collection until staff custody is recorded. No direct exchange of personal phone numbers is required.

## 4. Analysis and matching
Normalize approved descriptive data → extract optional photo attributes → user correction → compatible embedding → retrieve opposite-type reports → deterministic rerank → save unique pair and evidence. Match record stores both report versions. New lost reports and new found reports both trigger the same process. Background jobs retry transient failures; baseline matching remains available.

Candidate absent: keep report open; notify only when a later useful candidate appears. Ambiguous candidates: show alternatives, contradictions and need for evidence; never auto-select an owner. Duplicate report: suggest possible duplicate; do not silently merge distinct physical items.

## 5. Claim from board or match
Claim action requires login and active membership. Select an existing open lost report owned by claimant or create one first. A board-originated claim creates/uses the lost/found pair even if its ranking is low; staff can review it. Finder cannot claim their own found report. Claim question generation must not reveal the answer. User submits private evidence → submitted → under_review. Finder sees item custody progress, not private claim answers or claimant identity.

## 6. Review
Staff claim queue checks campus and conflict of interest. Request information gives a neutral request; claimant responds and returns to review. Rejection needs an internal reason and safe user-facing explanation. Do not reveal exact expected secret values.
Approval transaction locks both reports in stable ID order, ensures they are open, reserves both for this claim and records reviewer. Competing claims are not approved in parallel. Staff cannot review their own claim. Admin status does not waive this rule.

## 7. Collection
Once staff custody is confirmed, issue a cryptographically random six-digit demo-compatible production code, with proposed 15-minute expiry and five verification attempts per session. Store a salted slow hash; rate-limit session and staff verification endpoints. Deliver code only to claimant through an authenticated one-time response or protected delivery channel; do not store plaintext in notifications/logs. If lost or expired, reissue after claimant authentication and revoke the old session. Production may choose a higher-entropy QR token instead.
Staff checks claimant identity against approved claim, enters code and confirms possession of the item. Successful transaction locks the item and claim, consumes session, records handover, closes both reports, supersedes competing claims and writes notification outbox entries. A repeat of the same idempotency key returns the original receipt; another attempt returns conflict.

## 8. Cancellation and exceptions
- Claim withdrawn before return: revoke sessions; release reservation only if owned by this claim and item not returned; re-evaluate pending claims.
- Staff revokes approval after new evidence: return claim to under_review with audit note, revoke code and release reservation atomically.
- Pickup session expiry: claim remains ready_for_collection; code is unusable until reissued. Do not silently reject ownership.
- Owner cancels an open report: stop matching, remove listing projection and cancel affected active claims transactionally. Reserved reports require staff intervention.
- Inappropriate listing: hide projection immediately for staff review, keep audit/private record; no automatic hard deletion.
- Found item disappears or custody is disputed: block pickup; staff investigates and records resolution.
- API or network timeout: UI retries with same idempotency key and checks existing result.

## State machines
| Entity | State | Allowed next states |
|---|---|---|
| report | open | reserved, cancelled |
| report | reserved | returned, open through reviewed release |
| report | returned / cancelled | Terminal in MVP; correction requires audited administrative process |
| claim | submitted | under_review, withdrawn, superseded |
| claim | under_review | needs_information, approved, rejected, withdrawn, superseded |
| claim | needs_information | under_review, withdrawn, rejected, superseded |
| claim | approved | ready_for_collection, under_review, withdrawn, superseded |
| claim | ready_for_collection | returned, under_review, withdrawn, superseded |
| claim | returned / rejected / withdrawn / superseded | Terminal |
| processing | queued | running |
| processing | running | succeeded, retry_wait, failed |
| processing | retry_wait | queued |

Student controls: report/edit permitted fields, cancel open report, submit/withdraw own claim, answer requests. Staff controls: review, custody, reservation and return. Jobs control processing only. Status values alone never grant permission.

## Example demo script
Sign in as a fictional student → report black headphones lost near Library → show another fictional found report → inspect match reasons → submit “blue star sticker inside the left ear cup” privately → switch to clearly labelled demo staff → record custody → approve → issue code → check claimant and code → record return. Then show notebook with no match and a rejected claim. Explain which functions are simulated.
