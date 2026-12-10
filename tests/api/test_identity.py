from datetime import UTC, datetime, timedelta
import uuid

from fastapi.testclient import TestClient
import jwt
import pytest

from services.api.app.main import create_app, origins
from services.api.app.store import DEMO_CAMPUS, DEMO_LIBRARY, demo_id
from tests.api.conftest import auth_headers


def test_health_and_unauthenticated_boundary(client):
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["demo_mode"] is True

    for path in ("/api/v1/me", "/api/v1/listings", "/api/v1/reports/mine"):
        resp = client.get(path)
        assert resp.status_code == 401
        err = resp.json()["error"]
        assert err["code"] == "UNAUTHENTICATED"
        assert err["request_id"]


def test_vercel_preview_demo_uses_temporary_storage(monkeypatch, tmp_path):
    monkeypatch.setenv("VERCEL_ENV", "preview")
    monkeypatch.delenv("FOUNDRY_DATA_DIR", raising=False)
    monkeypatch.setattr("services.api.app.main.gettempdir", lambda: str(tmp_path))

    app = create_app(demo=True, environment="development")
    with TestClient(app) as client:
        response = client.get("/api/v1/health")
        assert response.status_code == 200
        assert response.json()["demo_mode"] is True
        assert app.state.store.database.is_relative_to(tmp_path)


def test_vercel_production_rejects_demo_with_development_env(monkeypatch):
    monkeypatch.setenv("VERCEL_ENV", "production")
    with pytest.raises(RuntimeError, match="DEMO_MODE cannot run in production"):
        create_app(demo=True, environment="development")


@pytest.mark.parametrize("target", ["preview", "production"])
def test_vercel_hosted_api_rejects_non_demo_without_durable_storage(monkeypatch, target):
    monkeypatch.setenv("VERCEL_ENV", target)
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    app = create_app(demo=False, environment="development")

    with pytest.raises(RuntimeError, match="durable storage"), TestClient(app):
        pass


def test_t01_verified_user_without_active_membership_denied(client):
    me = client.get("/api/v1/me", headers=auth_headers("pending"))
    assert me.status_code == 200
    assert me.json()["capabilities"]["report"] is False

    listings = client.get(
        "/api/v1/listings",
        params={"campus_id": DEMO_CAMPUS},
        headers=auth_headers("pending"),
    )
    assert listings.status_code == 403
    assert listings.json()["error"]["code"] == "FORBIDDEN"

    locs = client.get(
        "/api/v1/locations",
        params={"campus_id": DEMO_CAMPUS},
        headers=auth_headers("pending"),
    )
    assert locs.status_code == 403


def test_t02_no_role_or_campus_self_promotion(client):
    # Profile edit rejects unknown/sensitive fields like role or state
    bad_profile = client.patch(
        "/api/v1/me",
        json={"display_name": "Alice", "role": "admin"},
        headers=auth_headers("alice"),
    )
    assert bad_profile.status_code == 422

    # Membership request rejects role injection
    bad_req = client.post(
        "/api/v1/membership-requests",
        json={"campus_id": demo_id("campus/b"), "role": "admin"},
        headers=auth_headers("alice", "mem-role-inject"),
    )
    assert bad_req.status_code == 422

    # Valid membership request creates ONLY a pending student membership
    ok_req = client.post(
        "/api/v1/membership-requests",
        json={"campus_id": demo_id("campus/b")},
        headers=auth_headers("alice", "mem-req-b"),
    )
    assert ok_req.status_code == 201
    assert ok_req.json()["role"] == "student"
    assert ok_req.json()["state"] == "pending"

    # Student Alice cannot approve her own or anyone else's membership
    pending_id = ok_req.json()["id"]
    deny_alice = client.post(
        f"/api/v1/admin/memberships/{pending_id}/decision",
        json={"action": "approve"},
        headers=auth_headers("alice", "self-approve"),
    )
    assert deny_alice.status_code in (403, 404)

    # Campus A Admin Ada cannot approve a membership on Campus B
    cross_admin = client.post(
        f"/api/v1/admin/memberships/{pending_id}/decision",
        json={"action": "approve"},
        headers=auth_headers("ada", "cross-campus-admin"),
    )
    assert cross_admin.status_code == 404

    # Campus A Admin Ada cannot strip the last active admin of Campus A
    ada_mem_id = demo_id("membership/ada/a")
    last_admin = client.post(
        f"/api/v1/admin/memberships/{ada_mem_id}/decision",
        json={"action": "change_role", "role": "student"},
        headers=auth_headers("ada", "strip-last-admin"),
    )
    assert last_admin.status_code == 409

    # Report creation rejects client-supplied reporter_id / state / reserved_claim_id
    bad_report = client.post(
        "/api/v1/reports",
        json={
            "campus_id": DEMO_CAMPUS,
            "kind": "lost",
            "title": "Test",
            "description": "Test description",
            "category": "electronics",
            "event_start": "2026-12-10T03:30:00Z",
            "event_end": "2026-12-10T04:30:00Z",
            "event_location_id": DEMO_LIBRARY,
            "state": "returned",
        },
        headers=auth_headers("alice", "rep-state-inject"),
    )
    assert bad_report.status_code == 422


