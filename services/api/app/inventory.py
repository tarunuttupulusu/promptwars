"""Inventory report creation, redacted listing projection, intelligent candidate matching, and moderation."""

import json
import re
from datetime import datetime

from .intelligence import canonical_colour, canonical_token, extract_features
from .schemas import ReportOut
from .store import conflict, encode, instant, invalid, missing, now, paginate, uid

ENGINE = "intelligent-v2"
MIN_MATCH_POINTS = 55
PUBLICATION = "pending"
TOKEN = re.compile(r"[^\W_]{2,}", re.UNICODE)
STOP_WORDS = {"the", "and", "was", "for", "with", "my", "in", "on", "at", "is", "an", "it", "of", "this", "near"}
SENSITIVE = re.compile(
    r"https?://\S+|\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b|"
    r"\b(?:serial|imei|student id|phone|contact)\s*(?:number|no\.?|#)?\s*[:#-]?\s*[\w-]+|"
    r"\+?\d[\d(). -]{6,}\d|\b(?=[A-Z0-9-]{8,}\b)(?=[A-Z0-9-]*\d)[A-Z0-9-]+\b",
    re.IGNORECASE,
)


def safe_text(text):
    """Redact emails, URLs, phone numbers, and serial identifiers from public text."""
    return SENSITIVE.sub("[redacted]", text).strip()


def report_out(row):
    """Serialize a validated report database row into the public API response shape."""
    return ReportOut.model_validate(dict(row)).model_dump(mode="json")


def listing_out(row):
    """Serialize a report_listings row into a safe campus listing dictionary."""
    return {
        "id": row["report_id"],
        "report_id": row["report_id"],
        "campus_id": row["campus_id"],
        "safe_title": row["safe_title"],
        "safe_description": row["safe_description"],
        "category": row["category"],
        "approximate_location_id": row["approximate_location_id"],
        "event_date": row["event_date"],
        "safe_attributes": json.loads(row["safe_attributes"]),
        "preview_image_id": row["preview_image_id"],
        "publication_state": row["publication_state"],
        "source_version": row["source_version"],
    }


def _extract_report_tokens(row, extra_colour: str | None = None) -> tuple[set[str], set[str]]:
    raw_parts = [row[field] or "" for field in ("title", "description", "brand", "model", "colour")]
    if extra_colour:
        raw_parts.append(extra_colour)
    raw = set(TOKEN.findall(safe_text(" ".join(raw_parts)).casefold())) - STOP_WORDS - {"redacted"}
    return raw, {canonical_token(t) for t in raw}


def _score_location_and_time(lost, found, lost_loc, found_loc, supporting, conflicting) -> int:
    points = 0
    if lost["event_location_id"] == found["event_location_id"]:
        points += 20
        supporting.append("Same reported campus location")
    elif lost_loc and found_loc:
        l_aliases = {lost_loc["name"].casefold(), *(a.casefold() for a in json.loads(lost_loc["aliases"] or "[]"))}
        f_aliases = {found_loc["name"].casefold(), *(a.casefold() for a in json.loads(found_loc["aliases"] or "[]"))}
        if l_aliases & f_aliases:
            points += 12
            supporting.append("Matching campus zone alias")
        else:
            conflicting.append("Different reported locations")
    else:
        conflicting.append("Different reported locations")

    start_lost, end_lost, start_found, end_found = (
        datetime.fromisoformat(row[field])
        for row in (lost, found) for field in ("event_start", "event_end")
    )
    gap = max((start_found - end_lost).total_seconds(), (start_lost - end_found).total_seconds(), 0)
    if gap <= 86400:
        points += 10
        supporting.append("Reported times within 24 hours")
    elif gap <= 7 * 86400:
        points += 6
        supporting.append("Reported times within one week")
    else:
        conflicting.append("Reported times more than a week apart")
    return points


