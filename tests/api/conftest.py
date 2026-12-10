import io
import uuid

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from services.api.app.main import create_app
from services.api.app.store import DEMO_CAMPUS, DEMO_DESK, DEMO_LIBRARY, demo_id


@pytest.fixture
def app_factory(tmp_path):
    def _make(*, demo=True, environment="test", subdir="default"):
        return create_app(demo=demo, environment=environment, data_dir=tmp_path / subdir)

    return _make


@pytest.fixture
def client(tmp_path):
    app = create_app(demo=True, environment="test", data_dir=tmp_path)
    with TestClient(app) as session:
        yield session


def auth_headers(persona: str, idem: str | None = None) -> dict[str, str]:
    headers = {"Authorization": f"Bearer demo-{persona}"}
    if idem is not None:
        headers["Idempotency-Key"] = idem
    return headers


def make_image_bytes(fmt: str = "PNG", size=(24, 24), color=(22, 61, 50)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=color)
    img.save(buf, format=fmt)
    return buf.getvalue()


def create_report_via_api(
    client: TestClient,
    persona: str,
    *,
    kind: str = "lost",
    title: str = "Black wireless headphones",
    description: str = "Over-ear headphones in a soft pouch near reading booths.",
    category: str = "electronics",
    brand: str | None = "Sony",
    colour: str | None = "Black",
    location_id: str = DEMO_LIBRARY,
    campus_id: str = DEMO_CAMPUS,
    event_start: str = "2026-12-10T03:30:00Z",
    event_end: str = "2026-12-10T04:30:00Z",
    idem: str | None = None,
) -> dict:
    payload = {
        "campus_id": campus_id,
        "kind": kind,
        "title": title,
        "description": description,
        "category": category,
        "event_start": event_start,
        "event_end": event_end,
        "event_location_id": location_id,
    }
    if brand is not None:
        payload["brand"] = brand
    if colour is not None:
        payload["colour"] = colour
    res = client.post(
        "/api/v1/reports",
        json=payload,
        headers=auth_headers(persona, idem or f"rep-{uuid.uuid4()}"),
    )
    assert res.status_code == 201, res.text
    return res.json()


__all__ = [
    "DEMO_CAMPUS",
    "DEMO_DESK",
    "DEMO_LIBRARY",
    "auth_headers",
    "create_report_via_api",
    "demo_id",
    "make_image_bytes",
]
