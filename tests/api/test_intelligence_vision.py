import io

from PIL import Image

from services.api.app.intelligence import analyze_image_palette, suggest_verification_questions
from services.api.app.store import DEMO_CAMPUS, DEMO_LIBRARY
from tests.api.conftest import auth_headers


def _make_png(rgb: tuple[int, int, int], size: tuple[int, int] = (48, 32)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, rgb).save(buf, format="PNG")
    return buf.getvalue()


def test_analyze_image_palette_detects_dominant_colour_and_aspect():
    blue_img = _make_png((28, 92, 220), size=(64, 40))
    blue_info = analyze_image_palette(blue_img)
    assert blue_info["dominant_colour"] == "blue"
    assert blue_info["aspect"] == "landscape"
    assert blue_info["vision_source"] == "pil-pixel-analyzer-v1"

    black_img = _make_png((18, 18, 22), size=(32, 64))
    black_info = analyze_image_palette(black_img)
    assert black_info["dominant_colour"] == "black"
    assert black_info["aspect"] == "portrait"

    assert analyze_image_palette(b"not-an-image") == {}


def test_suggest_verification_questions_returns_targeted_neutral_prompts():
    qs = suggest_verification_questions("electronics", {"category": "electronics"}, ["Brand information missing"])
    assert len(qs) == 3
    assert any("brand" in q.lower() for q in qs)
    assert any("stickers" in q.lower() or "scratches" in q.lower() for q in qs)


def test_image_upload_enriches_visual_colour_and_improves_matching(client):
    lost = client.post(
        "/api/v1/reports",
        json={
            "campus_id": DEMO_CAMPUS,
            "kind": "lost",
            "title": "Insulated bottle",
            "description": "Steel bottle left near library entrance.",
            "category": "drinkware",
            "colour": "blue",
            "event_start": "2026-12-10T08:00:00Z",
            "event_end": "2026-12-10T09:00:00Z",
            "event_location_id": DEMO_LIBRARY,
        },
        headers=auth_headers("alice", "vis-lost-1"),
    )
    assert lost.status_code == 201

    # Bob submits found bottle WITHOUT typing colour; uploads a blue photo instead.
    found = client.post(
        "/api/v1/reports",
        json={
            "campus_id": DEMO_CAMPUS,
            "kind": "found",
            "title": "Insulated bottle",
            "description": "Found insulated bottle outside library desk.",
            "category": "drinkware",
            "event_start": "2026-12-10T09:15:00Z",
            "event_end": "2026-12-10T09:45:00Z",
            "event_location_id": DEMO_LIBRARY,
        },
        headers=auth_headers("bob", "vis-found-1"),
    )
    assert found.status_code == 201
    found_id = found.json()["id"]

    png_bytes = _make_png((20, 95, 225))
    intent = client.post(
        f"/api/v1/reports/{found_id}/upload-intents",
        json={"media_type": "image/png", "byte_size": len(png_bytes)},
        headers=auth_headers("bob", "vis-intent-1"),
    )
    assert intent.status_code == 201
    upload_id = intent.json()["upload_id"]

    stage = client.put(
        f"/api/v1/uploads/{upload_id}",
        content=png_bytes,
        headers={**auth_headers("bob"), "Content-Type": "image/png"},
    )
    assert stage.status_code == 200

    final = client.post(
        f"/api/v1/uploads/{upload_id}/finalize",
        headers=auth_headers("bob", "vis-fin-1"),
    )
    assert final.status_code == 200
    body = final.json()
    assert body["visual_features"]["dominant_colour"] == "blue"

    # Publish moderated listing so Alice sees the enriched candidate match
    mod = client.post(
        f"/api/v1/staff/listings/{found_id}/moderate",
        json={"action": "approve", "expected_version": body["row_version"], "preview_image_id": body["id"]},
        headers=auth_headers("sam", "vis-mod-1"),
    )
    assert mod.status_code == 200

    suggestions = client.get(
        f"/api/v1/reports/{lost.json()['id']}/matches",
        headers=auth_headers("alice"),
    )
    assert suggestions.status_code == 200
    results = suggestions.json()["results"]
    assert results
    top = next(r for r in results if r["listing_id"] == found_id)
    assert "Matching colour (blue)" in top["supporting"]
