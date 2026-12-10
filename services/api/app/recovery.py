"""Claim submission, staff verification review, physical custody tracking, and atomic pickup handover."""

import hashlib
import hmac
import json
import secrets
from datetime import UTC, datetime, timedelta

from .intelligence import suggest_verification_questions
from .inventory import Inventory, safe_text
from .schemas import ClaimOut
from .store import DomainError, conflict, denied, instant, missing, now, paginate, uid

EDITABLE = ("submitted", "under_review", "needs_information")
RESERVED = ("approved", "ready_for_collection")
MAX_ATTEMPTS = 5


class InvalidPickup(DomainError):
    """Conflict error returned when a pickup code fails verification or exceeds attempts."""

    def __init__(self):
        super().__init__(409, "INVALID_PICKUP_CODE", "The pickup code is invalid or expired.")


def claim_out(row):
    """Serialize a claim row into the validated API schema."""
    return ClaimOut.model_validate(dict(row)).model_dump(mode="json")


def code_hash(code, salt):
    """Derive a salted PBKDF2-HMAC-SHA256 digest for a 6-digit pickup code."""
    return hashlib.pbkdf2_hmac("sha256", code.encode(), salt, 210_000)


def collection_code(key, salt):
    # Reconstruct only for an authenticated idempotent issuance replay.
    # Rejection sampling preserves an even distribution over one million values.
    counter = 0
    while True:
        digest = hmac.digest(key, b"pickup:" + salt + counter.to_bytes(4, "big"), "sha256")
        value = int.from_bytes(digest[:4], "big")
        if value < (2**32 // 1_000_000) * 1_000_000:
            return f"{value % 1_000_000:06}"
        counter += 1


class Recovery:
    def __init__(self, domain):
        self.d = domain
        self.inventory = Inventory(domain)

    def claim_event(self, claim, event, title, message):
        self.d.event(claim["campus_id"], "claim", claim["id"], event,
                     f'{event}:{claim["id"]}:{claim["row_version"]}', [claim["claimant_id"]], title, message)

    def append_evidence(self, claim, text):
        evidence_id = uid()
        self.d.put("INSERT INTO private_evidence(id,report_id,claim_id,author_id,body,created_at) VALUES (?,NULL,?,?,?,?)",
                   (evidence_id, claim["id"], self.d.actor, text, now()))
        return evidence_id

    def create(self, data):
        lost = self.d.report(data.lost_report_id, owner=True)
        found_listing = self.inventory.published(data.found_report_id)
        found = self.d.one("SELECT * FROM reports WHERE id=?", (found_listing["report_id"],))
        if found["campus_id"] != lost["campus_id"]:
            raise missing()
        if found["reporter_id"] == self.d.actor:
            raise denied()
        if lost["kind"] != "lost" or found["kind"] != "found" or lost["state"] != "open" or found["state"] != "open":
            raise conflict("Choose an open lost report and a published found item.")
        if self.d.one(
            """SELECT 1 FROM claims WHERE claimant_id=? AND found_report_id=?
               AND state IN ('submitted','under_review','needs_information','approved','ready_for_collection')""",
            (self.d.actor, found["id"]),
        ):
            raise conflict("You already have an active claim for this item.")
        match = self.inventory.pair(lost, found, forced=True)
        claim_id, timestamp = uid(), now()
        self.d.put(
            """INSERT INTO claims(id,match_id,campus_id,lost_report_id,found_report_id,claimant_id,state,
                  lost_version,found_version,created_at,updated_at) VALUES (?,?,?,?,?,?,'submitted',?,?,?,?)""",
            (claim_id, match["id"], lost["campus_id"], lost["id"], found["id"], self.d.actor,
             lost["row_version"], found["row_version"], timestamp, timestamp),
        )
        claim = self.d.claim(claim_id, owner=True)
        if data.private_evidence:
            self.append_evidence(claim, data.private_evidence)
        self.claim_event(claim, "claim.submitted", "Claim submitted", "Campus staff can now review your claim.")
        return claim_out(claim)

    def custody_label(self, found_id, found_state):
        if found_state == "reserved":
            return "reserved"
        if found_state == "returned":
            return "released"
        custody = self.custody_status(found_id)
        if not custody:
            return "awaiting_deposit"
        if custody["action"] in ("received", "moved"):
            return "in_custody"
        if custody["action"] == "missing":
            return "missing"
        return "released"

    def claim_dto(self, row, *, include_staff_fields=False):
        result = claim_out(row)
        lost = self.d.one("SELECT title FROM reports WHERE id=?", (row["lost_report_id"],))
        found = self.d.one("SELECT title,state FROM reports WHERE id=?", (row["found_report_id"],))
        claimant = self.d.one("SELECT display_name FROM profiles WHERE user_id=?", (row["claimant_id"],))
        result["lost_title"] = lost["title"] if lost else ""
        result["found_title"] = safe_text(found["title"]) if found else ""
        result["claimant_name"] = claimant["display_name"] if claimant else "Campus Member"
        result["custody_status"] = self.custody_label(row["found_report_id"], found["state"] if found else "open")
        result["questions"] = [dict(q) for q in self.d.all(
            "SELECT id,claim_id,question_text,creator_type,state,created_at FROM verification_questions WHERE claim_id=? ORDER BY created_at,id",
            (row["id"],),
        )]
        if include_staff_fields:
            ev_rows = self.d.all(
                "SELECT id,body,created_at FROM private_evidence WHERE claim_id=? ORDER BY created_at",
                (row["id"],),
            )
            result["internal_reason"] = row["internal_reason"]
        else:
            ev_rows = self.d.all(
                "SELECT id,body,created_at FROM private_evidence WHERE claim_id=? AND author_id=? ORDER BY created_at",
                (row["id"], self.d.actor),
            )
        result["private_evidence_summaries"] = [
            {"id": ev["id"], "body_preview": ev["body"], "created_at": ev["created_at"]} for ev in ev_rows
        ]
        session = self.d.one(
            """SELECT id,claim_id,expires_at,failed_attempts,revoked_at,consumed_at,issued_at
               FROM pickup_sessions WHERE claim_id=? ORDER BY issued_at DESC,id DESC LIMIT 1""",
            (row["id"],),
        )
        if session:
            result["pickup_session"] = {
                **dict(session),
                "max_attempts": MAX_ATTEMPTS,
                "active": bool(
                    not session["revoked_at"]
                    and not session["consumed_at"]
                    and session["expires_at"] > now()
                    and session["failed_attempts"] < MAX_ATTEMPTS
                ),
            }
        else:
            result["pickup_session"] = None
        receipt = self.d.one(
            """SELECT h.id,h.claim_id,h.found_report_id,h.lost_report_id,h.completed_at,p.display_name AS staff_name
               FROM handovers h JOIN profiles p ON p.user_id=h.staff_id WHERE h.claim_id=?""",
            (row["id"],),
        )
        result["handover_receipt"] = {
            "receipt_id": receipt["id"],
            "claim_id": receipt["claim_id"],
            "found_report_id": receipt["found_report_id"],
            "lost_report_id": receipt["lost_report_id"],
            "completed_at": receipt["completed_at"],
            "safe_item_title": result["found_title"],
            "staff_display_name": receipt["staff_name"],
        } if receipt else None
        return result

    def mine(self, campus_id, limit, cursor):
        campus = self.d.campus(campus_id)["campus_id"]
        return paginate([self.claim_dto(row, include_staff_fields=False) for row in self.d.all(
            "SELECT * FROM claims WHERE campus_id=? AND claimant_id=? ORDER BY created_at DESC,id",
            (campus, self.d.actor),
        )], limit, cursor)

    def detail(self, claim_id):
        claim = self.d.claim(claim_id)
        result = claim_out(claim)
        if claim["claimant_id"] == self.d.actor:
            result["evidence"] = [dict(row) for row in self.d.all(
                "SELECT id,body,created_at FROM private_evidence WHERE claim_id=? AND author_id=? ORDER BY created_at",
                (claim["id"], self.d.actor),
            )]
        else:
            self.d.audit(claim["campus_id"], "claim.evidence_access", "claim", claim["id"])
            result["evidence"] = [dict(row) for row in self.d.all(
                "SELECT id,body,created_at FROM private_evidence WHERE claim_id=? ORDER BY created_at", (claim["id"],),
            )]
            result["internal_reason"] = claim["internal_reason"]
        receipt = self.d.one("SELECT id,completed_at FROM handovers WHERE claim_id=?", (claim["id"],))
        if receipt:
            result["receipt"] = {"receipt_id": receipt["id"], "completed_at": receipt["completed_at"]}
        result["questions"] = [dict(row) for row in self.d.all(
            "SELECT id,claim_id,question_text,creator_type,state,created_at FROM verification_questions WHERE claim_id=? ORDER BY created_at,id",
            (claim["id"],),
        )]
        session = self.d.one(
            """SELECT id,claim_id,expires_at,failed_attempts,revoked_at,consumed_at,issued_at
               FROM pickup_sessions WHERE claim_id=? ORDER BY issued_at DESC,id DESC LIMIT 1""",
            (claim["id"],),
        )
        if session:
            result["pickup_session"] = {
                **dict(session),
                "max_attempts": MAX_ATTEMPTS,
                "active": bool(
                    not session["revoked_at"]
                    and not session["consumed_at"]
                    and session["expires_at"] > now()
                    and session["failed_attempts"] < MAX_ATTEMPTS
                ),
            }
        return result

    def evidence(self, claim_id, data):
        claim = self.d.claim(claim_id, owner=True)
        if claim["state"] not in EDITABLE:
            raise conflict("This claim cannot receive evidence.")
        self.append_evidence(claim, data.private_evidence)
        self.d.put("UPDATE verification_questions SET state='answered' WHERE claim_id=? AND state='pending'", (claim["id"],))
        state = "under_review" if claim["state"] == "needs_information" else claim["state"]
        self.d.put("UPDATE claims SET state=?,row_version=row_version+1,updated_at=? WHERE id=?", (state, now(), claim["id"]))
        return claim_out(self.d.claim(claim_id, owner=True))

    def change_state(self, claim, state, *, staff=False, public=None, internal=None, set_reviewer=False):
        reviewer = self.d.actor if set_reviewer else claim["reviewer_id"]
        approved_at = now() if state in RESERVED else None
        self.d.put(
            """UPDATE claims SET state=?,reviewer_id=?,public_reason=?,internal_reason=?,approved_at=?,
               row_version=row_version+1,updated_at=? WHERE id=?""",
            (state, reviewer, public, internal, approved_at, now(), claim["id"]),
        )
        return self.d.claim(claim["id"], staff=staff, owner=not staff)

    def review(self, claim_id, data):
        claim = self.d.claim(claim_id, staff=True)
        self.d.version(claim, data.expected_version)
        if claim["state"] != "submitted":
            raise conflict("Only submitted claims can begin review.")
        reviewed = self.change_state(claim, "under_review", staff=True, set_reviewer=True)
        self.d.audit(claim["campus_id"], "claim.review_started", "claim", claim["id"])
        return claim_out(reviewed)

    def custody_status(self, report_id):
        return self.d.one(
            "SELECT action,location_id FROM custody_events WHERE found_report_id=? ORDER BY created_at DESC,id DESC LIMIT 1",
            (report_id,),
        )

    def in_custody(self, report_id):
        custody = self.custody_status(report_id)
        return custody is not None and custody["action"] in ("received", "moved")

    def decision(self, claim_id, data):
        claim = self.d.claim(claim_id, staff=True)
        self.d.version(claim, data.expected_version)
        public = safe_text(data.safe_message) if data.safe_message else None
        if data.action == "approve":
            if claim["state"] != "under_review":
                raise conflict("The claim must be under review.")
            if not self.d.one("SELECT 1 FROM private_evidence WHERE claim_id=?", (claim["id"],)):
                raise conflict("Review claimant evidence before approving.")
            lost, found = self.open_pair(claim)
            self.d.put(
                """UPDATE reports SET state='reserved',reserved_claim_id=?,row_version=row_version+1,updated_at=?
                   WHERE id IN (?,?)""",
                (claim["id"], now(), lost["id"], found["id"]),
            )
            ready = self.in_custody(found["id"])
            state = "ready_for_collection" if ready else "approved"
            title = "Ready for collection" if ready else "Claim approved"
            message = "Request your pickup code." if ready else "Campus staff are arranging custody."
        elif data.action == "reject":
            if claim["state"] not in ("under_review", "needs_information"):
                raise conflict("This claim cannot be rejected from its current state.")
            state, title, message = "rejected", "Claim decision", "Open your claim to read the review outcome."
        else:
            if claim["state"] != "under_review":
                raise conflict("This claim must be under review.")
            self.d.put(
                "INSERT INTO verification_questions(id,claim_id,question_text,creator_type,state,created_at) VALUES (?,?,?,?,?,?)",
                (uid(), claim["id"], public, "staff", "pending", now()),
            )
            state, title, message = "needs_information", "Information requested", "Open your claim to see the request."
        result = self.change_state(claim, state, staff=True, public=public, internal=data.internal_reason, set_reviewer=True)
        self.d.audit(claim["campus_id"], f"claim.{state}", "claim", claim["id"])
        self.claim_event(result, f"claim.{state}", title, message)
        return claim_out(result)

    def suggested_questions(self, claim_id):
        claim = self.d.claim(claim_id, staff=True)
        found = self.d.one("SELECT category,brand,colour,model FROM reports WHERE id=?", (claim["found_report_id"],))
        match = self.d.one("SELECT evidence FROM matches WHERE id=?", (claim["match_id"],))
        evidence = json.loads(match["evidence"]) if match and match["evidence"] else {}
        attrs = {k: found[k] for k in ("brand", "colour", "model") if found and found[k]}
        questions = suggest_verification_questions(
            found["category"] if found else "other",
            attrs,
            evidence.get("missing") or [],
        )
        return {"claim_id": claim["id"], "questions": questions, "source": "intelligent-assistant-v2"}

    def open_pair(self, claim):
        lost = self.d.one("SELECT * FROM reports WHERE id=?", (claim["lost_report_id"],))
        found = self.d.one("SELECT * FROM reports WHERE id=?", (claim["found_report_id"],))
        if any(
            row["state"] != "open" or row["campus_id"] != claim["campus_id"] or row["row_version"] != claim[version]
            for row, version in [(lost, "lost_version"), (found, "found_version")]
        ):
            raise conflict("One of the reports has changed or is reserved.")
        return lost, found

    def revoke_sessions(self, claim_id):
        self.d.put("UPDATE pickup_sessions SET revoked_at=? WHERE claim_id=? AND revoked_at IS NULL AND consumed_at IS NULL",
                   (now(), claim_id))

    def release(self, claim):
        self.revoke_sessions(claim["id"])
        rows = self.d.all("SELECT id FROM reports WHERE reserved_claim_id=? AND state='reserved'", (claim["id"],))
        self.d.put(
            """UPDATE reports SET state='open',reserved_claim_id=NULL,row_version=row_version+1,updated_at=?
               WHERE reserved_claim_id=? AND state='reserved'""",
            (now(), claim["id"]),
        )
        for row in rows:
            report = self.d.one("SELECT * FROM reports WHERE id=?", (row["id"],))
            self.d.put("UPDATE report_listings SET source_version=? WHERE report_id=?", (report["row_version"], report["id"]))
            self.inventory.rematch(report)
            version_field = "lost_version" if report["kind"] == "lost" else "found_version"
            if version_field == "lost_version":
                self.d.put(
                    """UPDATE claims SET lost_version=? WHERE lost_report_id=? AND lost_version=? AND
                       state IN ('submitted','under_review','needs_information','approved','ready_for_collection')""",
                    (report["row_version"], report["id"], report["row_version"] - 2),
                )
            else:
                self.d.put(
                    """UPDATE claims SET found_version=? WHERE found_report_id=? AND found_version=? AND
                       state IN ('submitted','under_review','needs_information','approved','ready_for_collection')""",
                    (report["row_version"], report["id"], report["row_version"] - 2),
                )

    def withdraw(self, claim_id, data):
        claim = self.d.claim(claim_id, owner=True)
        self.d.version(claim, data.expected_version)
        if claim["state"] not in (*EDITABLE, *RESERVED):
            raise conflict("This claim cannot be withdrawn.")
        self.release(claim)
        result = self.change_state(claim, "withdrawn")
        self.d.audit(claim["campus_id"], "claim.withdrawn", "claim", claim["id"])
        return claim_out(result)

    def reverse(self, claim_id, data):
        claim = self.d.claim(claim_id, staff=True)
        self.d.version(claim, data.expected_version)
        if claim["state"] not in RESERVED:
            raise conflict("This claim has no active approval.")
        self.release(claim)
        result = self.change_state(claim, "under_review", staff=True, internal=data.reason, set_reviewer=True)
        self.d.audit(claim["campus_id"], "claim.approval_revoked", "claim", claim["id"])
        self.claim_event(result, "claim.approval_revoked", "Claim returned to review", "Campus staff are reviewing your claim again.")
        return claim_out(result)

    def custody(self, report_id, data):
        report = self.d.report(report_id, staff=True)
        if report["kind"] != "found" or report["state"] not in ("open", "reserved"):
            raise conflict("Custody requires an active found item.")
        if data.action == "released":
            raise conflict("Use the handover action to release an item.")
        location = self.d.locate(data.location_id, report["campus_id"], collection=data.action != "missing")
        if data.action == "moved" and not self.in_custody(report["id"]):
            raise conflict("Record receipt before moving the item.")
        event_id, timestamp = uid(), now()
        self.d.put("INSERT INTO custody_events(id,found_report_id,campus_id,staff_id,location_id,action,note_private,created_at) VALUES (?,?,?,?,?,?,?,?)",
                   (event_id, report["id"], report["campus_id"], self.d.actor, location["id"], data.action, data.note_private, timestamp))
        if report["reserved_claim_id"]:
            claim = self.d.one("SELECT * FROM claims WHERE id=?", (report["reserved_claim_id"],))
            state = "approved" if data.action == "missing" else "ready_for_collection"
            if state != claim["state"]:
                self.d.put("UPDATE claims SET state=?,row_version=row_version+1,updated_at=? WHERE id=?",
                           (state, timestamp, claim["id"]))
                updated = self.d.one("SELECT * FROM claims WHERE id=?", (claim["id"],))
                self.claim_event(updated, f"claim.{state}", "Collection status updated", "Open your claim for current pickup availability.")
            if data.action == "missing":
                self.revoke_sessions(claim["id"])
        self.d.audit(report["campus_id"], f"custody.{data.action}", "report", report["id"])
        return {"id": event_id, "found_report_id": report["id"], "action": data.action,
                "location_id": location["id"], "created_at": timestamp}

    def queue(self, campus_id, limit, cursor):
        campus = self.d.campus(campus_id, "staff")["campus_id"]
        claims = [self.claim_dto(row, include_staff_fields=True) for row in self.d.all(
            """SELECT * FROM claims WHERE campus_id=? AND claimant_id!=?
               AND state IN ('submitted','under_review','needs_information','approved','ready_for_collection')
               ORDER BY created_at,id""",
            (campus, self.d.actor),
        )]
        found = [
            {
                **report,
                "custody": dict(custody) if (custody := self.custody_status(report["id"])) else None,
                "custody_status": self.custody_label(report["id"], report["state"]),
            }
            for report in self.d.all(
                """SELECT r.id,r.title,r.state,r.row_version,l.publication_state,l.preview_image_id FROM reports r
                   JOIN report_listings l ON l.report_id=r.id WHERE r.campus_id=? AND r.kind='found'
                   AND r.state IN ('open','reserved') ORDER BY r.submitted_at DESC,r.id LIMIT 50""",
                (campus,),
            )
        ]
        custody_events = [dict(row) for row in self.d.all(
            """SELECT c.id,c.found_report_id,c.campus_id,c.staff_id,p.display_name AS staff_name,
                      c.location_id,l.name AS location_name,c.action,c.note_private,c.created_at
               FROM custody_events c
               JOIN locations l ON l.id=c.location_id
               JOIN profiles p ON p.user_id=c.staff_id
               WHERE c.campus_id=? ORDER BY c.created_at DESC,c.id DESC LIMIT 50""",
            (campus,),
        )]
        listings = [
            self.inventory.listing_dto(row)
            for row in self.d.all(
                """SELECT l.* FROM report_listings l JOIN reports r ON r.id=l.report_id
                   WHERE l.campus_id=? AND r.state IN ('open','reserved')
                   ORDER BY l.updated_at DESC,l.report_id LIMIT 50""",
                (campus,),
            )
        ]
        flags = [dict(row) for row in self.d.all(
            """SELECT f.id,f.report_id,l.safe_title,f.reporter_id,f.reason,f.state,f.reviewed_by,f.created_at
               FROM listing_flags f
               JOIN report_listings l ON l.report_id=f.report_id
               WHERE l.campus_id=? ORDER BY f.created_at DESC,f.id DESC LIMIT 50""",
            (campus,),
        )]
        paged = paginate(claims, limit, cursor)
        return {
            **paged,
            "claims": paged["items"],
            "custody": found,
            "found_reports": found,
            "custody_events": custody_events,
            "listings": listings,
            "flags": flags,
        }

    def issue(self, claim_id):
        claim = self.d.claim(claim_id, owner=True)
        if claim["state"] != "ready_for_collection" or not self.in_custody(claim["found_report_id"]):
            raise conflict("Staff custody and collection readiness are required.")
        issued_at = datetime.now(UTC)
        recent = self.d.one("SELECT count(*) FROM pickup_sessions WHERE claim_id=? AND issued_at>?",
                            (claim["id"], instant(issued_at - timedelta(minutes=15))))[0]
        if recent >= 6:
            raise DomainError(429, "RATE_LIMITED", "Wait before requesting another pickup code.")
        self.revoke_sessions(claim["id"])
        session, salt = uid(), secrets.token_bytes(32)
        code = collection_code(self.d.store.signing_key, salt)
        expires = instant(issued_at + timedelta(minutes=15))
        self.d.put(
            """INSERT INTO pickup_sessions(id,claim_id,token_hash,token_salt,expires_at,issued_at)
               VALUES (?,?,?,?,?,?)""",
            (session, claim["id"], code_hash(code, salt), salt, expires, instant(issued_at)),
        )
        self.d.audit(claim["campus_id"], "pickup.issued", "claim", claim["id"])
        return self.issue_response(claim, session, code, expires)

    @staticmethod
    def issue_response(claim, session, code, expires):
        return {"pickup_session_id": session, "collection_code": code, "expires_at": expires, "claim_version": claim["row_version"]}

    def replay_issue(self, claim_id, session_id):
        claim = self.d.claim(claim_id, owner=True)
        session = self.d.one("SELECT * FROM pickup_sessions WHERE id=? AND claim_id=?", (session_id, claim["id"]))
        if (
            not session or session["revoked_at"] or session["consumed_at"] or session["expires_at"] <= now()
            or session["failed_attempts"] >= MAX_ATTEMPTS
            or claim["state"] != "ready_for_collection" or not self.in_custody(claim["found_report_id"])
        ):
            raise conflict("This pickup session is no longer available.")
        return self.issue_response(claim, session_id, collection_code(self.d.store.signing_key, session["token_salt"]), session["expires_at"])

    def _verify_handover_ready(self, claim_id, data):
        claim = self.d.claim(claim_id, staff=True)
        self.d.version(claim, data.expected_claim_version)
        if claim["state"] != "ready_for_collection" or not self.in_custody(claim["found_report_id"]):
            raise conflict("This claim is not ready for handover.")
        items = self.d.all(
            "SELECT * FROM reports WHERE id IN (?,?) ORDER BY id",
            (claim["lost_report_id"], claim["found_report_id"]),
        )
        if len(items) != 2 or any(x["state"] != "reserved" or x["reserved_claim_id"] != claim["id"] for x in items):
            raise conflict("The item reservation has changed.")
        session = self.d.one(
            "SELECT * FROM pickup_sessions WHERE id=? AND claim_id=?",
            (str(data.pickup_session_id), claim["id"]),
        )
        timestamp = now()
        if not session or session["revoked_at"] or session["consumed_at"] or session["expires_at"] <= timestamp or session["failed_attempts"] >= MAX_ATTEMPTS:
            raise InvalidPickup()
        if not hmac.compare_digest(code_hash(data.collection_code, session["token_salt"]), session["token_hash"]):
            self.d.put("UPDATE pickup_sessions SET failed_attempts=failed_attempts+1 WHERE id=?", (session["id"],))
            self.d.audit(claim["campus_id"], "pickup.invalid_code", "claim", claim["id"])
            raise InvalidPickup()
        found = next(x for x in items if x["kind"] == "found")
        return claim, found, session, timestamp

    def handover(self, claim_id, data):
        """Verify the claimant's 6-digit code and atomically complete custody release and return receipt."""
        claim, found, session, timestamp = self._verify_handover_ready(claim_id, data)
        receipt = uid()
        self.d.put(
            "INSERT INTO handovers(id,claim_id,found_report_id,lost_report_id,pickup_session_id,staff_id,completed_at,idempotency_key) VALUES (?,?,?,?,?,?,?,?)",
            (receipt, claim["id"], found["id"], claim["lost_report_id"], session["id"], self.d.actor, timestamp, self.d.idempotency_key),
        )
        self.d.put("UPDATE pickup_sessions SET consumed_at=? WHERE id=?", (timestamp, session["id"]))
        self.d.put(
            "UPDATE reports SET state='returned',reserved_claim_id=NULL,row_version=row_version+1,updated_at=? WHERE reserved_claim_id=?",
            (timestamp, claim["id"]),
        )
        self.d.put("UPDATE report_listings SET publication_state='hidden',preview_image_id=NULL WHERE report_id=?", (found["id"],))
        self.d.put(
            "UPDATE matches SET state='closed',updated_at=? WHERE lost_report_id IN (?,?) OR found_report_id IN (?,?)",
            (timestamp, claim["lost_report_id"], found["id"], claim["lost_report_id"], found["id"]),
        )
        competing = self.d.all(
            """SELECT * FROM claims WHERE id!=? AND (lost_report_id=? OR found_report_id=?)
               AND state IN ('submitted','under_review','needs_information')""",
            (claim["id"], claim["lost_report_id"], found["id"]),
        )
        for other in competing:
            self.d.put("UPDATE claims SET state='superseded',row_version=row_version+1,updated_at=? WHERE id=?", (timestamp, other["id"]))
            latest = self.d.one("SELECT * FROM claims WHERE id=?", (other["id"],))
            self.claim_event(latest, "claim.superseded", "Claim closed", "The item is no longer available.")
        self.d.put("UPDATE claims SET state='returned',row_version=row_version+1,updated_at=? WHERE id=?", (timestamp, claim["id"]))
        result = self.d.claim(claim_id, staff=True)
        location = self.custody_status(found["id"])["location_id"]
        self.d.put(
            "INSERT INTO custody_events(id,found_report_id,campus_id,staff_id,location_id,action,note_private,created_at) VALUES (?,?,?,?,?,'released',NULL,?)",
            (uid(), found["id"], found["campus_id"], self.d.actor, location, timestamp),
        )
        self.d.audit(claim["campus_id"], "handover.completed", "claim", claim["id"])
        self.claim_event(result, "handover.completed", "Item returned", "Staff recorded the completed handover.")
        staff_profile = self.d.one("SELECT display_name FROM profiles WHERE user_id=?", (self.d.actor,))
        safe_item_title = safe_text(found["title"])
        return {
            "receipt_id": receipt,
            "claim_id": claim["id"],
            "found_report_id": found["id"],
            "lost_report_id": claim["lost_report_id"],
            "completed_at": timestamp,
            "safe_title": safe_item_title,
            "safe_item_title": safe_item_title,
            "staff_display_name": staff_profile["display_name"] if staff_profile else "Campus Staff",
        }
