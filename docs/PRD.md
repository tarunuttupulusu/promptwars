# Product requirements document
Version 1.0 · Target implementation · Foundry

## Product problem and outcome
Lost belongings are reported in disconnected chats, spreadsheets and security-desk registers. Foundry joins those records into a campus inventory, proposes evidence-backed matches and supports a private, staff-confirmed recovery.

Success means a real handover is completed correctly, not merely that two pictures look similar. Existing commercial products already offer lost-and-found matching; differentiation is a usable campus workflow and measurable quality, not a claim of invention.

## Personas
| Persona | Need | Primary action |
|---|---|---|
| Student who lost an item | Recover it without exposing private information | Report, review suggestions, submit proof |
| Student who found an item | Submit quickly and transfer custody | Report, deposit at staff desk |
| Campus staff | Review claims and release the correct item | Compare evidence and confirm handover |
| Campus administrator | Maintain locations and accountable permissions | Approve memberships and manage staff |

## Scope
P0: verified login; campus membership; lost/found forms; private photos; safe listing board; search/filter; baseline matching; private claims; staff review; notifications inbox; secure handover; audit trail.
P1: vision extraction; semantic retrieval; LangGraph checkpoints; automatic re-matching; optional email adapter; multilingual normalization when supported by the chosen model.
Later: dedicated image embeddings, campus maps, analytics, QR report entry points.
Out of scope: GPS/IMEI tracking, remote device access, face recognition, CCTV matching, courier commerce, native mobile apps and training a custom vision model.

## Requirements and acceptance criteria
| ID | Requirement | Pass condition |
|---|---|---|
| AUTH-01 | Signup/login/reset/logout with Supabase Auth | Verified session required; logout clears protected state; reset responses avoid account enumeration |
| AUTH-02 | Campus access | Verified email alone does not grant campus membership; membership approval or trusted institution invite required |
| REP-01 | Lost/found report | Title, category, description, campus, location and approximate event interval saved without requiring a photo |
| REP-02 | Image intake | Up to 3 JPEG/PNG/WebP files, proposed maximum 5 MB each; server validates bytes; raw objects remain private |
| REP-03 | Edit report | Owner can edit permitted fields; version increments and re-matching runs; edits cannot alter owner, campus or return state |
| LIST-01 | Safe discovery | Same-campus members see only approved listing fields and previews; removed projection disappears from subsequent queries |
| MATCH-01 | Candidate retrieval | Opposite types, same campus, open state; show up to 3 useful candidates with supporting and conflicting evidence |
| MATCH-02 | Uncertainty | No candidate is preferable to a forced answer; score is not an ownership probability |
| CLAIM-01 | Private proof | Claimant can submit non-public evidence; finder cannot read claimant evidence |
| STAFF-01 | Review | Staff can request information, approve or reject with audit record; student cannot call those actions |
| RETURN-01 | Handover | Approved claim, verified custody and unexpired one-use code required; completion closes both reports atomically |
| NOTIFY-01 | Inbox | Match/claim/collection events produce persistent recipient-only notifications; retries do not duplicate |
| DEMO-01 | Honest demo | Fictional data and simulated services labelled; role switcher cannot authorise production APIs |

## Website information architecture
Welcome, auth, discovery board, report wizard, item details, my reports, match workspace, my claims, inbox, profile, staff desk and campus administration.
Report wizard: item details → location/time → optional photos/private clues → review.
Match workspace: chosen lost report → candidate evidence → claim action. Do not expose another user's raw report or identifying clues in the comparison.
Staff desk: inventory, custody, review queue, collection sessions, audit history. Staff cannot approve or release their own claims; route those to a different authorised reviewer.

## UI specification
Forest #163D32, green #216B50, lime #D9EE98, background #F7F9F6, text #172E26. Use restrained borders, readable body text, visible focus and large item images. Desktop sidebar; compact mobile navigation. Include loading, invalid-input, no-result, offline/error and success states. Respect reduced motion. Do not invent statistics or testimonials.

## Operational requirements
Proposed targets: report acknowledgement within 2 seconds excluding upload; most asynchronous processing within 60 seconds under the agreed test load. These are goals, not measured guarantees. Provider failure must leave the report saved and searchable through the baseline.
Never publish raw IDs, serial numbers or personal contact details. Keep private evidence outside searchable text/embeddings. Notify users of AI processing before sending a photo to the configured provider.
Retention and deletion periods must be approved by the institution before production; do not invent a legal retention period.

## Metrics
Track completion of report forms, top-3 retrieval recall, notification precision, no-match correctness, false ownership approvals, time to first useful match and time to confirmed return. Measure model cost/latency per report. Start with 30–50 labelled fictional pairs plus unrelated distractors; split by physical object.

## Release scope and decisions
Begin with one campus and one staff collection desk. Require approved membership; optional institutional-domain auto-enrolment is off until a trusted domain list is configured. Email delivery is optional and disabled without credentials. Exact AI provider, hosting budget and retention period are deployment decisions, not blockers for an honest demo.
