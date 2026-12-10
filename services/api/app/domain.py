"""Core campus membership, authorization boundary, audit trail, and notification domain logic."""

import json
from sqlite3 import IntegrityError

from .store import PERSONAS, conflict, demo_id, denied, encode, invalid, missing, now, paginate, uid


class Domain:
    """Request-scoped domain context enforcing campus membership and role authorization."""
    def __init__(self, db, actor, request_id, store, idempotency_key=None):
        self.db = db
        self.actor = actor
        self.request_id = request_id
        self.store = store
        self.idempotency_key = idempotency_key
        self.scopes = set()

    def one(self, sql, values=()):
        return self.db.execute(sql, values).fetchone()

    def all(self, sql, values=()):
        return self.db.execute(sql, values).fetchall()

    def put(self, sql, values=()):
        return self.db.execute(sql, values)

    def candidate_campuses(self):
        return self.all(
            "SELECT campus_id FROM campus_memberships m JOIN campuses c ON c.id=m.campus_id WHERE user_id=? AND state='active' AND c.active=1 ORDER BY campus_id",
            (self.actor,),
        )

    def campus(self, campus_id=None, minimum="student", hidden=False):
        if campus_id is None:
            campuses = self.candidate_campuses()
            if not campuses:
                raise denied()
            if len(campuses) != 1:
                raise invalid("Choose a campus.")
            campus_id = campuses[0]["campus_id"]
        membership = self.one(
            """SELECT m.* FROM campus_memberships m JOIN campuses c ON c.id=m.campus_id
               WHERE m.user_id=? AND m.campus_id=? AND m.state='active' AND c.active=1""",
            (self.actor, str(campus_id)),
        )
        ranks = {"student": 0, "staff": 1, "admin": 2}
        if membership is None or ranks[membership["role"]] < ranks[minimum]:
            raise missing() if hidden else denied()
        self.scopes.add((str(campus_id), minimum))
        return membership

    def locate(self, location_id, campus_id, collection=False):
        location = self.one("SELECT * FROM locations WHERE id=? AND campus_id=?", (str(location_id), campus_id))
        if location is None or (collection and not location["is_collection_point"]):
            raise invalid("Choose a valid location in this campus.")
        return location

    def report(self, report_id, *, owner=False, staff=False):
        report = self.one("SELECT * FROM reports WHERE id=?", (str(report_id),))
        if report is None:
            raise missing()
        member = self.campus(report["campus_id"], "staff" if staff else "student", hidden=not staff)
        own = report["reporter_id"] == self.actor
        privileged = member["role"] in ("staff", "admin")
        if staff and not privileged:
            raise denied()
        if (owner and not own) or (not own and not privileged):
            raise missing()
        return report

    def claim(self, claim_id, *, staff=False, owner=False):
        claim = self.one("SELECT * FROM claims WHERE id=?", (str(claim_id),))
        if claim is None:
            raise missing()
        member = self.campus(claim["campus_id"], "staff" if staff else "student", hidden=not staff)
        own = claim["claimant_id"] == self.actor
        privileged = member["role"] in ("staff", "admin")
        if staff and (not privileged or own):
            raise denied()
        if (owner and not own) or (not own and not privileged):
            raise missing()
        return claim

    @staticmethod
    def version(row, expected):
        if expected is not None and row["row_version"] != expected:
            raise conflict()

    def audit(self, campus, action, target_type, target_id):
        self.put(
            "INSERT INTO audit_events(id,campus_id,actor_id,action,target_type,target_id,request_id,created_at) VALUES (?,?,?,?,?,?,?,?)",
            (uid(), campus, self.actor, action, target_type, target_id, self.request_id, now()),
        )

    def event(self, campus, target_type, target_id, event, dedupe, readers=(), title="", message=""):
        event_id, timestamp = uid(), now()
        inserted = self.put(
            "INSERT OR IGNORE INTO outbox_events(id,aggregate_type,aggregate_id,event_type,safe_payload,dedupe_key,created_at) VALUES (?,?,?,?,?,?,?)",
            (event_id, target_type, target_id, event, encode({"campus_id": campus}), dedupe, timestamp),
        )
        if inserted.rowcount:
            for reader in set(readers):
                self.put(
                    """INSERT INTO notifications(id,recipient_id,campus_id,event_id,type,safe_title,safe_body,target_type,target_id,created_at)
                       VALUES (?,?,?,?,?,?,?,?,?,?)""",
                    (uid(), reader, campus, event_id, event, title, message, target_type, target_id, timestamp),
                )

    def me(self):
        profile = dict(self.one("SELECT * FROM profiles WHERE user_id=?", (self.actor,)))
        memberships = [dict(row) for row in self.all(
            """SELECT m.id,m.campus_id,m.role,m.state,c.name AS campus_name
               FROM campus_memberships m JOIN campuses c ON c.id=m.campus_id WHERE m.user_id=? ORDER BY c.name""",
            (self.actor,),
        )]
        active = [row for row in memberships if row["state"] == "active"]
        demo_slug = (
            next((slug for slug in PERSONAS if demo_id(f"user/{slug}") == self.actor), None)
            if self.store.demo
            else None
        )
        return {
            "user_id": profile["user_id"],
            "display_name": profile["display_name"],
            "department": profile["department"],
            "year": profile["year"],
            "profile": profile,
            "memberships": memberships,
            "campuses": [dict(row) for row in self.all("SELECT id,name,timezone FROM campuses WHERE active=1 ORDER BY name")],
            "capabilities": {
                "report": bool(active),
                "staff": any(row["role"] in ("staff", "admin") for row in active),
                "admin": any(row["role"] == "admin" for row in active),
                "can_browse_board": bool(active),
                "can_report": bool(active),
                "can_staff_review": any(row["role"] in ("staff", "admin") for row in active),
                "can_admin_campus": any(row["role"] == "admin" for row in active),
            },
            "demo_mode": self.store.demo,
            "is_demo": self.store.demo,
            "demo_slug": demo_slug,
        }

    def edit_profile(self, data):
        changes = data.model_dump(exclude_unset=True)
        if "display_name" in changes and changes["display_name"] is None:
            raise invalid("Display name is required.")
        prior = dict(self.one("SELECT * FROM profiles WHERE user_id=?", (self.actor,)))
        prior.update(changes)
        self.put("UPDATE profiles SET display_name=?,department=?,year=? WHERE user_id=?",
                 (prior["display_name"], prior["department"], prior["year"], self.actor))
        return self.me()

    def request_membership(self, data):
        campus = str(data.campus_id)
        if not self.one("SELECT 1 FROM campuses WHERE id=? AND active=1", (campus,)):
            raise missing()
        existing = self.one("SELECT * FROM campus_memberships WHERE user_id=? AND campus_id=?", (self.actor, campus))
        if existing:
            if existing["state"] == "revoked":
                raise denied()
            raise conflict("A campus membership or request already exists.")
        membership = uid()
        self.put("INSERT INTO campus_memberships(id,user_id,campus_id,role,state) VALUES (?,?,?,'student','pending')",
                 (membership, self.actor, campus))
        self.audit(campus, "membership.requested", "membership", membership)
        return dict(self.one("SELECT id,user_id,campus_id,role,state FROM campus_memberships WHERE id=?", (membership,)))

    def memberships(self, campus_id, limit, cursor):
        campus = self.campus(campus_id, "admin")["campus_id"]
        return paginate([dict(row) for row in self.all(
            """SELECT m.id,m.user_id,m.campus_id,m.role,m.state,p.display_name FROM campus_memberships m
               JOIN profiles p ON p.user_id=m.user_id WHERE campus_id=? ORDER BY m.id""", (campus,),
        )], limit, cursor)

    def decide_membership(self, membership_id, data):
        membership = self.one("SELECT * FROM campus_memberships WHERE id=?", (str(membership_id),))
        if membership is None:
            raise missing()
        campus = membership["campus_id"]
        self.campus(campus, "admin", hidden=True)
        old_role, old_state = membership["role"], membership["state"]
        if data.action == "change_role" and old_state != "active":
            raise conflict("Only active memberships can change role.")
        next_role = data.role or old_role
        next_state = "revoked" if data.action == "revoke" else "active"
        if old_role == "admin" and old_state == "active" and (next_role, next_state) != ("admin", "active"):
            others = self.one(
                "SELECT 1 FROM campus_memberships WHERE campus_id=? AND role='admin' AND state='active' AND id!=?",
                (campus, str(membership_id)),
            )
            if not others:
                raise conflict("The campus requires at least one active administrator.")
        self.put("UPDATE campus_memberships SET role=?,state=?,approved_by=? WHERE id=?",
                 (next_role, next_state, self.actor, str(membership_id)))
        self.put("INSERT INTO membership_events(id,membership_id,actor_id,previous_role,previous_state,next_role,next_state,reason,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                 (uid(), str(membership_id), self.actor, old_role, old_state, next_role, next_state, data.reason, now()))
        self.audit(campus, "membership.decision", "membership", str(membership_id))
        return dict(self.one("SELECT id,user_id,campus_id,role,state FROM campus_memberships WHERE id=?", (str(membership_id),)))

    @staticmethod
    def location_out(row):
        return {**dict(row), "aliases": json.loads(row["aliases"]), "is_collection_point": bool(row["is_collection_point"])}

    def locations(self, campus_id, limit, cursor):
        campus = self.campus(campus_id)["campus_id"]
        return paginate([self.location_out(row) for row in self.all(
            "SELECT * FROM locations WHERE campus_id=? ORDER BY name,id", (campus,),
        )], limit, cursor)

    def create_location(self, data):
        campus = self.campus(data.campus_id, "admin")["campus_id"]
        parent = str(data.parent_id) if data.parent_id else None
        if parent:
            self.locate(parent, campus)
        location_id = uid()
        try:
            self.put("INSERT INTO locations(id,campus_id,name,aliases,parent_id,is_collection_point) VALUES (?,?,?,?,?,?)",
                     (location_id, campus, data.name, encode(data.aliases), parent, int(data.is_collection_point)))
        except IntegrityError:
            raise conflict("This campus already has a location with that name.") from None
        self.audit(campus, "location.created", "location", location_id)
        return self.location_out(self.one("SELECT * FROM locations WHERE id=?", (location_id,)))

    def inbox(self, campus_id, limit, cursor):
        campus = self.campus(campus_id)["campus_id"]
        return paginate([dict(row) for row in self.all(
            """SELECT id,campus_id,type,safe_title,safe_body,target_type,target_id,read_at,created_at
               FROM notifications WHERE campus_id=? AND recipient_id=? ORDER BY created_at DESC,id""",
            (campus, self.actor),
        )], limit, cursor)

    def read_notification(self, notification_id):
        notification = self.one("SELECT * FROM notifications WHERE id=? AND recipient_id=?", (str(notification_id), self.actor))
        if not notification:
            raise missing()
        self.campus(notification["campus_id"], hidden=True)
        read_at = notification["read_at"] or now()
        self.put("UPDATE notifications SET read_at=? WHERE id=?", (read_at, str(notification_id)))
        return {"id": str(notification_id), "read_at": read_at}

    def admin_health(self, campus_id):
        campus = self.campus(campus_id, "admin")["campus_id"]
        counts = {"queued": 0, "running": 0, "retry_wait": 0, "succeeded": 0, "failed": 0}
        for row in self.all(
            "SELECT j.state,count(*) AS n FROM workflow_jobs j JOIN reports r ON r.id=j.report_id WHERE r.campus_id=? GROUP BY j.state",
            (campus,),
        ):
            counts[row["state"]] = row["n"]
        outbox_pending = self.one(
            "SELECT count(*) FROM outbox_events WHERE json_extract(safe_payload, '$.campus_id')=?",
            (campus,),
        )[0]
        return {
            "status": "ok",
            "campus_id": campus,
            "jobs": counts,
            "outbox_pending": outbox_pending,
            "checked_at": now(),
            "demo_mode": self.store.demo,
            "engine_mode": "baseline-v1",
            "matching_engine": "baseline-v1",
            "delivery": "local_inbox",
        }