def _score_attributes(lost, found, supporting, conflicting, absent, *, lost_attrs=None, found_attrs=None) -> int:
    points = 0
    lost_colour_raw = lost["colour"] or (lost_attrs or {}).get("colour")
    found_colour_raw = found["colour"] or (found_attrs or {}).get("colour")
    l_col, r_col = canonical_colour(lost_colour_raw), canonical_colour(found_colour_raw)
    if l_col and r_col:
        if l_col == r_col:
            points += 6
            supporting.append(f"Matching colour ({l_col})")
        else:
            points -= 10
            conflicting.append("Different reported colour")
    else:
        absent.append("Colour missing on one or both reports")

    for field in ("brand", "model"):
        left = lost[field] or (lost_attrs or {}).get(field)
        right = found[field] or (found_attrs or {}).get(field)
        if left and right:
            if left.casefold() == right.casefold():
                points += 6
                supporting.append(f"Matching {field}")
            else:
                points -= 8
                conflicting.append(f"Different reported {field}")
        else:
            absent.append(f"{field.capitalize()} information on one or both reports")
    return points


def score_pair(lost, found, lost_loc=None, found_loc=None, *, lost_attrs=None, found_attrs=None):
    """Score lost/found compatibility using category, semantics, vision colour, location, and time."""
    first_raw, first_sem = _extract_report_tokens(lost, (lost_attrs or {}).get("colour"))
    second_raw, second_sem = _extract_report_tokens(found, (found_attrs or {}).get("colour"))
    exact_overlap = len(first_raw & second_raw)
    sem_overlap = len(first_sem & second_sem)
    union_sem = first_sem | second_sem

    points, supporting, conflicting, absent = 0, [], [], []
    if lost["category"].casefold() == found["category"].casefold():
        points += 30
        supporting.append("Same item category")
    else:
        conflicting.append("Different item categories")

    if sem_overlap:
        points += round(40 * sem_overlap / max(len(union_sem), 1))
        supporting.append("Overlapping item descriptions and terms" if exact_overlap else "Semantically related item terms")
    else:
        conflicting.append("No shared descriptive terms")

    points += _score_location_and_time(lost, found, lost_loc, found_loc, supporting, conflicting)
    points += _score_attributes(lost, found, supporting, conflicting, absent, lost_attrs=lost_attrs, found_attrs=found_attrs)

    points = max(0, min(100, points))
    coverage = "strong" if len(supporting) >= 4 else "partial" if len(supporting) >= 2 else "weak"
    return points, {
        "supporting": supporting,
        "conflicting": conflicting,
        "missing": absent,
        "evidence_coverage": coverage,
    }, sem_overlap


