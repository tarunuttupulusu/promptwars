import ssl
from types import SimpleNamespace

import pytest

from services.api.app.postgres_store import PostgresStore, _translate_sql


def test_translate_sql_rewrites_sqlite_idioms_safely():
    sql, params = _translate_sql(
        "INSERT OR IGNORE INTO profiles(user_id, display_name) VALUES (?, ?)",
        ("u-1", "Aanya?"),
    )
    assert sql == "INSERT INTO profiles(user_id, display_name) VALUES (%s, %s) ON CONFLICT DO NOTHING"
    assert params == ("u-1", "Aanya?")

    named_sql, named_params = _translate_sql(
        "SELECT id FROM campuses WHERE id = :cid AND active = 1",
        {"cid": "campus-a"},
    )
    assert named_sql == "SELECT id FROM campuses WHERE id = %s AND active=true"
    assert named_params == ("campus-a",)

    literal_sql, literal_params = _translate_sql(
        "SELECT * FROM reports WHERE title = 'What?' AND kind = ?",
        ("lost",),
    )
    assert literal_sql == "SELECT * FROM reports WHERE title = 'What?' AND kind = %s"
    assert literal_params == ("lost",)


def test_parse_dsn_enforces_strict_tls_by_default(monkeypatch):
    monkeypatch.delenv("DATABASE_SSL_NOVERIFY", raising=False)
    monkeypatch.delenv("SUPABASE_DB_CA_CERT", raising=False)

    cfg = PostgresStore._parse_dsn("postgresql://user:p%40ss@db.example.com:5432/postgres")
    assert cfg["user"] == "user"
    assert cfg["password"] == "p@ss"
    assert cfg["host"] == "db.example.com"
    assert cfg["port"] == 5432
    assert cfg["database"] == "postgres"
    assert cfg["ssl_context"].verify_mode == ssl.CERT_REQUIRED
    assert cfg["ssl_context"].check_hostname is True

    monkeypatch.setenv("DATABASE_SSL_NOVERIFY", "true")
    relaxed = PostgresStore._parse_dsn("postgresql://user:pass@pooler.example.com:5432/postgres")
    assert relaxed["ssl_context"].verify_mode == ssl.CERT_NONE
    assert relaxed["ssl_context"].check_hostname is False

    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        PostgresStore._parse_dsn("http://not-postgres")


def test_postgres_store_pool_reuses_healthy_connections_and_closes(monkeypatch, tmp_path):
    created = []

    class FakeCursor:
        description = [("ok",)]
        rowcount = 1

        def execute(self, sql, params=None):
            self.last = (sql, params)

        def fetchall(self):
            return [(1,)]

        def close(self):
            pass

    class FakeRawConn:
        def __init__(self):
            self.autocommit = True
            self.closed = False
            self.commits = 0
            self.rollbacks = 0

        def cursor(self):
            return FakeCursor()

        def commit(self):
            self.commits += 1

        def rollback(self):
            self.rollbacks += 1

        def close(self):
            self.closed = True

    def fake_connect(**kwargs):
        conn = FakeRawConn()
        created.append(conn)
        return conn

    monkeypatch.setattr("services.api.app.postgres_store.pg8000.dbapi.connect", fake_connect)
    store = PostgresStore("postgresql://user:pass@db.example.com:5432/postgres", tmp_path, pool_size=2)

    with store.connection() as db:
        assert db.execute("SELECT 1").fetchone()["ok"] == 1
    assert len(created) == 1
    assert created[0].closed is False

    # Second sequential checkout reuses the pooled connection instead of reconnecting.
    with store.connection(write=True) as db:
        assert db.execute("SELECT 1").fetchone()[0] == 1
    assert len(created) == 1
    assert created[0].closed is False

    store.close()
    assert created[0].closed is True


def test_postgres_store_discards_broken_connection_on_interface_error(monkeypatch, tmp_path):
    import sqlite3
    import pg8000.exceptions

    created = []

    class BrokenCursor:
        description = None
        rowcount = 0

        def execute(self, sql, params=None):
            if "SELECT" in sql:
                raise pg8000.exceptions.InterfaceError("connection lost")

        def close(self):
            pass

    class FakeConn:
        def __init__(self):
            self.autocommit = True
            self.closed = False

        def cursor(self):
            return BrokenCursor()

        def commit(self):
            pass

        def rollback(self):
            pass

        def close(self):
            self.closed = True

    def fake_connect(**kwargs):
        conn = FakeConn()
        created.append(conn)
        return conn

    monkeypatch.setattr("services.api.app.postgres_store.pg8000.dbapi.connect", fake_connect)
    store = PostgresStore("postgresql://user:pass@db.example.com:5432/postgres", tmp_path, pool_size=2)

    with pytest.raises(sqlite3.OperationalError, match="interrupted"):
        with store.connection() as db:
            db.execute("SELECT 1")

    assert len(created) == 1
    assert created[0].closed is True
    store.close()