def test_t06_cross_campus_isolation_denies_guessed_ids(client):
    campus_a_listing = demo_id("report/demo-headphones")
    # Campus B student Cara cannot read Campus A listings or guessed IDs
    board_b = client.get("/api/v1/listings", headers=auth_headers("cara"))
    assert board_b.status_code == 200
    assert board_b.json()["items"] == []

    guessed_listing = client.get(f"/api/v1/listings/{campus_a_listing}", headers=auth_headers("cara"))
    assert guessed_listing.status_code == 404

    guessed_report = client.get(f"/api/v1/reports/{campus_a_listing}", headers=auth_headers("cara"))
    assert guessed_report.status_code == 404

    guessed_locs = client.get(
        "/api/v1/locations",
        params={"campus_id": DEMO_CAMPUS},
        headers=auth_headers("cara"),
    )
    assert guessed_locs.status_code == 403

    # Unknown UUID does not leak existence
    random_uuid = str(uuid.uuid4())
    assert client.get(f"/api/v1/listings/{random_uuid}", headers=auth_headers("alice")).status_code == 404


def test_t23_revoked_member_denied_immediately_and_cannot_re_request(client):
    # Pre-revoked Dan is denied
    assert client.get("/api/v1/listings", params={"campus_id": DEMO_CAMPUS}, headers=auth_headers("dan")).status_code == 403

    # Active Bob can browse Campus A
    assert client.get("/api/v1/listings", params={"campus_id": DEMO_CAMPUS}, headers=auth_headers("bob")).status_code == 200

    # Admin Ada revokes Bob
    bob_mem_id = demo_id("membership/bob/a")
    revoked = client.post(
        f"/api/v1/admin/memberships/{bob_mem_id}/decision",
        json={"action": "revoke", "reason": "Left campus"},
        headers=auth_headers("ada", "revoke-bob"),
    )
    assert revoked.status_code == 200
    assert revoked.json()["state"] == "revoked"

    # Bob loses access immediately
    assert client.get("/api/v1/listings", params={"campus_id": DEMO_CAMPUS}, headers=auth_headers("bob")).status_code == 403
    assert client.get(
        f"/api/v1/reports/{demo_id('report/demo-headphones')}",
        headers=auth_headers("bob"),
    ).status_code == 404

    # Revoked Bob cannot self-request membership again
    re_req = client.post(
        "/api/v1/membership-requests",
        json={"campus_id": DEMO_CAMPUS},
        headers=auth_headers("bob", "bob-re-request"),
    )
    assert re_req.status_code == 403


def test_demo_rejected_in_production_and_database_url_rejected(tmp_path, monkeypatch):
    with pytest.raises(RuntimeError, match="DEMO_MODE"):
        create_app(demo=True, environment="production", data_dir=tmp_path)

    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/foundry")
    app = create_app(demo=True, environment="development", data_dir=tmp_path)
    with pytest.raises(RuntimeError, match="Postgres"):
        with TestClient(app):
            pass


