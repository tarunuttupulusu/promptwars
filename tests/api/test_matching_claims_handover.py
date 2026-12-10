from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier

from services.api.app.store import DEMO_CAMPUS, DEMO_DESK, DEMO_LIBRARY, demo_id, instant
from tests.api.conftest import auth_headers, create_report_via_api


def test_t07_t08_t09_bidirectional_matching_no_match_and_no_auto_approval(client):
    # T08: No compatible item -> empty candidates, report remains open
    notebook = create_report_via_api(
        client,
        "alice",
        kind="lost",
        title="Spiral grid notebook",
        description="A5 graph notebook with physics formulas.",
        category="stationery",
        brand="Muji",
        colour="Kraft",
    )
    no_match = client.get(f"/api/v1/reports/{notebook['id']}/matches", headers=auth_headers("alice"))
    assert no_match.status_code == 200
    assert no_match.json()["results"] == []

    # T07 Order 1: Lost report created FIRST, found report created & published LATER
    lost_watch = create_report_via_api(
        client,
        "alice",
        kind="lost",
        title="Casio digital wristwatch",
        description="Black resin strap digital watch lost near library booths.",
        category="accessories",
        brand="Casio",
        colour="Black",
    )
    assert client.get(f"/api/v1/reports/{lost_watch['id']}/matches", headers=auth_headers("alice")).json()["results"] == []

    found_watch = create_report_via_api(
        client,
        "bob",
        kind="found",
        title="Casio digital wristwatch",
        description="Black resin strap digital watch found near library booths.",
        category="accessories",
        brand="Casio",
        colour="Black",
    )
    # Not published yet -> still hidden from Alice's matches
    assert client.get(f"/api/v1/reports/{lost_watch['id']}/matches", headers=auth_headers("alice")).json()["results"] == []

    pub = client.post(
        f"/api/v1/staff/listings/{found_watch['id']}/moderate",
        json={"action": "publish", "expected_version": found_watch["row_version"]},
        headers=auth_headers("sam", "pub-watch"),
    )
    assert pub.status_code == 200

    # Now Alice receives candidate AND inbox notification
    matches_after = client.get(f"/api/v1/reports/{lost_watch['id']}/matches", headers=auth_headers("alice")).json()
    assert len(matches_after["results"]) == 1
    assert matches_after["results"][0]["listing_id"] == found_watch["id"]
    assert matches_after["results"][0]["requires_staff_review"] is True

    inbox = client.get("/api/v1/notifications", params={"campus_id": DEMO_CAMPUS}, headers=auth_headers("alice")).json()
    assert any(n["type"] == "match.suggested" and n["target_id"] == lost_watch["id"] for n in inbox["items"])

    # T07 Order 2: Found published FIRST (seed demo-headphones), lost created LATER
    lost_phones = create_report_via_api(
        client,
        "alice",
        kind="lost",
        title="Black wireless headphones",
        description="Over-ear headphones in a soft case.",
        category="electronics",
    )
    phones_matches = client.get(f"/api/v1/reports/{lost_phones['id']}/matches", headers=auth_headers("alice")).json()
    assert any(m["listing_id"] == demo_id("report/demo-headphones") for m in phones_matches["results"])

    # T09: High similarity score never auto-approves ownership; both reports stay open
    assert client.get(f"/api/v1/reports/{lost_phones['id']}", headers=auth_headers("alice")).json()["state"] == "open"
    assert client.get(f"/api/v1/reports/{demo_id('report/demo-headphones')}", headers=auth_headers("bob")).json()["state"] == "open"


