"""Local SQLite store, demo seeding, pagination cursor helpers, and typed domain exceptions."""

import base64
import hashlib
import json
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from uuid import NAMESPACE_URL, uuid4, uuid5


class DomainError(Exception):
    def __init__(self, status, code, message):
        super().__init__(code)
        self.status = status
        self.code = code
        self.message = message


def missing():
    return DomainError(404, "NOT_FOUND", "This resource is unavailable.")


def denied():
    return DomainError(403, "FORBIDDEN", "Your campus access does not permit this action.")


def conflict(message="This resource has changed. Refresh and try again."):
    return DomainError(409, "STATE_CONFLICT", message)


def invalid(message):
    return DomainError(422, "VALIDATION_ERROR", message)


def uid():
    return str(uuid4())


def demo_id(key):
    return str(uuid5(NAMESPACE_URL, f"foundry-demo/{key}"))


PERSONAS = {
    "alice": ("Alice", "a", "student", "active"),
    "bob": ("Bob", "a", "student", "active"),
    "cara": ("Cara", "b", "student", "active"),
    "sam": ("Staff Sam", "a", "staff", "active"),
    "ada": ("Admin Ada", "a", "admin", "active"),
    "dan": ("Revoked Dan", "a", "student", "revoked"),
    "pending": ("Pending Pat", "a", "student", "pending"),
}
DEMO_CAMPUS = demo_id("campus/a")
DEMO_LIBRARY = demo_id("location/a/library")
DEMO_DESK = demo_id("location/a/desk")


def now():
    return instant(datetime.now(UTC))


def instant(value):
    return value.astimezone(UTC).isoformat(timespec="microseconds").replace("+00:00", "Z")


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def fingerprint(value):
    return hashlib.sha256(encode(value).encode()).hexdigest()


def paginate(rows, limit, cursor, key="id"):
    start = 0
    if cursor:
        try:
            last = base64.urlsafe_b64decode(cursor.encode()).decode()
            start = next(i + 1 for i, row in enumerate(rows) if row[key] == last)
        except (ValueError, StopIteration):
            raise invalid("The page cursor is invalid or expired.") from None
    items = rows[start:start + limit]
    next_cursor = None
    if items and start + limit < len(rows):
        next_cursor = base64.urlsafe_b64encode(items[-1][key].encode()).decode()
    return {"items": items, "next_cursor": next_cursor}


class Store:
    db_kind = "sqlite"

    def __init__(self, directory: Path, demo=True):
        self.demo = demo
        directory.mkdir(parents=True, exist_ok=True)
        self.storage = directory / "objects"
        self.storage.mkdir(exist_ok=True)
        self.database = directory / "foundry.sqlite3"
        db = sqlite3.connect(self.database, timeout=15)
        try:
            db.execute("PRAGMA journal_mode = WAL")
            db.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
        finally:
            db.close()
        with self.connection(write=True) as db:
            if demo:
                self.seed(db)
        self.signing_key = self.read_or_create_key(directory / "signing.key")

    @staticmethod
    def read_or_create_key(path):
        if not path.exists():
            temporary = path.with_name(path.name + "." + uid())
            descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            try:
                with os.fdopen(descriptor, "wb") as key_file:
                    key_file.write(secrets.token_bytes(32))
                try:
                    os.link(temporary, path)
                except FileExistsError:
                    pass
            finally:
                temporary.unlink(missing_ok=True)
        key = path.read_bytes()
        if len(key) != 32:
            raise RuntimeError("The local signing key must contain exactly 32 bytes.")
        return key

    @contextmanager
    def connection(self, write=False):
        db = sqlite3.connect(self.database, timeout=15, isolation_level=None, check_same_thread=False)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA foreign_keys = ON")
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    @staticmethod
    def seed(db):
        for slug, name in [("a", "NIAT × CDU Hyderabad"), ("b", "Fictional Campus B")]:
            campus = demo_id(f"campus/{slug}")
            db.execute("INSERT OR IGNORE INTO campuses(id,name) VALUES (?,?)", (campus, name))
            for location, label, on_site in [("library", "Library", 0), ("desk", "Collection Desk", 1), ("cafeteria", "Cafeteria", 0)]:
                db.execute(
                    "INSERT OR IGNORE INTO locations(id,campus_id,name,is_collection_point) VALUES (?,?,?,?)",
                    (demo_id(f"location/{slug}/{location}"), campus, label, on_site),
                )
        for slug, (name, campus, role, state) in PERSONAS.items():
            user = demo_id(f"user/{slug}")
            db.execute("INSERT OR IGNORE INTO profiles(user_id,display_name) VALUES (?,?)", (user, name))
            db.execute(
                "INSERT OR IGNORE INTO campus_memberships(id,user_id,campus_id,role,state) VALUES (?,?,?,?,?)",
                (demo_id(f"membership/{slug}/{campus}"), user, demo_id(f"campus/{campus}"), role, state),
            )
        found = demo_id("report/demo-headphones")
        old = db.execute("SELECT 1 FROM reports WHERE id=?", (found,)).fetchone()
        if old:
            return
        timestamp = now()
        db.execute(
            """INSERT INTO reports(id,campus_id,reporter_id,kind,title,description,category,event_start,event_end,
               event_location_id,submitted_at,updated_at,processing_state) VALUES (?,?,?,'found',?,?,?,?,?,?,?,?,'succeeded')""",
            (found, DEMO_CAMPUS, demo_id("user/bob"), "Black wireless headphones",
             "Over-ear headphones in a soft case.", "electronics", timestamp, timestamp, DEMO_LIBRARY, timestamp, timestamp),
        )
        db.execute(
            """INSERT INTO report_listings(report_id,campus_id,safe_title,safe_description,category,
               approximate_location_id,event_date,publication_state,source_version,updated_at)
               VALUES (?,?,?,?,?,?,?,'published',1,?)""",
            (found, DEMO_CAMPUS, "Black wireless headphones", "Over-ear headphones in a soft case.",
             "electronics", DEMO_LIBRARY, timestamp[:10], timestamp),
        )
        powerbank = demo_id("report/demo-powerbank")
        cafeteria = demo_id("location/a/cafeteria")
        db.execute(
            """INSERT INTO reports(id,campus_id,reporter_id,kind,title,description,category,colour,event_start,event_end,
               event_location_id,submitted_at,updated_at,processing_state) VALUES (?,?,?,'found',?,?,?,?,?,?,?,?,?,'succeeded')""",
            (powerbank, DEMO_CAMPUS, demo_id("user/bob"), "Charcoal USB-C power bank",
             "Slim 10,000mAh power bank with dual USB-C ports turned in after afternoon seminar.",
             "electronics", "Charcoal", timestamp, timestamp, cafeteria, timestamp, timestamp),
        )
        db.execute(
            """INSERT INTO report_listings(report_id,campus_id,safe_title,safe_description,category,
               approximate_location_id,event_date,safe_attributes,publication_state,source_version,updated_at)
               VALUES (?,?,?,?,?,?,?,'{"colour":"Charcoal"}','published',1,?)""",
            (powerbank, DEMO_CAMPUS, "Charcoal USB-C power bank",
             "Slim 10,000mAh power bank with dual USB-C ports turned in after afternoon seminar.",
             "electronics", cafeteria, timestamp[:10], timestamp),
        )