def test_vercel_https_cors_and_supabase_jwt_verification(tmp_path, monkeypatch):
    # Production CORS accepts exact HTTPS Vercel origin and rejects wildcards / plain HTTP
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://foundry-campus.vercel.app")
    assert origins("production") == ["https://foundry-campus.vercel.app"]

    monkeypatch.setenv("ALLOWED_ORIGINS", "*")
    with pytest.raises(RuntimeError, match="ALLOWED_ORIGINS"):
        origins("production")

    monkeypatch.setenv("ALLOWED_ORIGINS", "http://foundry-campus.vercel.app")
    with pytest.raises(RuntimeError, match="ALLOWED_ORIGINS"):
        origins("production")

    # Real Supabase HS256 JWT verification when DEMO_MODE=false
    secret = "super-secret-supabase-jwt-signing-key-32bytes"
    supa_url = "https://example-project.supabase.co"
    user_id = str(uuid.uuid4())
    campus_id = str(uuid.uuid4())

    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://foundry-campus.vercel.app")
    monkeypatch.setenv("SUPABASE_URL", supa_url)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key")
    monkeypatch.setenv("SUPABASE_JWT_SECRET", secret)
    monkeypatch.setenv("FOUNDRY_DEFAULT_CAMPUS_ID", campus_id)

    now_dt = datetime.now(UTC)

    def make_jwt(*, confirmed=True, is_anon=False, role_claim="admin", aud="authenticated"):
        payload = {
            "sub": user_id,
            "aud": aud,
            "iss": f"{supa_url}/auth/v1",
            "iat": int(now_dt.timestamp()),
            "exp": int((now_dt + timedelta(minutes=10)).timestamp()),
            "role": role_claim,
            "app_metadata": {"role": role_claim},
            "is_anonymous": is_anon,
        }
        return jwt.encode(payload, secret, algorithm="HS256")

    class FakeResp:
        def __init__(self, status_code, data):
            self.status_code = status_code
            self._data = data

        def json(self):
            return self._data

    confirmed_flag = {"value": "2026-12-10T00:00:00Z"}

    def fake_httpx_get(url, headers=None, timeout=4):
        return FakeResp(200, {"id": user_id, "email_confirmed_at": confirmed_flag["value"]})

    monkeypatch.setattr("services.api.app.auth.httpx.get", fake_httpx_get)

    app = create_app(demo=False, environment="production", data_dir=tmp_path / "prod-auth")
    with TestClient(app) as prod_client:
        with prod_client.app.state.store.connection(write=True) as db:
            db.execute("INSERT INTO campuses(id, name) VALUES (?, ?)", (campus_id, "Prod Campus"))

        # Even if client JWT claims role='admin', server ignores it and creates a pending student membership
        token = make_jwt(role_claim="admin")
        me_res = prod_client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {token}", "Origin": "https://foundry-campus.vercel.app"},
        )
        assert me_res.status_code == 200
        assert me_res.headers.get("access-control-allow-origin") == "https://foundry-campus.vercel.app"
        me_body = me_res.json()
        assert me_body["demo_mode"] is False
        assert me_body["capabilities"]["report"] is False
        assert me_body["capabilities"]["staff"] is False
        assert me_body["capabilities"]["admin"] is False
        assert me_body["capabilities"]["can_report"] is False
        assert me_body["memberships"][0]["role"] == "student"
        assert me_body["memberships"][0]["state"] == "pending"

        # Pending membership still cannot browse board
        assert prod_client.get(
            "/api/v1/listings",
            params={"campus_id": campus_id},
            headers={"Authorization": f"Bearer {token}"},
        ).status_code == 403

        # Anonymous JWT rejected
        assert prod_client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {make_jwt(is_anon=True)}"},
        ).status_code == 401

        # Unconfirmed email rejected
        confirmed_flag["value"] = None
        assert prod_client.get(
            "/api/v1/me",
            headers={"Authorization": f"Bearer {token}"},
        ).status_code == 401

    # When FOUNDRY_AUTO_APPROVE_DEFAULT_CAMPUS=true, verified users get active student access (never admin/staff)
    confirmed_flag["value"] = "2026-12-10T00:00:00Z"
    monkeypatch.setenv("FOUNDRY_AUTO_APPROVE_DEFAULT_CAMPUS", "true")
    auto_app = create_app(demo=False, environment="production", data_dir=tmp_path / "prod-auto")
    with TestClient(auto_app) as auto_client:
        with auto_client.app.state.store.connection(write=True) as db:
            db.execute("INSERT INTO campuses(id, name) VALUES (?, ?)", (campus_id, "Prod Campus"))
        auto_me = auto_client.get("/api/v1/me", headers={"Authorization": f"Bearer {make_jwt(role_claim='admin')}"})
        assert auto_me.status_code == 200
        body = auto_me.json()
        assert body["memberships"][0]["role"] == "student"
        assert body["memberships"][0]["state"] == "active"
        assert body["capabilities"]["can_report"] is True
        assert body["capabilities"]["admin"] is False

