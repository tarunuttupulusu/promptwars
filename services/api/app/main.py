"""FastAPI application entrypoint, authentication dependency, idempotent mutations, and REST endpoints."""

import hmac
import json
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from tempfile import gettempdir
from typing import Annotated, Literal
from urllib.parse import urlsplit
from uuid import UUID

import sqlite3
from fastapi import APIRouter, Depends, FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException

from . import schemas as s
from .auth import SupabaseAuth, demo_actor, unauthorized
from .domain import Domain
from .images import Images
from .inventory import ENGINE, Inventory, report_out
from .postgres_store import PostgresStore
from .recovery import InvalidPickup, Recovery
from .store import DomainError, Store, conflict, encode, fingerprint, uid

API = APIRouter(prefix="/api/v1")
AUTH = HTTPBearer(auto_error=False)
MODE_DIRECTORY = Path(__file__).resolve().parent.parent / ".local_storage"
KEY = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")
VARIANT = Literal["raw", "preview"]
ERRORS = {status: {"model": s.ErrorOut} for status in (400, 401, 403, 404, 409, 422, 429, 503)}
MUTATION_HEADER = {"parameters": [{
    "name": "Idempotency-Key", "in": "header", "required": True, "schema": {"type": "string", "maxLength": 128}
}]}


def flag(value):
    return value.strip().lower() in ("true", "yes", "1", "on")


def _ensure_actor_profile(store, actor: str, display_name: str, default_campus: str | None, auto_approve: bool) -> None:
    """Create the verified actor's profile and default campus membership if missing."""
    with store.connection(write=True) as db:
        db.execute("INSERT OR IGNORE INTO profiles(user_id,display_name) VALUES (?,?)", (actor, display_name))
        if not default_campus:
            return
        default_state = "active" if auto_approve else "pending"
        db.execute(
            """INSERT OR IGNORE INTO campus_memberships(id,user_id,campus_id,role,state)
               SELECT ?,?,id,'student',? FROM campuses WHERE id=? AND active=1""",
            (uid(), actor, default_state, default_campus),
        )
        if auto_approve:
            db.execute(
                "UPDATE campus_memberships SET state='active' WHERE user_id=? AND campus_id=? AND state='pending'",
                (actor, default_campus),
            )


def get_actor(request: Request, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(AUTH)]):
    if not credentials or credentials.scheme.lower() != "bearer" or len(credentials.credentials) > 8192:
        raise unauthorized()
    state = request.app.state
    if state.store.demo:
        return demo_actor(credentials.credentials)
    actor, profile_meta = state.auth.verify_with_profile(credentials.credentials)
    display_name = profile_meta.get("display_name") or "Campus member"
    _ensure_actor_profile(
        state.store,
        actor,
        display_name,
        state.default_campus,
        getattr(state, "auto_approve_default", False),
    )
    return actor


Actor = Annotated[str, Depends(get_actor)]
Campus = Annotated[UUID | None, Query()]
Limit = Annotated[int, Query(ge=1, le=50)]
Cursor = Annotated[str | None, Query(max_length=128)]


def page(campus_id: Campus = None, limit: Limit = 20, cursor: Cursor = None):
    return campus_id, limit, cursor


Page = Annotated[tuple, Depends(page)]


def error_data(error, request_id):
    return {"error": {"code": error.code, "message": error.message, "request_id": request_id}}


def read(request, actor, operation, *, write=False):
    store = request.app.state.store
    with store.connection(write=write) as db:
        return operation(Domain(db, actor, request.state.request_id, store))


