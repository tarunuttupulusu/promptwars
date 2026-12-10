"""PostgreSQL (pg8000) connection-pooled store and Supabase Storage adapter for Foundry."""

import json
import os
import queue
import re
import sqlite3
import ssl
from contextlib import contextmanager, suppress
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit
from uuid import UUID

import httpx
import pg8000.dbapi
import pg8000.exceptions

from .store import Store, instant

_NAMED_PARAM = re.compile(r":([A-Za-z_][A-Za-z0-9_]*)")
_TOKEN_OUTSIDE_STRINGS = re.compile(r"('(?:''|[^'])*'|\"(?:\"\"|[^\"])*\")|(\?)|(:[A-Za-z_][A-Za-z0-9_]*)")


def _normalize_value(value):
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, datetime):
        return instant(value)
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, (memoryview, bytearray)):
        return bytes(value)
    if isinstance(value, (dict, list)):
        return json.dumps(value, sort_keys=True, separators=(",", ":"))
    return value


class PgRow(dict):
    """Row supporting both column-name lookup (`row['id']`) and positional access (`row[0]`)."""

    def __init__(self, columns: list[str], values: tuple | list):
        normalized = [_normalize_value(v) for v in values]
        super().__init__(zip(columns, normalized))
        self._values = tuple(normalized)

    def __getitem__(self, key):
        if isinstance(key, int):
            return self._values[key]
        return super().__getitem__(key)


class PgCursorResult:
    def __init__(self, columns: list[str], rows: list[tuple], rowcount: int):
        self._rows = [PgRow(columns, r) for r in rows] if columns else []
        self.rowcount = rowcount

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return self._rows