def test_t10_idempotency_replay_and_conflict(client):
    payload = {
        "campus_id": DEMO_CAMPUS,
        "kind": "lost",
        "title": "Blue steel bottle",
        "description": "Insulated bottle left in cafeteria.",
        "category": "drinkware",
        "event_start": "2026-12-10T03:30:00Z",
        "event_end": "2026-12-10T04:30:00Z",
        "event_location_id": DEMO_LIBRARY,
    }
    first = client.post("/api/v1/reports", json=payload, headers=auth_headers("alice", "idem-fixed-key"))
    assert first.status_code == 201
    replay = client.post("/api/v1/reports", json=payload, headers=auth_headers("alice", "idem-fixed-key"))
    assert replay.status_code == 201
    assert replay.json()["id"] == first.json()["id"]

    # Same key with different payload -> 409 IDEMPOTENCY_CONFLICT
    modified = {**payload, "title": "Red steel bottle"}
    conflict_res = client.post("/api/v1/reports", json=modified, headers=auth_headers("alice", "idem-fixed-key"))
    assert conflict_res.status_code == 409
    assert conflict_res.json()["error"]["code"] == "IDEMPOTENCY_CONFLICT"

    # Missing key on required endpoint -> 400
    missing_key = client.post("/api/v1/reports", json=payload, headers=auth_headers("alice"))
    assert missing_key.status_code == 400