def mutate(request, actor, payload, operation, status=200, *, key_required=True, pickup_claim=None):
    store = request.app.state.store
    key = request.headers.get("Idempotency-Key")
    if (key_required and not key) or (key is not None and not KEY.fullmatch(key)):
        raise DomainError(400, "IDEMPOTENCY_KEY_REQUIRED", "Provide a valid Idempotency-Key header.")
    action = (actor, request.method, request.url.path, key)
    body = payload.model_dump(mode="json", exclude_unset=True) if payload is not None else {}
    digest = hmac.digest(store.signing_key, fingerprint(body).encode(), "sha256").hex()
    with store.connection(write=True) as db:
        domain = Domain(db, actor, request.state.request_id, store, idempotency_key=key)
        record = db.execute("SELECT * FROM idempotency WHERE actor_id=? AND method=? AND resource=? AND key=?", action).fetchone() if key else None
        if record:
            if not hmac.compare_digest(record["fingerprint"], digest):
                raise DomainError(409, "IDEMPOTENCY_CONFLICT", "This key was already used with different data.")
            saved = json.loads(record["response"])
            for campus_id, minimum in saved["scopes"]:
                domain.campus(campus_id, minimum, hidden=True)
            if pickup_claim:
                result = Recovery(domain).replay_issue(pickup_claim, saved["response"]["pickup_session_id"])
            elif record["status"] >= 400:
                result = error_data(InvalidPickup(), request.state.request_id)
            else:
                result = saved["response"]
            return JSONResponse(result, status_code=record["status"])
        try:
            result = operation(domain)
        except InvalidPickup as error:
            # Verification attempts commit with the error result.
            result, status = error_data(error, request.state.request_id), error.status
        if key:
            saved_result = {"pickup_session_id": result["pickup_session_id"]} if pickup_claim else result
            saved = encode({"response": saved_result, "scopes": sorted(domain.scopes)})
            db.execute(
                "INSERT INTO idempotency(actor_id,method,resource,key,fingerprint,status,response) VALUES (?,?,?,?,?,?,?)",
                (*action, digest, status, saved),
            )
        return JSONResponse(result, status_code=status)


@API.get("/health")
def health(request: Request):
    return {"status": "ok", "demo_mode": request.app.state.store.demo,
            "database": getattr(request.app.state.store, "db_kind", "sqlite"),
            "matching_engine": ENGINE, "delivery": "local_inbox"}


@API.get("/me")
def me(request: Request, actor: Actor):
    return read(request, actor, Domain.me)


@API.patch("/me")
def profile(request: Request, actor: Actor, payload: s.ProfileEdit):
    return mutate(request, actor, payload, lambda d: d.edit_profile(payload), key_required=False)


@API.post("/membership-requests", status_code=201, openapi_extra=MUTATION_HEADER)
def membership_request(request: Request, actor: Actor, payload: s.MembershipRequest):
    return mutate(request, actor, payload, lambda d: d.request_membership(payload), 201)


@API.get("/admin/memberships")
def memberships(request: Request, actor: Actor, paging: Page):
    return read(request, actor, lambda d: d.memberships(*paging))


@API.post("/admin/memberships/{membership_id}/decision", openapi_extra=MUTATION_HEADER)
def membership_decision(request: Request, actor: Actor, membership_id: UUID, payload: s.MembershipDecision):
    return mutate(request, actor, payload, lambda d: d.decide_membership(membership_id, payload))


@API.get("/locations")
def locations(request: Request, actor: Actor, paging: Page):
    return read(request, actor, lambda d: d.locations(*paging))


@API.post("/admin/locations", status_code=201, openapi_extra=MUTATION_HEADER)
def add_location(request: Request, actor: Actor, payload: s.LocationCreate):
    return mutate(request, actor, payload, lambda d: d.create_location(payload), 201)


@API.post("/reports", status_code=201, response_model=s.ReportOut, openapi_extra=MUTATION_HEADER)
def create_report(request: Request, actor: Actor, payload: s.ReportCreate):
    return mutate(request, actor, payload, lambda d: Inventory(d).create(payload), 201)


@API.get("/reports/mine")
def my_reports(request: Request, actor: Actor, paging: Page):
    return read(request, actor, lambda d: Inventory(d).mine(*paging))


@API.get("/reports/{report_id}")
def report(request: Request, actor: Actor, report_id: UUID):
    def detail(d):
        row = d.report(report_id)
        return {**report_out(row), "images": Images(d).metadata(report_id)}
    return read(request, actor, detail)


@API.patch("/reports/{report_id}", response_model=s.ReportOut)
def edit_report(request: Request, actor: Actor, report_id: UUID, payload: s.ReportEdit):
    return mutate(request, actor, payload, lambda d: Inventory(d).edit(report_id, payload), key_required=False)


@API.post("/reports/{report_id}/cancel", response_model=s.ReportOut, openapi_extra=MUTATION_HEADER)
def cancel_report(request: Request, actor: Actor, report_id: UUID, payload: s.OptionalVersion = s.OptionalVersion()):
    return mutate(request, actor, payload, lambda d: Inventory(d).cancel(report_id, payload))


@API.post("/reports/{report_id}/evidence", status_code=201, openapi_extra=MUTATION_HEADER)
def report_evidence(request: Request, actor: Actor, report_id: UUID, payload: s.Evidence):
    return mutate(request, actor, payload, lambda d: Inventory(d).add_evidence(report_id, payload), 201)


