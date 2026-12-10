# Runtime AI agent architecture
Version 1.0 · Application agents, distinct from the development agent in AGENTS.md

## Design principle
Use bounded workflow nodes with explicit data contracts. An LLM can describe evidence and propose questions; it cannot decide permissions, approve ownership or complete a handover. Agent names describe responsibilities, not a requirement for five model subscriptions or services.

| Node | Input | Output | Tools and restrictions |
|---|---|---|---|
| Intake | Actor-authorised report version | Validated normalized fields and missing-field requests | Schema validation, campus alias lookup; no role mutation |
| Evidence | Approved image access and descriptive text | Structured attributes, source and uncertainty | Vision adapter; no arbitrary URL/network tools |
| Matching | Normalized features and scoped candidates | Ranked pairs, reasons, contradictions | Scoped SQL/vector search and deterministic scoring |
| Verification | Claim evidence references and safe candidate metadata | Non-leading questions and staff-only evidence summary | Question adapter; cannot disclose expected values to claimant |
| Recovery | Authorised staff decision event | Workflow transition requests and safe notification event | Narrow domain procedures; no model-based ownership decision |

## Shared state contract
workflow_id, campus_id, report_id, report_version, claim_id nullable, graph_thread_id, stage, feature_version, candidate_ids, score_breakdowns, uncertainty_flags, required_information, decision_event_id nullable, attempts, error_code, updated_at.
Keep private evidence as references, not full text in general checkpoint/log payloads. If a node requires private text, retrieve it under a dedicated service scope and keep its output staff-only. Persist state using the selected LangGraph checkpoint backend with database isolation.

## Graph execution
Submission transaction enqueues a unique report-version job. Intake → Evidence → Matching. A good candidate creates a safe inbox event; no candidate ends this run successfully and waits for new reports. Claim creation starts a separate claim thread: Verification → human-review interrupt → Recovery after an authorised decision. Binding a thread ID is not permission: API checks actor, campus, claim version and decision before resume.
On resume, affected node code can execute again. Put external effects in idempotent operations and do not place unguarded sends or approvals before an interrupt. Do not use a client-provided “approved” string as sufficient approval.

## Extraction schema
Each attribute has value (nullable), source (user/image/model), source_reference, confidence_label (low/medium/high) and correction_version. Attributes include category, colour, brand, material, model and visible distinctive features. Model output must pass strict schema validation. Reject unexpected fields. OCR text that contains private IDs is not copied into public descriptions or generic embeddings.

## Matching specification
Baseline: category agreement, token similarity, alias-aware location and event intervals. The existing UI demo uses 35 category points, up to 35 word points, 20 exact-location points and 10 near-date points; preserve that only in demo mode.
Production starting experiment: 50% semantic text/caption similarity, 20% structured attribute agreement, 20% location compatibility, 10% time compatibility. These are tunable initial weights, not measured accuracy. A later image model requires a separately versioned scoring configuration. Normalize available signals, renormalize missing ones, retain an evidence-coverage label and apply contradiction penalties. Category-only matches must not trigger confident alerts.
Retrieve same-campus unresolved opposite-type records. Preserve candidate versions. Similarity is not ownership probability. Return up to three candidates over a validation-selected threshold; otherwise no strong match. Private verification clues cannot be used to write public explanations.

## Tool contracts
retrieve_candidates(campus_id, report_id, version) returns authorised safe candidates; campus scope supplied by trusted context, not model choice.
write_match(pair, versions, scoring_version, evidence) verifies versions still current and upserts unique pair.
propose_questions(claim_id, allowed_evidence_refs) returns text without expected answers.
request_information(claim_id, safe_question) creates event only after validation.
resume_after_review(claim_id, decision_event_id) loads a verified server-recorded staff decision.
No generic execute_sql, filesystem shell, email-anyone or arbitrary HTTP tool is exposed to models.

## Failures and retries
Transient provider errors: retry up to three attempts with backoff and jitter. Invalid model JSON: one bounded repair attempt, then fallback/manual review. No photo: skip vision normally. Missing credentials: labelled demo or baseline mode. Stale version: discard results and queue latest version. Notification error: retry delivery separately from matching. Repeated failure: mark actionable failed state and expose a safe retry action to staff.

## Evaluation
Compare baseline and semantic retrieval using labelled object-disjoint test data. Track top-1/top-3 recall, alert precision and correct abstentions. Include identical devices, no photo, multilingual descriptions, stale reports and misleading OCR instructions. Human review accuracy is measured separately from retrieval. Store scoring/model versions with results and monitor latency and cost.

## Reference
LangGraph interrupts and resume behaviour: https://docs.langchain.com/oss/python/langgraph/interrupts
The graph, scope and contracts above are project-specific design decisions.