def test_t12_t13_t15_t16_t17_t18_t19_t21_full_recovery_custody_pickup_race_and_isolation(client):
    # Alice loses headphones; matches seeded found report by Bob
    lost = create_report_via_api(
        client,
        "alice",
        kind="lost",
        title="Black wireless headphones",
        description="Over-ear headphones in a soft case.",
        category="electronics",
    )
    found_id = demo_id("report/demo-headphones")

    # Finder Bob cannot claim his own found item
    bob_lost = create_report_via_api(
        client,
        "bob",
        kind="lost",
        title="Black wireless headphones",
        description="Over-ear headphones.",
        category="electronics",
    )
    bob_self_claim = client.post(
        "/api/v1/claims",
        json={"lost_report_id": bob_lost["id"], "found_report_id": found_id},
        headers=auth_headers("bob", "bob-self-claim"),
    )
    assert bob_self_claim.status_code == 403

    # Alice submits private claim
    claim = client.post(
        "/api/v1/claims",
        json={
            "lost_report_id": lost["id"],
            "found_report_id": found_id,
            "private_evidence": "Blue star sticker inside left ear cup",
        },
        headers=auth_headers("alice", "alice-claim-1"),
    )
    assert claim.status_code == 201
    claim_id = claim.json()["id"]

    # T12: Finder Bob CANNOT read Alice's claim or answers
    assert client.get(f"/api/v1/claims/{claim_id}", headers=auth_headers("bob")).status_code == 404

    # T13: Staff Sam submits a claim of his own -> CANNOT review/approve/handover it
    sam_lost = create_report_via_api(
        client,
        "sam",
        kind="lost",
        title="Black wireless headphones",
        description="Over-ear headphones.",
        category="electronics",
    )
    sam_claim = client.post(
        "/api/v1/claims",
        json={
            "lost_report_id": sam_lost["id"],
            "found_report_id": found_id,
            "private_evidence": "Scratch on headband",
        },
        headers=auth_headers("sam", "sam-claim"),
    )
    assert sam_claim.status_code == 201
    sam_claim_id = sam_claim.json()["id"]

    # Sam's own claim is filtered out of Sam's staff queue & Sam gets 403 if calling start-review
    queue_sam = client.get("/api/v1/staff/queue", headers=auth_headers("sam")).json()
    assert all(c["id"] != sam_claim_id for c in queue_sam["items"])
    assert client.post(
        f"/api/v1/staff/claims/{sam_claim_id}/start-review",
        json={"expected_version": 1},
        headers=auth_headers("sam", "sam-self-review"),
    ).status_code == 403

    # Staff Sam reviews Alice's claim -> requests information -> Alice answers
    started = client.post(
        f"/api/v1/staff/claims/{claim_id}/start-review",
        json={"expected_version": 1},
        headers=auth_headers("sam", "sam-start-alice"),
    )
    assert started.status_code == 200
    assert started.json()["state"] == "under_review"

    req_info = client.post(
        f"/api/v1/staff/claims/{claim_id}/decision",
        json={
            "action": "request_information",
            "expected_version": 2,
            "safe_message": "What colour is the zip pull inside the pouch?",
        },
        headers=auth_headers("sam", "sam-ask-alice"),
    )
    assert req_info.status_code == 200
    assert req_info.json()["state"] == "needs_information"

    # Alice sees question, submits answer, and returns claim to under_review
    alice_detail = client.get(f"/api/v1/claims/{claim_id}", headers=auth_headers("alice")).json()
    assert len(alice_detail["questions"]) == 1
    assert alice_detail["questions"][0]["state"] == "pending"

    answered = client.post(
        f"/api/v1/claims/{claim_id}/evidence",
        json={"private_evidence": "Neon green paracord zip pull"},
        headers=auth_headers("alice", "alice-ans-1"),
    )
    assert answered.status_code == 200
    assert answered.json()["state"] == "under_review"
    assert client.get(f"/api/v1/claims/{claim_id}", headers=auth_headers("alice")).json()["questions"][0]["state"] == "answered"

    # T15: Approve BEFORE staff custody -> state is 'approved' (NOT ready_for_collection), pickup blocked
    approved = client.post(
        f"/api/v1/staff/claims/{claim_id}/decision",
        json={
            "action": "approve",
            "expected_version": 4,
            "safe_message": "Details match.",
            "internal_reason": "Verified sticker and zip pull.",
        },
        headers=auth_headers("sam", "sam-approve-alice"),
    )
    assert approved.status_code == 200
    assert approved.json()["state"] == "approved"

    # Claimant never sees internal_reason
    assert "internal_reason" not in client.get(f"/api/v1/claims/{claim_id}", headers=auth_headers("alice")).json()
    # Staff sees internal_reason
    assert client.get(f"/api/v1/claims/{claim_id}", headers=auth_headers("sam")).json()["internal_reason"] == "Verified sticker and zip pull."

    blocked_pickup = client.post(
        f"/api/v1/claims/{claim_id}/pickup-session",
        json={},
        headers=auth_headers("alice", "pickup-before-custody"),
    )
    assert blocked_pickup.status_code == 409

    # T19: Staff revokes approval -> reservation released, claim back to under_review
    revoked = client.post(
        f"/api/v1/staff/claims/{claim_id}/revoke-approval",
        json={"expected_version": 5, "reason": "Need second visual check"},
        headers=auth_headers("sam", "sam-revoke-alice"),
    )
    assert revoked.status_code == 200
    assert revoked.json()["state"] == "under_review"
    assert client.get(f"/api/v1/reports/{lost['id']}", headers=auth_headers("alice")).json()["state"] == "open"
    assert client.get(f"/api/v1/listings/{found_id}", headers=auth_headers("alice")).status_code == 200

    # Re-approve Alice's claim (version 6), then record custody -> transitions to ready_for_collection!
    reapproved = client.post(
        f"/api/v1/staff/claims/{claim_id}/decision",
        json={
            "action": "approve",
            "expected_version": 6,
            "safe_message": "Re-verified after check.",
            "internal_reason": "Confirmed match.",
        },
        headers=auth_headers("sam", "sam-reapprove-alice"),
    )
    assert reapproved.status_code == 200
    assert reapproved.json()["state"] == "approved"

    custody = client.post(
        f"/api/v1/staff/reports/{found_id}/custody",
        json={"location_id": DEMO_DESK, "action": "received", "note_private": "Shelf B2"},
        headers=auth_headers("sam", "custody-recv"),
    )
    assert custody.status_code == 201

    ready_claim = client.get(f"/api/v1/claims/{claim_id}", headers=auth_headers("alice")).json()
    assert ready_claim["state"] == "ready_for_collection"

    # Issue pickup session
    pickup1 = client.post(
        f"/api/v1/claims/{claim_id}/pickup-session",
        json={},
        headers=auth_headers("alice", "pickup-1"),
    )
    assert pickup1.status_code == 201
    code1 = pickup1.json()["collection_code"]
    sess1 = pickup1.json()["pickup_session_id"]
    assert len(code1) == 6 and code1.isdigit()

    # Replaying same Idempotency-Key returns same session/code; plaintext is NOT in notifications
    pickup1_replay = client.post(
        f"/api/v1/claims/{claim_id}/pickup-session",
        json={},
        headers=auth_headers("alice", "pickup-1"),
    )
    assert pickup1_replay.status_code == 201
    assert pickup1_replay.json()["pickup_session_id"] == sess1
    assert pickup1_replay.json()["collection_code"] == code1

    alice_inbox = client.get("/api/v1/notifications", params={"campus_id": DEMO_CAMPUS}, headers=auth_headers("alice")).json()
    assert code1 not in str(alice_inbox)

    # T17: Reissuing revokes old session; old code cannot release item
    pickup2 = client.post(
        f"/api/v1/claims/{claim_id}/pickup-session",
        json={},
        headers=auth_headers("alice", "pickup-2"),
    )
    assert pickup2.status_code == 201
    sess2 = pickup2.json()["pickup_session_id"]
    code2 = pickup2.json()["collection_code"]
    assert sess2 != sess1

    old_session_attempt = client.post(
        f"/api/v1/staff/claims/{claim_id}/handover",
        json={
            "pickup_session_id": sess1,
            "collection_code": code1,
            "expected_claim_version": ready_claim["row_version"],
        },
        headers=auth_headers("sam", "handover-old-sess"),
    )
    assert old_session_attempt.status_code == 409

    # T16: 5 wrong code attempts persist failed_attempts and lock out session even for right code
    wrong_code = "000000" if code2 != "000000" else "999999"
    for attempt in range(5):
        bad = client.post(
            f"/api/v1/staff/claims/{claim_id}/handover",
            json={
                "pickup_session_id": sess2,
                "collection_code": wrong_code,
                "expected_claim_version": ready_claim["row_version"],
            },
            headers=auth_headers("sam", f"handover-wrong-{attempt}"),
        )
        assert bad.status_code == 409
        assert bad.json()["error"]["code"] == "INVALID_PICKUP_CODE"

    # 6th attempt with CORRECT code on locked sess2 is rejected
    locked_out = client.post(
        f"/api/v1/staff/claims/{claim_id}/handover",
        json={
            "pickup_session_id": sess2,
            "collection_code": code2,
            "expected_claim_version": ready_claim["row_version"],
        },
        headers=auth_headers("sam", "handover-locked"),
    )
    assert locked_out.status_code == 409

    # T17: Expired session cannot release item
    pickup3 = client.post(
        f"/api/v1/claims/{claim_id}/pickup-session",
        json={},
        headers=auth_headers("alice", "pickup-3"),
    )
    assert pickup3.status_code == 201
    sess3 = pickup3.json()["pickup_session_id"]
    code3 = pickup3.json()["collection_code"]

    with client.app.state.store.connection(write=True) as db:
        db.execute(
            "UPDATE pickup_sessions SET expires_at=? WHERE id=?",
            (instant(datetime.now(UTC) - timedelta(minutes=1)), sess3),
        )
    expired_attempt = client.post(
        f"/api/v1/staff/claims/{claim_id}/handover",
        json={
            "pickup_session_id": sess3,
            "collection_code": code3,
            "expected_claim_version": ready_claim["row_version"],
        },
        headers=auth_headers("sam", "handover-expired"),
    )
    assert expired_attempt.status_code == 409

    # Issue fresh pickup4 for concurrent handover race test (T18)
    pickup4 = client.post(
        f"/api/v1/claims/{claim_id}/pickup-session",
        json={},
        headers=auth_headers("alice", "pickup-4"),
    )
    assert pickup4.status_code == 201
    sess4 = pickup4.json()["pickup_session_id"]
    code4 = pickup4.json()["collection_code"]

    # T18: Simultaneous handover requests -> 1 receipt (200) and 1 conflict (409)
    barrier = Barrier(2)

    def attempt_handover(key_suffix: str):
        barrier.wait(timeout=5)
        return client.post(
            f"/api/v1/staff/claims/{claim_id}/handover",
            json={
                "pickup_session_id": sess4,
                "collection_code": code4,
                "expected_claim_version": ready_claim["row_version"],
            },
            headers=auth_headers("sam", f"handover-race-{key_suffix}"),
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        r1, r2 = list(pool.map(attempt_handover, ["a", "b"]))

    statuses = sorted([r1.status_code, r2.status_code])
    assert statuses == [200, 409], (r1.text, r2.text)
    winner = r1 if r1.status_code == 200 else r2
    winner_key = "handover-race-a" if r1.status_code == 200 else "handover-race-b"

    # Replaying the winner's idempotency key returns original receipt
    replay_handover = client.post(
        f"/api/v1/staff/claims/{claim_id}/handover",
        json={
            "pickup_session_id": sess4,
            "collection_code": code4,
            "expected_claim_version": ready_claim["row_version"],
        },
        headers=auth_headers("sam", winner_key),
    )
    assert replay_handover.status_code == 200
    assert replay_handover.json()["receipt_id"] == winner.json()["receipt_id"]

    # Both reports closed ('returned'), listing hidden, competing claim superseded
    assert client.get(f"/api/v1/reports/{lost['id']}", headers=auth_headers("alice")).json()["state"] == "returned"
    assert client.get(f"/api/v1/reports/{found_id}", headers=auth_headers("bob")).json()["state"] == "returned"
    assert client.get(f"/api/v1/listings/{found_id}", headers=auth_headers("alice")).status_code == 404
    assert client.get(f"/api/v1/claims/{sam_claim_id}", headers=auth_headers("sam")).json()["state"] == "superseded"

    # Consumed code cannot be reused
    assert client.post(
        f"/api/v1/staff/claims/{claim_id}/handover",
        json={
            "pickup_session_id": sess4,
            "collection_code": code4,
            "expected_claim_version": ready_claim["row_version"] + 1,
        },
        headers=auth_headers("sam", "handover-consumed"),
    ).status_code == 409

    # T21: Recipient-scoped notifications & read isolation
    alice_inbox = client.get("/api/v1/notifications", params={"campus_id": DEMO_CAMPUS}, headers=auth_headers("alice")).json()
    assert len(alice_inbox["items"]) >= 1
    notif_id = alice_inbox["items"][0]["id"]
    # Staff Sam cannot mark Alice's notification read
    assert client.post(
        f"/api/v1/notifications/{notif_id}/read",
        json={},
        headers=auth_headers("sam", "read-other-notif"),
    ).status_code == 404
    read_res = client.post(
        f"/api/v1/notifications/{notif_id}/read",
        json={},
        headers=auth_headers("alice", "read-own-notif"),
    )
    assert read_res.status_code == 200
    assert read_res.json()["read_at"] is not None


def test_t14_concurrent_claim_approvals_only_one_reserves_item(client):
    found = create_report_via_api(
        client,
        "sam",
        kind="found",
        title="Charcoal USB-C power bank",
        description="20000mAh power bank found in cafeteria.",
        category="electronics",
        brand="Anker",
        colour="Charcoal",
    )
    client.post(
        f"/api/v1/staff/listings/{found['id']}/moderate",
        json={"action": "publish", "expected_version": found["row_version"]},
        headers=auth_headers("sam", "pub-pb"),
    )

    lost_a = create_report_via_api(
        client,
        "alice",
        kind="lost",
        title="Anker power bank",
        description="Charcoal 20000mAh power bank.",
        category="electronics",
    )
    lost_b = create_report_via_api(
        client,
        "bob",
        kind="lost",
        title="Charcoal power bank",
        description="Anker power bank lost in cafeteria.",
        category="electronics",
    )

    claim_a = client.post(
        "/api/v1/claims",
        json={"lost_report_id": lost_a["id"], "found_report_id": found["id"], "private_evidence": "Sticker A"},
        headers=auth_headers("alice", "race-ca"),
    ).json()
    claim_b = client.post(
        "/api/v1/claims",
        json={"lost_report_id": lost_b["id"], "found_report_id": found["id"], "private_evidence": "Sticker B"},
        headers=auth_headers("bob", "race-cb"),
    ).json()

    client.post(
        f"/api/v1/staff/claims/{claim_a['id']}/start-review",
        json={"expected_version": 1},
        headers=auth_headers("ada", "race-rev-a"),
    )
    client.post(
        f"/api/v1/staff/claims/{claim_b['id']}/start-review",
        json={"expected_version": 1},
        headers=auth_headers("ada", "race-rev-b"),
    )

    barrier = Barrier(2)

    def approve(cid: str):
        barrier.wait(timeout=5)
        return client.post(
            f"/api/v1/staff/claims/{cid}/decision",
            json={"action": "approve", "expected_version": 2, "safe_message": "Approved", "internal_reason": "Checked"},
            headers=auth_headers("ada", f"race-app-{cid}"),
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        res_a, res_b = list(pool.map(approve, [claim_a["id"], claim_b["id"]]))

    assert sorted([res_a.status_code, res_b.status_code]) == [200, 409]


def test_t19_claim_withdraw_releases_reservation_and_admin_health(client):
    lost = create_report_via_api(client, "alice", kind="lost", title="Black wireless headphones", description="Over-ear headphones.")
    found_id = demo_id("report/demo-headphones")
    claim = client.post(
        "/api/v1/claims",
        json={"lost_report_id": lost["id"], "found_report_id": found_id, "private_evidence": "Star sticker"},
        headers=auth_headers("alice", "wd-claim"),
    ).json()
    client.post(
        f"/api/v1/staff/claims/{claim['id']}/start-review",
        json={"expected_version": 1},
        headers=auth_headers("sam", "wd-rev"),
    )
    client.post(
        f"/api/v1/staff/claims/{claim['id']}/decision",
        json={"action": "approve", "expected_version": 2, "safe_message": "OK", "internal_reason": "OK"},
        headers=auth_headers("sam", "wd-app"),
    )
    assert client.get(f"/api/v1/listings/{found_id}", headers=auth_headers("bob")).status_code == 404

    withdrawn = client.post(
        f"/api/v1/claims/{claim['id']}/withdraw",
        json={"expected_version": 3},
        headers=auth_headers("alice", "wd-do"),
    )
    assert withdrawn.status_code == 200
    assert withdrawn.json()["state"] == "withdrawn"
    assert client.get(f"/api/v1/reports/{lost['id']}", headers=auth_headers("alice")).json()["state"] == "open"
    assert client.get(f"/api/v1/listings/{found_id}", headers=auth_headers("bob")).status_code == 200

    # Admin health endpoint returns safe job counts (no private evidence)
    health = client.get("/api/v1/admin/health", headers=auth_headers("ada"))
    assert health.status_code == 200
    assert "jobs" in health.json()
    # Student cannot access admin health
    assert client.get("/api/v1/admin/health", headers=auth_headers("alice")).status_code == 403


def test_intelligent_synonym_matching_features_and_suggested_questions(client):
    # Synonym + colour-alias match: "Charcoal earbuds" matches seeded "Black wireless headphones"
    lost = create_report_via_api(
        client,
        "alice",
        kind="lost",
        title="Charcoal wireless earbuds",
        description="Misplaced wireless audio set inside a small pouch.",
        category="electronics",
        colour="Charcoal",
    )
    assert lost["processing_state"] == "succeeded"

    matches = client.get(f"/api/v1/reports/{lost['id']}/matches", headers=auth_headers("alice")).json()
    assert matches["engine"] == "intelligent-v2"
    assert any(m["listing_id"] == demo_id("report/demo-headphones") for m in matches["results"])
    top = next(m for m in matches["results"] if m["listing_id"] == demo_id("report/demo-headphones"))
    assert top["evidence_coverage"] in ("partial", "strong")

    # Extracted features stored safely in report_features
    with client.app.state.store.connection() as db:
        row = db.execute(
            "SELECT extraction_model, attributes FROM report_features WHERE report_id=? AND embedding_model='canonical-synonym-v2'",
            (lost["id"],),
        ).fetchone()
        assert row is not None
        assert row["extraction_model"] == "intelligent-nlp-v2"

    # Submit claim and verify staff suggested questions endpoint (student denied, staff allowed)
    claim = client.post(
        "/api/v1/claims",
        json={"lost_report_id": lost["id"], "found_report_id": demo_id("report/demo-headphones"), "private_evidence": "Blue sticker"},
        headers=auth_headers("alice", "intel-claim"),
    ).json()
    assert client.get(f"/api/v1/staff/claims/{claim['id']}/suggested-questions", headers=auth_headers("alice")).status_code == 403
    sq = client.get(f"/api/v1/staff/claims/{claim['id']}/suggested-questions", headers=auth_headers("sam"))
    assert sq.status_code == 200
    assert 1 <= len(sq.json()["questions"]) <= 3
    assert sq.json()["source"] == "intelligent-assistant-v2"