@API.get("/listings")
def listings(request: Request, actor: Actor, paging: Page, category: Annotated[str | None, Query(max_length=80)] = None,
             q: Annotated[str | None, Query(max_length=120)] = None, location_id: UUID | None = None,
             kind: Annotated[Literal["lost", "found"] | None, Query()] = None):
    campus_id, limit, cursor = paging
    return read(request, actor, lambda d: Inventory(d).listings(campus_id, category, q, location_id, limit, cursor, kind=kind))


@API.get("/listings/{listing_id}")
def listing(request: Request, actor: Actor, listing_id: UUID):
    return read(request, actor, lambda d: (inv := Inventory(d)).listing_dto(inv.published(listing_id)))


@API.post("/listings/{listing_id}/flags", status_code=201, openapi_extra=MUTATION_HEADER)
def flag_listing(request: Request, actor: Actor, listing_id: UUID, payload: s.Reason):
    return mutate(request, actor, payload, lambda d: Inventory(d).flag(listing_id, payload), 201)


@API.post("/staff/listings/{listing_id}/moderate", openapi_extra=MUTATION_HEADER)
def moderate(request: Request, actor: Actor, listing_id: UUID, payload: s.Moderate):
    return mutate(request, actor, payload, lambda d: Inventory(d).moderate(listing_id, payload))


@API.post("/reports/{report_id}/upload-intents", status_code=201, openapi_extra=MUTATION_HEADER)
def upload_intent(request: Request, actor: Actor, report_id: UUID, payload: s.UploadIntent):
    return mutate(request, actor, payload, lambda d: Images(d).intent(report_id, payload), 201)


@API.put("/uploads/{upload_id}", openapi_extra={"requestBody": {"required": True, "content": {
    mime: {"schema": {"type": "string", "format": "binary"}} for mime in ("image/jpeg", "image/png", "image/webp")
}}})
async def upload(request: Request, actor: Actor, upload_id: UUID):
    await run_in_threadpool(read, request, actor, lambda d: Images(d).active_intent(upload_id))
    content = bytearray()
    async for chunk in request.stream():
        if len(content) + len(chunk) > s.MAX_IMAGE:
            raise DomainError(422, "VALIDATION_ERROR", "An image may contain at most 5 MiB.")
        content.extend(chunk)
    mime = request.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
    return await run_in_threadpool(read, request, actor, lambda d: Images(d).stage(upload_id, content, mime), write=True)


@API.post("/uploads/{upload_id}/finalize", openapi_extra=MUTATION_HEADER)
def finalize(request: Request, actor: Actor, upload_id: UUID, payload: s.Empty = s.Empty()):
    return mutate(request, actor, payload, lambda d: Images(d).finalize(upload_id))


@API.get("/images/{image_id}/access")
def image_access(request: Request, actor: Actor, image_id: UUID, variant: VARIANT = "raw"):
    return read(request, actor, lambda d: Images(d).access(image_id, variant))


@API.get("/images/{image_id}/content", include_in_schema=False)
def image_content(request: Request, image_id: UUID, variant: VARIANT, actor: UUID, expires: int,
                  signature: Annotated[str, Query(pattern=r"^[0-9a-f]{64}$")]):
    path, mime = read(request, str(actor), lambda d: Images(d).download(image_id, variant, expires, signature))
    return FileResponse(path, media_type=mime)


@API.get("/reports/{report_id}/matches")
def matches(request: Request, actor: Actor, report_id: UUID):
    return read(request, actor, lambda d: Inventory(d).suggestions(report_id))


@API.post("/matches/{match_id}/dismiss", openapi_extra=MUTATION_HEADER)
def dismiss(request: Request, actor: Actor, match_id: UUID, payload: s.Empty = s.Empty()):
    return mutate(request, actor, payload, lambda d: Inventory(d).dismiss(match_id))


@API.post("/claims", status_code=201, response_model=s.ClaimOut, openapi_extra=MUTATION_HEADER)
def create_claim(request: Request, actor: Actor, payload: s.ClaimCreate):
    return mutate(request, actor, payload, lambda d: Recovery(d).create(payload), 201)


@API.get("/claims/mine")
def claims(request: Request, actor: Actor, paging: Page):
    return read(request, actor, lambda d: Recovery(d).mine(*paging))