def _translate_sql(sql: str, params):
    text = sql.strip()

    # Translate SQLite INSERT OR IGNORE -> PostgreSQL INSERT ... ON CONFLICT DO NOTHING
    is_ignore = False
    if re.match(r"^INSERT\s+OR\s+IGNORE\s+INTO\b", text, re.IGNORECASE):
        text = re.sub(r"^INSERT\s+OR\s+IGNORE\s+INTO\b", "INSERT INTO", text, count=1, flags=re.IGNORECASE)
        is_ignore = True

    # Map idempotency table name to private.idempotency_keys
    text = re.sub(r"\b(FROM|INTO)\s+idempotency\b", r"\1 private.idempotency_keys", text, flags=re.IGNORECASE)

    # Boolean columns in PostgreSQL vs integer 0/1 in SQLite
    text = re.sub(r"\bactive\s*=\s*1\b", "active=true", text, flags=re.IGNORECASE)
    text = re.sub(r"\bstaged\s*=\s*1\b", "staged=true", text, flags=re.IGNORECASE)

    # ORDER BY rowid -> id
    text = re.sub(r"\b([A-Za-z_]\.)?rowid\b", r"\1id", text, flags=re.IGNORECASE)

    # SQLite json_extract & instr -> PostgreSQL equivalents
    text = re.sub(
        r"json_extract\(\s*safe_payload\s*,\s*'\$\.campus_id'\s*\)",
        "safe_payload->>'campus_id'",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(
        r"instr\(\s*lower\(([^)]+)\)\s*,\s*lower\(\?\)\s*\)\s*>\s*0",
        r"strpos(lower(\1),lower(?))>0",
        text,
        flags=re.IGNORECASE,
    )

    # Explicit type hints on nullable filter parameters in listings() (keep '?' so bound_values align)
    text = text.replace("(? IS NULL OR lower(l.category)=lower(?))", "(?::text IS NULL OR lower(l.category)=lower(?::text))")
    text = text.replace("(? IS NULL OR l.approximate_location_id=?)", "(?::uuid IS NULL OR l.approximate_location_id=?::uuid)")
    text = text.replace("(? IS NULL OR strpos(lower(l.safe_title || ' ' || l.safe_description),lower(?))>0)", "(?::text IS NULL OR strpos(lower(l.safe_title || ' ' || l.safe_description),lower(?::text))>0)")

    # Replace ? or :named placeholders outside string literals
    bound_values: list = []
    if isinstance(params, dict):
        def _sub(match):
            if match.group(1):
                return match.group(1)
            if match.group(3):
                bound_values.append(params[match.group(3)[1:]])
                return "%s"
            raise ValueError("Positional '?' placeholder used with dict parameters.")
        translated = _TOKEN_OUTSIDE_STRINGS.sub(_sub, text)
    else:
        seq = list(params) if params is not None else []
        idx = 0

        def _sub(match):
            nonlocal idx
            if match.group(1):
                return match.group(1)
            if match.group(2):
                bound_values.append(seq[idx])
                idx += 1
                return "%s"
            return match.group(0)

        translated = _TOKEN_OUTSIDE_STRINGS.sub(_sub, text)

    if is_ignore and "ON CONFLICT" not in translated.upper():
        translated = f"{translated} ON CONFLICT DO NOTHING"

    # Adapt locations INSERT types (aliases JSON string -> text[], is_collection_point int -> bool)
    if re.match(r"^INSERT\s+INTO\s+locations\b", translated, re.IGNORECASE) and len(bound_values) == 6:
        aliases_val = bound_values[3]
        if isinstance(aliases_val, str):
            bound_values[3] = json.loads(aliases_val)
        bound_values[5] = bool(bound_values[5])

    return translated, tuple(bound_values)


class PgConnection:
    def __init__(self, conn):
        self._conn = conn

    def execute(self, sql: str, params=()):
        translated, values = _translate_sql(sql, params)
        cur = self._conn.cursor()
        try:
            if values:
                cur.execute(translated, values)
            else:
                cur.execute(translated)
            columns = [desc[0] for desc in cur.description] if cur.description else []
            rows = cur.fetchall() if columns else []
            rowcount = cur.rowcount if cur.rowcount is not None else 0
            return PgCursorResult(columns, rows, rowcount)
        except pg8000.exceptions.DatabaseError as exc:
            detail = exc.args[0] if exc.args and isinstance(exc.args[0], dict) else {}
            code = detail.get("C", "")
            if code in ("23505", "23503", "23514", "23502"):
                raise sqlite3.IntegrityError(detail.get("M", str(exc))) from exc
            if code in ("40001", "40P01"):
                raise sqlite3.OperationalError(detail.get("M", str(exc))) from exc
            raise
        except pg8000.exceptions.InterfaceError as exc:
            raise sqlite3.OperationalError(f"PostgreSQL connection interrupted: {exc}") from exc
        finally:
            cur.close()


class PostgresStore:
    """Thread-safe PostgreSQL & Supabase Storage store compatible with Foundry domain services."""

    db_kind = "postgres"

    def __init__(
        self,
        database_url: str,
        directory: Path,
        *,
        supabase_url: str = "",
        supabase_secret_key: str = "",
        pool_size: int = 8,
    ):
        self.demo = False
        self.database_url = database_url
        directory.mkdir(parents=True, exist_ok=True)
        self.storage = directory / "objects"
        self.storage.mkdir(exist_ok=True)
        self.signing_key = Store.read_or_create_key(directory / "signing.key")
        self.supabase_url = supabase_url.rstrip("/")
        self.supabase_secret_key = supabase_secret_key
        self._conn_kwargs = self._parse_dsn(database_url)
        self._pool: queue.LifoQueue = queue.LifoQueue(maxsize=max(1, pool_size))
        self._http = httpx.Client(timeout=15)

    @staticmethod
    def _build_ssl_context(query: dict[str, list[str]]) -> ssl.SSLContext | None:
        sslmode = (query.get("sslmode", [""])[0] or "").strip().lower()
        if sslmode == "disable":
            return None
        ca_cert = (query.get("sslrootcert", [""])[0] or os.getenv("SUPABASE_DB_CA_CERT", "")).strip()
        ssl_ctx = ssl.create_default_context(cafile=ca_cert) if ca_cert else ssl.create_default_context()
        noverify = (
            sslmode == "no-verify"
            or os.getenv("DATABASE_SSL_NOVERIFY", "").strip().lower() in ("true", "1", "yes", "on")
        )
        if noverify and not ca_cert:
            # Explicit opt-in for managed session poolers presenting an unbundled root CA.
            ssl_ctx.check_hostname = False
            ssl_ctx.verify_mode = ssl.CERT_NONE
        return ssl_ctx

    @classmethod
    def _parse_dsn(cls, dsn: str) -> dict:
        parsed = urlsplit(dsn)
        if parsed.scheme not in ("postgresql", "postgres") or not parsed.hostname:
            raise RuntimeError("DATABASE_URL must be a valid postgresql:// URI.")
        query = parse_qs(parsed.query)
        return {
            "user": unquote(parsed.username or "postgres"),
            "password": unquote(parsed.password or ""),
            "host": parsed.hostname,
            "port": parsed.port or 5432,
            "database": (parsed.path or "/postgres").lstrip("/") or "postgres",
            "ssl_context": cls._build_ssl_context(query),
            "timeout": 12,
        }

    def _open_raw(self):
        try:
            raw = pg8000.dbapi.connect(**self._conn_kwargs)
        except Exception as exc:
            raise sqlite3.OperationalError(f"PostgreSQL connection failed: {exc}") from exc
        raw.autocommit = False
        cur = raw.cursor()
        try:
            cur.execute("SET search_path TO public, private, extensions")
            raw.commit()
        finally:
            cur.close()
        return raw

    @staticmethod
    def _close_quietly(raw) -> None:
        with suppress(Exception):
            raw.close()

    def _acquire_raw(self):
        while True:
            try:
                raw = self._pool.get_nowait()
            except queue.Empty:
                return self._open_raw()
            try:
                raw.rollback()
                return raw
            except Exception:
                self._close_quietly(raw)

    def _release_raw(self, raw, *, broken: bool = False) -> None:
        if broken:
            self._close_quietly(raw)
            return
        try:
            self._pool.put_nowait(raw)
        except queue.Full:
            self._close_quietly(raw)

    def close(self) -> None:
        """Drain pooled DB connections and close the shared HTTP client."""
        while True:
            try:
                raw = self._pool.get_nowait()
            except queue.Empty:
                break
            self._close_quietly(raw)
        self._http.close()

    @contextmanager
    def connection(self, write=False):
        raw = self._acquire_raw()
        wrapper = PgConnection(raw)
        broken = False
        try:
            yield wrapper
            raw.commit()
        except sqlite3.OperationalError:
            broken = True
            with suppress(Exception):
                raw.rollback()
            raise
        except BaseException:
            try:
                raw.rollback()
            except Exception:
                broken = True
            raise
        finally:
            self._release_raw(raw, broken=broken)

    def upload_storage(self, bucket: str, object_key: str, content: bytes, mime: str) -> bool:
        if not self.supabase_url or not self.supabase_secret_key:
            return False
        url = f"{self.supabase_url}/storage/v1/object/{bucket}/{object_key}"
        resp = self._http.post(
            url,
            content=content,
            headers={
                "apikey": self.supabase_secret_key,
                "Authorization": f"Bearer {self.supabase_secret_key}",
                "Content-Type": mime,
                "x-upsert": "true",
            },
        )
        return resp.status_code in (200, 201)

    def download_storage(self, bucket: str, object_key: str) -> bytes | None:
        if not self.supabase_url or not self.supabase_secret_key:
            return None
        url = f"{self.supabase_url}/storage/v1/object/{bucket}/{object_key}"
        resp = self._http.get(
            url,
            headers={
                "apikey": self.supabase_secret_key,
                "Authorization": f"Bearer {self.supabase_secret_key}",
            },
        )
        if resp.status_code == 200:
            return resp.content
        return None