class Inventory:
    """Domain service for report intake, feature extraction, candidate matching, and board moderation."""

    def __init__(self, domain):
        self.d = domain

    def _extracted_attrs(self, report) -> dict:
        row = self.d.one(
            "SELECT attributes FROM report_features WHERE report_id=? AND source_version=? ORDER BY updated_at DESC LIMIT 1",
            (report["id"], report["row_version"]),
        )
        return json.loads(row["attributes"]) if row and row["attributes"] else {}

    def queue(self, report, reason):
        """Queue an asynchronous report-processing job and append an audit event."""
        self.d.put(
            """INSERT OR IGNORE INTO workflow_jobs(id,report_id,kind,source_version,available_at,dedupe_key)
               VALUES (?,?,'process_report',?,?,?)""",
            (uid(), report["id"], report["row_version"], now(), f'process:{report["id"]}:{report["row_version"]}'),
        )
        self.d.event(report["campus_id"], "report", report["id"], reason,
                     f'{reason}:{report["id"]}:{report["row_version"]}')

    def pair(self, lost, found, *, forced=False):
        """Evaluate and persist a candidate match record between an opposite-kind report pair."""
        lost_loc = self.d.one("SELECT name,aliases FROM locations WHERE id=?", (lost["event_location_id"],))
        found_loc = self.d.one("SELECT name,aliases FROM locations WHERE id=?", (found["event_location_id"],))
        score, evidence, overlap = score_pair(
            lost,
            found,
            lost_loc=lost_loc,
            found_loc=found_loc,
            lost_attrs=self._extracted_attrs(lost),
            found_attrs=self._extracted_attrs(found),
        )
        qualifies = (
            score >= MIN_MATCH_POINTS and overlap > 0 and
            lost["category"].casefold() == found["category"].casefold()
        )
        if not forced and not qualifies:
            return None
        self.d.put(
            """INSERT INTO matches(id,campus_id,lost_report_id,found_report_id,lost_version,found_version,
                  score,evidence,scoring_version,state,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,'suggested',?)
               ON CONFLICT(lost_report_id,found_report_id) DO UPDATE SET
               lost_version=excluded.lost_version,found_version=excluded.found_version,score=excluded.score,
               evidence=excluded.evidence,scoring_version=excluded.scoring_version,updated_at=excluded.updated_at,
               state=CASE WHEN matches.state='dismissed' THEN 'dismissed' ELSE 'suggested' END""",
            (uid(), lost["campus_id"], lost["id"], found["id"], lost["row_version"], found["row_version"],
             score, encode(evidence), ENGINE, now()),
        )
        match = self.d.one("SELECT * FROM matches WHERE lost_report_id=? AND found_report_id=?", (lost["id"], found["id"]))
        if qualifies and match["state"] == "suggested" and self.d.one(
            "SELECT 1 FROM report_listings WHERE report_id=? AND publication_state='published' AND source_version=?",
            (found["id"], found["row_version"]),
        ):
            self.d.event(lost["campus_id"], "report", lost["id"], "match.suggested", f'match:{match["id"]}',
                         [lost["reporter_id"]], "Possible match", "A campus listing may match your lost report.")
        return match

    def rematch(self, report):
        self.d.put(
            """UPDATE matches SET state='stale',updated_at=? WHERE (lost_report_id=? OR found_report_id=?)
               AND state='suggested'""",
            (now(), report["id"], report["id"]),
        )
        if report["state"] != "open":
            return
        others = self.d.all(
            """SELECT * FROM reports WHERE campus_id=? AND kind!=? AND state='open' AND reporter_id!=?""",
            (report["campus_id"], report["kind"], report["reporter_id"]),
        )
        for other in others:
            lost, found = (report, other) if report["kind"] == "lost" else (other, report)
            self.pair(lost, found)

    def listing_dto(self, row):
        report = self.d.one("SELECT kind,state,reporter_id FROM reports WHERE id=?", (row["report_id"],))
        location = self.d.one("SELECT name FROM locations WHERE id=?", (row["approximate_location_id"],))
        custody = self.d.one(
            """SELECT c.action,l.name AS location_name FROM custody_events c
               JOIN locations l ON l.id=c.location_id
               WHERE c.found_report_id=? ORDER BY c.created_at DESC,c.id DESC LIMIT 1""",
            (row["report_id"],),
        )
        if report and report["state"] == "reserved":
            custody_status = "reserved"
        elif report and report["state"] == "returned":
            custody_status = "released"
        elif custody and custody["action"] in ("received", "moved"):
            custody_status = "in_custody"
        elif custody and custody["action"] == "missing":
            custody_status = "missing"
        elif custody and custody["action"] == "released":
            custody_status = "released"
        else:
            custody_status = "awaiting_deposit"
        return {
            **listing_out(row),
            "kind": report["kind"] if report else "found",
            "approximate_location_name": location["name"] if location else "Campus",
            "custody_status": custody_status,
            "custody_location_name": custody["location_name"] if custody else None,
            "reporter_display_label": "Campus Member",
            "reporter_is_me": bool(report and report["reporter_id"] == self.d.actor),
            "updated_at": row["updated_at"],
        }

    def project(self, report, state=PUBLICATION, title=None, description=None, preview=None):
        if report["kind"] != "found":
            return
        safe_attrs = {}
        for field in ("brand", "colour"):
            if report[field]:
                safe_attrs[field] = safe_text(report[field])
        self.d.put(
            """INSERT INTO report_listings(report_id,campus_id,safe_title,safe_description,category,
                  approximate_location_id,event_date,safe_attributes,preview_image_id,publication_state,
                  source_version,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
               ON CONFLICT(report_id) DO UPDATE SET safe_title=excluded.safe_title,safe_description=excluded.safe_description,
               category=excluded.category,approximate_location_id=excluded.approximate_location_id,event_date=excluded.event_date,
               safe_attributes=excluded.safe_attributes,publication_state=excluded.publication_state,
               preview_image_id=excluded.preview_image_id,source_version=excluded.source_version,updated_at=excluded.updated_at""",
            (report["id"], report["campus_id"], safe_text(title or report["title"]),
             safe_text(description or report["description"]), safe_text(report["category"]),
             report["event_location_id"], report["event_start"][:10], encode(safe_attrs), preview, state,
             report["row_version"], now()),
        )

    def validate_report(self, row):
        self.d.locate(row["event_location_id"], row["campus_id"])
        if row["event_end"] < row["event_start"]:
            raise invalid("The end of the event interval must be after its start.")

    def create(self, data):
        campus_id = self.d.campus(data.campus_id)["campus_id"]
        row = data.model_dump(mode="json")
        row["event_start"], row["event_end"] = instant(data.event_start), instant(data.event_end)
        row.update(id=uid(), campus_id=campus_id, reporter_id=self.d.actor, submitted_at=now())
        self.validate_report(row)
        self.d.put(
            """INSERT INTO reports(id,campus_id,reporter_id,kind,title,description,category,brand,model,colour,
                  event_start,event_end,event_location_id,submitted_at,updated_at)
               VALUES (:id,:campus_id,:reporter_id,:kind,:title,:description,:category,:brand,:model,:colour,
                  :event_start,:event_end,:event_location_id,:submitted_at,:submitted_at)""", row,
        )
        report = self.d.report(row["id"], owner=True)
        self.extract_and_store_features(report)
        self.project(report)
        self.rematch(report)
        self.queue(report, "report.created")
        return report_out(self.d.report(row["id"], owner=True))

    def extract_and_store_features(self, report, *, visual_features=None):
        """Extract canonical text and optional image palette features and persist them safely."""
        attrs, prov, norm_text = extract_features(
            safe_text(report["title"]),
            safe_text(report["description"]),
            safe_text(report["category"]),
            safe_text(report["brand"]) if report["brand"] else None,
            safe_text(report["model"]) if report["model"] else None,
            safe_text(report["colour"]) if report["colour"] else None,
            visual_features=visual_features,
        )
        extraction_model = "intelligent-vision-v2" if visual_features else "intelligent-nlp-v2"
        self.save_features(
            report["id"],
            report["row_version"],
            norm_text,
            attrs,
            provenance=prov,
            extraction_model=extraction_model,
            embedding_model="canonical-synonym-v2",
            feature_version="v2",
        )
        self.d.put("UPDATE reports SET processing_state='succeeded' WHERE id=?", (report["id"],))

    def mine(self, campus_id, limit, cursor):
        campus = self.d.campus(campus_id)["campus_id"]
        return paginate([report_out(row) for row in self.d.all(
            "SELECT * FROM reports WHERE campus_id=? AND reporter_id=? ORDER BY submitted_at DESC,id", (campus, self.d.actor),
        )], limit, cursor)

    def edit(self, report_id, data):
        prior = self.d.report(report_id, owner=True)
        self.d.version(prior, data.expected_version)
        if prior["state"] != "open":
            raise conflict("Only open reports can be edited.")
        changes = data.model_dump(mode="json", exclude_unset=True, exclude={"expected_version"})
        for field in ("title", "description", "category", "event_start", "event_end", "event_location_id"):
            if field in changes and changes[field] is None:
                raise invalid("Required report fields cannot be removed.")
        if not changes:
            raise invalid("Provide at least one field to update.")
        for field in ("event_start", "event_end"):
            if field in changes:
                changes[field] = instant(getattr(data, field))
        row = dict(prior) | changes | {"updated_at": now()}
        self.validate_report(row)
        self.d.put(
            """UPDATE reports SET title=:title,description=:description,category=:category,brand=:brand,model=:model,
               colour=:colour,event_start=:event_start,event_end=:event_end,event_location_id=:event_location_id,
               row_version=row_version+1,processing_state='queued',updated_at=:updated_at WHERE id=:id""", row,
        )
        report = self.d.report(report_id, owner=True)
        self.extract_and_store_features(report)
        self.project(report)
        self.rematch(report)
        self.queue(report, "report.edited")
        return report_out(self.d.report(report_id, owner=True))

    def cancel(self, report_id, data):
        report = self.d.report(report_id, owner=True)
        self.d.version(report, data.expected_version)
        if report["state"] != "open":
            raise conflict("Only open reports can be cancelled.")
        timestamp = now()
        self.d.put("UPDATE reports SET state='cancelled',row_version=row_version+1,updated_at=? WHERE id=?", (timestamp, report["id"]))
        self.d.put("UPDATE report_listings SET publication_state='hidden',preview_image_id=NULL WHERE report_id=?", (report["id"],))
        self.d.put("UPDATE matches SET state='closed',updated_at=? WHERE lost_report_id=? OR found_report_id=?",
                   (timestamp, report["id"], report["id"]))
        self.d.put(
            """UPDATE claims SET state='superseded',row_version=row_version+1,updated_at=?
               WHERE (lost_report_id=? OR found_report_id=?) AND state IN ('submitted','under_review','needs_information')""",
            (timestamp, report["id"], report["id"]),
        )
        self.d.audit(report["campus_id"], "report.cancelled", "report", report["id"])
        self.d.event(report["campus_id"], "report", report["id"], "report.cancelled", f'report.cancelled:{report["id"]}')
        return report_out(self.d.report(report_id, owner=True))

    def add_evidence(self, report_id, data):
        report = self.d.report(report_id, owner=True)
        if report["state"] != "open":
            raise conflict("Only open reports can receive evidence.")
        evidence_id = uid()
        self.d.put("INSERT INTO private_evidence(id,report_id,claim_id,author_id,body,created_at) VALUES (?,?,NULL,?,?,?)",
                   (evidence_id, report["id"], self.d.actor, data.private_evidence, now()))
        return {"id": evidence_id}

    def listings(self, campus_id, category, query, location_id, limit, cursor, kind=None):
        campus = self.d.campus(campus_id)["campus_id"]
        if kind and kind.lower() == "lost":
            return paginate([], limit, cursor)
        location = str(location_id) if location_id else None
        rows = self.d.all(
            """SELECT l.* FROM report_listings l JOIN reports r ON r.id=l.report_id
               WHERE l.campus_id=? AND l.publication_state='published' AND r.state='open'
                 AND l.source_version=r.row_version AND (? IS NULL OR lower(l.category)=lower(?))
                 AND (? IS NULL OR l.approximate_location_id=?)
                 AND (? IS NULL OR instr(lower(l.safe_title || ' ' || l.safe_description),lower(?))>0)
               ORDER BY l.updated_at DESC,l.report_id""",
            (campus, category, category, location, location, query, query),
        )
        return paginate([self.listing_dto(row) for row in rows], limit, cursor)

    def published(self, listing_id):
        row = self.d.one(
            """SELECT l.* FROM report_listings l JOIN reports r ON r.id=l.report_id
               WHERE l.report_id=? AND l.publication_state='published' AND r.state='open' AND l.source_version=r.row_version""",
            (str(listing_id),),
        )
        if row is None:
            raise missing()
        self.d.campus(row["campus_id"], hidden=True)
        return row

    def flag(self, listing_id, data):
        row = self.published(listing_id)
        flag_id = uid()
        self.d.put("INSERT INTO listing_flags(id,report_id,reporter_id,reason,created_at) VALUES (?,?,?,?,?)",
                   (flag_id, row["report_id"], self.d.actor, data.reason, now()))
        self.d.put("UPDATE report_listings SET publication_state='hidden',preview_image_id=NULL,updated_at=? WHERE report_id=?",
                   (now(), row["report_id"]))
        self.d.audit(row["campus_id"], "listing.flagged", "report", row["report_id"])
        return {"id": flag_id, "state": "open"}

    def moderate(self, listing_id, data):
        report = self.d.report(listing_id, staff=True)
        self.d.version(report, data.expected_version)
        if report["kind"] != "found" or report["state"] != "open":
            raise conflict("Only open found reports can be moderated.")
        prior = self.d.one("SELECT * FROM report_listings WHERE report_id=?", (report["id"],))
        preview = None
        state = "hidden" if data.action == "hide" else "published"
        if data.preview_image_id and state == "published":
            preview = str(data.preview_image_id)
            image = self.d.one("SELECT * FROM report_images WHERE id=? AND report_id=?", (preview, report["id"]))
            if not image or not image["preview_object_key"] or image["moderation_state"] == "rejected":
                raise invalid("Select an available image from this report.")
            self.d.put("UPDATE report_images SET moderation_state='approved' WHERE id=?", (preview,))
        elif data.preview_image_id and state == "hidden":
            self.d.put(
                "UPDATE report_images SET moderation_state='rejected' WHERE id=? AND report_id=?",
                (str(data.preview_image_id), report["id"]),
            )
        self.project(report, state, data.safe_title or prior["safe_title"], data.safe_description or prior["safe_description"], preview)
        self.d.put("UPDATE listing_flags SET state='resolved',reviewed_by=? WHERE report_id=? AND state='open'", (self.d.actor, report["id"]))
        self.d.audit(report["campus_id"], f"listing.{state}", "report", report["id"])
        if state == "published":
            self.rematch(report)
        return self.listing_dto(self.d.one("SELECT * FROM report_listings WHERE report_id=?", (report["id"],)))

    def suggestions(self, report_id):
        report = self.d.report(report_id)
        rows = self.d.all(
            """SELECT m.id AS match_id,m.score,m.evidence,l.* FROM matches m
               JOIN report_listings l ON l.report_id=m.found_report_id
               JOIN reports f ON f.id=m.found_report_id
               WHERE m.lost_report_id=? AND m.lost_version=? AND m.found_version=f.row_version
                 AND l.source_version=f.row_version AND f.state='open' AND l.publication_state='published'
                 AND m.state='suggested' AND m.score>=? ORDER BY m.score DESC,m.id LIMIT 3""",
            (report["id"], report["row_version"], MIN_MATCH_POINTS),
        ) if report["kind"] == "lost" and report["state"] == "open" else []
        return {
            "report_id": report["id"],
            "source_version": report["row_version"],
            "engine": ENGINE,
            "is_simulated_engine": self.d.store.demo,
            "status_message": (
                "Intelligent matching ranked candidates using canonical traits, synonyms, location aliases, and time windows."
                if rows
                else "No strong match candidates yet. Your report stays open for future matches."
            ),
            "results": [
                {"match_id": row["match_id"], "listing_id": row["report_id"], "listing": self.listing_dto(row),
                 "score": row["score"], "score_label": "match points", "scoring_version": ENGINE,
                 **json.loads(row["evidence"]), "requires_staff_review": True}
                for row in rows
            ],
        }

    def dismiss(self, match_id):
        match = self.d.one("SELECT * FROM matches WHERE id=?", (str(match_id),))
        if not match:
            raise missing()
        self.d.report(match["lost_report_id"], owner=True)
        if match["state"] not in ("suggested", "dismissed"):
            raise conflict("This match is no longer current.")
        self.d.put("UPDATE matches SET state='dismissed',updated_at=? WHERE id=?", (now(), str(match_id)))
        return {"id": str(match_id), "state": "dismissed"}

    def save_features(
        self,
        report_id,
        source_version,
        normalized_text,
        attributes,
        *,
        provenance=None,
        extraction_model="baseline-v1",
        embedding_model="none",
        feature_version="v1",
    ):
        """Persist validated non-privileged extracted features only if report version is still current."""
        report = self.d.one("SELECT * FROM reports WHERE id=?", (str(report_id),))
        if not report:
            raise missing()
        if report["row_version"] != source_version:
            raise conflict("Stale report version; extracted features discarded.")
        allowed_keys = {"category", "colour", "brand", "material", "model", "distinctive_features"}
        if not isinstance(attributes, dict) or not set(attributes.keys()).issubset(allowed_keys):
            raise invalid("Extracted attributes contain unexpected or privileged fields.")
        safe_attrs = {k: safe_text(str(v)) for k, v in attributes.items() if v is not None}
        timestamp = now()
        self.d.put(
            """INSERT INTO report_features(report_id,source_version,attributes,provenance,normalized_text,
                  embedding_model,extraction_model,feature_version,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?)
               ON CONFLICT(report_id,source_version,embedding_model) DO UPDATE SET
               attributes=excluded.attributes,provenance=excluded.provenance,normalized_text=excluded.normalized_text,
               extraction_model=excluded.extraction_model,feature_version=excluded.feature_version,updated_at=excluded.updated_at""",
            (report["id"], source_version, encode(safe_attrs), encode(provenance or {}),
             safe_text(normalized_text), embedding_model, extraction_model, feature_version, timestamp),
        )
        return {"report_id": report["id"], "source_version": source_version, "attributes": safe_attrs}