@API.get("/claims/{claim_id}")
def claim(request: Request, actor: Actor, claim_id: UUID):
    return read(request, actor, lambda d: Recovery(d).detail(claim_id), write=True)


@API.post("/claims/{claim_id}/evidence", response_model=s.ClaimOut, openapi_extra=MUTATION_HEADER)
def claim_evidence(request: Request, actor: Actor, claim_id: UUID, payload: s.Evidence):
    return mutate(request, actor, payload, lambda d: Recovery(d).evidence(claim_id, payload))


@API.post("/claims/{claim_id}/withdraw", response_model=s.ClaimOut, openapi_extra=MUTATION_HEADER)
def withdraw(request: Request, actor: Actor, claim_id: UUID, payload: s.OptionalVersion = s.OptionalVersion()):
    return mutate(request, actor, payload, lambda d: Recovery(d).withdraw(claim_id, payload))


@API.get("/staff/queue")
def queue(request: Request, actor: Actor, paging: Page):
    return read(request, actor, lambda d: Recovery(d).queue(*paging))


@API.get("/staff/claims/{claim_id}/suggested-questions")
def suggested_questions(request: Request, actor: Actor, claim_id: UUID):
    return read(request, actor, lambda d: Recovery(d).suggested_questions(claim_id))


@API.post("/staff/claims/{claim_id}/start-review", response_model=s.ClaimOut, openapi_extra=MUTATION_HEADER)
def review(request: Request, actor: Actor, claim_id: UUID, payload: s.RequiredVersion):
    return mutate(request, actor, payload, lambda d: Recovery(d).review(claim_id, payload))


@API.post("/staff/claims/{claim_id}/decision", response_model=s.ClaimOut, openapi_extra=MUTATION_HEADER)
def decision(request: Request, actor: Actor, claim_id: UUID, payload: s.ClaimDecision):
    return mutate(request, actor, payload, lambda d: Recovery(d).decision(claim_id, payload))


@API.post("/staff/claims/{claim_id}/revoke-approval", response_model=s.ClaimOut, openapi_extra=MUTATION_HEADER)
def reverse_approval(request: Request, actor: Actor, claim_id: UUID, payload: s.RevokeApproval):
    return mutate(request, actor, payload, lambda d: Recovery(d).reverse(claim_id, payload))


@API.post("/staff/reports/{report_id}/custody", status_code=201, openapi_extra=MUTATION_HEADER)
def custody(request: Request, actor: Actor, report_id: UUID, payload: s.Custody):
    return mutate(request, actor, payload, lambda d: Recovery(d).custody(report_id, payload), 201)


@API.post("/claims/{claim_id}/pickup-session", status_code=201, openapi_extra=MUTATION_HEADER)
def issue_pickup(request: Request, actor: Actor, claim_id: UUID, payload: s.Empty = s.Empty()):
    return mutate(request, actor, payload, lambda d: Recovery(d).issue(claim_id), 201, pickup_claim=claim_id)


@API.post("/staff/claims/{claim_id}/handover", openapi_extra=MUTATION_HEADER)
def handover(request: Request, actor: Actor, claim_id: UUID, payload: s.Handover):
    return mutate(request, actor, payload, lambda d: Recovery(d).handover(claim_id, payload))


@API.get("/notifications")
def notifications(request: Request, actor: Actor, paging: Page):
    return read(request, actor, lambda d: d.inbox(*paging))


@API.post("/notifications/{notification_id}/read", openapi_extra=MUTATION_HEADER)
def mark_read(request: Request, actor: Actor, notification_id: UUID, payload: s.Empty = s.Empty()):
    return mutate(request, actor, payload, lambda d: d.read_notification(notification_id))


@API.get("/admin/health")
def admin_health(request: Request, actor: Actor, campus_id: Campus = None):
    return read(request, actor, lambda d: d.admin_health(campus_id))


def origins(environment):
    value = os.getenv("ALLOWED_ORIGINS")
    if value is None and environment != "production":
        value = "http://localhost:5173,http://127.0.0.1:5173"
    found = []
    for origin in (item.strip() for item in (value or "").split(",")):
        if not origin:
            continue
        url = urlsplit(origin)
        valid_scheme = url.scheme == "https" or (environment != "production" and url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1"))
        if not valid_scheme or not url.hostname or url.path or url.query or url.fragment or "@" in url.netloc or "*" in origin:
            raise RuntimeError("ALLOWED_ORIGINS must contain exact HTTPS frontend origins.")
        found.append(origin)
    return found


def create_app(*, demo=None, environment=None, data_dir=None):
    vercel_env = os.getenv("VERCEL_ENV")
    env = "production" if vercel_env == "production" else (environment or os.getenv("ENV", "development")).strip().lower()
    demo_enabled = flag(os.getenv("DEMO_MODE", "false")) if demo is None else demo
    if demo_enabled and env == "production":
        raise RuntimeError("DEMO_MODE cannot run in production.")

    @asynccontextmanager
    async def lifespan(application):
        database_url = os.getenv("DATABASE_URL", "").strip()
        if demo_enabled and database_url:
            raise RuntimeError("DEMO_MODE cannot run against a Postgres DATABASE_URL.")
        if vercel_env in ("preview", "production") and not demo_enabled and not database_url:
            raise RuntimeError("The hosted Vercel API requires durable storage outside of a fictional Preview demo.")
        supabase_url = os.getenv("SUPABASE_URL", "").strip()
        if not demo_enabled and not supabase_url:
            raise RuntimeError("Configure SUPABASE_URL or start a local DEMO_MODE session.")
        application.state.auth = None if demo_enabled else SupabaseAuth(
            supabase_url, os.getenv("SUPABASE_JWT_ISSUER") or None, os.getenv("SUPABASE_JWT_SECRET") or None,
            os.getenv("SUPABASE_PUBLISHABLE_KEY", ""), os.getenv("SUPABASE_JWKS_URL") or None,
        )
        selected_directory = data_dir or os.getenv("FOUNDRY_DATA_DIR")
        storage_root = Path(gettempdir()) / "foundry" if vercel_env == "preview" else MODE_DIRECTORY
        directory = Path(selected_directory) if selected_directory else storage_root / ("demo" if demo_enabled else "auth")
        default_campus = os.getenv("FOUNDRY_DEFAULT_CAMPUS_ID")
        application.state.default_campus = str(UUID(default_campus)) if default_campus and not demo_enabled else None
        application.state.auto_approve_default = flag(os.getenv("FOUNDRY_AUTO_APPROVE_DEFAULT_CAMPUS", "false"))
        if database_url:
            application.state.store = PostgresStore(
                database_url,
                directory,
                supabase_url=supabase_url,
                supabase_secret_key=os.getenv("SUPABASE_SECRET_KEY", "").strip(),
            )
        else:
            application.state.store = Store(directory, demo=demo_enabled)
        try:
            yield
        finally:
            close = getattr(application.state.store, "close", None)
            if callable(close):
                close()

    application = FastAPI(title="Foundry API", version="1.0.0", lifespan=lifespan, responses=ERRORS,
                          docs_url=None if env == "production" else "/docs",
                          redoc_url=None if env == "production" else "/redoc")
    application.add_middleware(CORSMiddleware, allow_origins=origins(env), allow_methods=["GET", "POST", "PATCH", "PUT"],
                               allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
                               expose_headers=["X-Request-ID", "Retry-After"])

    @application.middleware("http")
    async def headers(request, call_next):
        request.state.request_id = uid()
        response = await call_next(request)
        response.headers.update({"X-Request-ID": request.state.request_id, "X-Content-Type-Options": "nosniff",
                                 "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
                                 "Cache-Control": "no-store"})
        if request.url.path.startswith("/api/"):
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        if env == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        return response

    @application.exception_handler(DomainError)
    async def domain_error(request, error):
        headers = {"WWW-Authenticate": "Bearer"} if error.status == 401 else None
        if error.status == 429:
            headers = {"Retry-After": "900"}
        return JSONResponse(error_data(error, request.state.request_id), status_code=error.status, headers=headers)

    @application.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        malformed = any(item["type"] == "json_invalid" for item in exc.errors())
        return await domain_error(request, DomainError(400 if malformed else 422, "VALIDATION_ERROR",
                                                        "Some request fields are missing or invalid."))

    @application.exception_handler(HTTPException)
    async def http_error(request, exc):
        return await domain_error(request, DomainError(exc.status_code, "HTTP_ERROR", "This HTTP operation is unavailable."))

    @application.exception_handler(sqlite3.OperationalError)
    async def database_error(request, exc):
        return await domain_error(request, DomainError(503, "DATABASE_UNAVAILABLE", "The local database is temporarily unavailable."))

    @application.exception_handler(sqlite3.IntegrityError)
    async def integrity_error(request, exc):
        return await domain_error(request, conflict())

    application.include_router(API)
    return application


app = create_app()
