"""Deterministic domain intelligence for Foundry item normalization, pixel colour analysis, and verification prompts."""

from __future__ import annotations

import colorsys
import io
import re
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

TOKEN_RE = re.compile(r"[^\W_]{2,}", re.UNICODE)
STOP_WORDS = {
    "the", "and", "was", "for", "with", "my", "in", "on", "at", "is", "an", "it",
    "of", "this", "near", "from", "inside", "left", "found", "lost", "item", "very",
}

SYNONYM_MAP = {
    # Audio
    "earbud": "concept_audio",
    "earbuds": "concept_audio",
    "airpod": "concept_audio",
    "airpods": "concept_audio",
    "earphone": "concept_audio",
    "earphones": "concept_audio",
    "headset": "concept_audio",
    "headsets": "concept_audio",
    "headphone": "concept_audio",
    "headphones": "concept_audio",
    "tws": "concept_audio",
    # Drinkware
    "bottle": "concept_bottle",
    "flask": "concept_bottle",
    "thermos": "concept_bottle",
    "tumbler": "concept_bottle",
    "sipper": "concept_bottle",
    "hydroflask": "concept_bottle",
    # Power
    "powerbank": "concept_power",
    "charger": "concept_power",
    "adapter": "concept_power",
    "battery": "concept_power",
    "mah": "concept_power",
    # Eyewear
    "glasses": "concept_eyewear",
    "eyeglasses": "concept_eyewear",
    "spectacles": "concept_eyewear",
    "specs": "concept_eyewear",
    "sunglasses": "concept_eyewear",
    "frames": "concept_eyewear",
    # Stationery
    "notebook": "concept_notebook",
    "sketchbook": "concept_notebook",
    "journal": "concept_notebook",
    "diary": "concept_notebook",
    "notepad": "concept_notebook",
    "workbook": "concept_notebook",
    "register": "concept_notebook",
    # Keys & cards
    "lanyard": "concept_access",
    "keycard": "concept_access",
    "keychain": "concept_access",
    "keyring": "concept_access",
    "keys": "concept_access",
    "key": "concept_access",
    "badge": "concept_access",
    "card": "concept_access",
    # Cases / bags
    "pouch": "concept_case",
    "sleeve": "concept_case",
    "case": "concept_case",
    "bag": "concept_bag",
    "backpack": "concept_bag",
    "rucksack": "concept_bag",
    "wallet": "concept_wallet",
}

COLOUR_ALIASES = {
    "black": "black", "matte": "black", "charcoal": "black", "graphite": "black", "ebony": "black", "dark": "black",
    "blue": "blue", "navy": "blue", "cobalt": "blue", "azure": "blue", "indigo": "blue", "sky": "blue",
    "silver": "silver", "grey": "silver", "gray": "silver", "stainless": "silver", "chrome": "silver", "metallic": "silver",
    "red": "red", "crimson": "red", "maroon": "red", "burgundy": "red",
    "green": "green", "olive": "green", "mint": "green", "sage": "green", "emerald": "green",
    "brown": "brown", "tortoise": "brown", "kraft": "brown", "tan": "brown", "amber": "brown", "khaki": "brown",
    "white": "white", "ivory": "white", "cream": "white", "pearl": "white",
    "yellow": "yellow", "gold": "yellow", "mustard": "yellow",
    "pink": "pink", "rose": "pink", "blush": "pink", "coral": "pink",
    "purple": "purple", "violet": "purple", "lavender": "purple",
}

MATERIAL_TERMS = {
    "steel", "stainless", "aluminium", "aluminum", "leather", "silicone", "plastic",
    "resin", "canvas", "felt", "metal", "brass", "glass", "tortoise", "woven", "fabric", "kraft",
}

KNOWN_BRANDS = {
    "sony": "Sony", "apple": "Apple", "boat": "boAt", "jbl": "JBL", "anker": "Anker",
    "casio": "Casio", "muji": "Muji", "samsung": "Samsung", "xiaomi": "Xiaomi", "mi": "Mi",
    "dell": "Dell", "hp": "HP", "lenovo": "Lenovo", "bose": "Bose", "sennheiser": "Sennheiser",
    "oneplus": "OnePlus", "logitech": "Logitech", "belkin": "Belkin", "hydro": "Hydro Flask",
    "milton": "Milton", "cello": "Cello", "titan": "Titan", "rayban": "Ray-Ban",
}

FEATURE_PHRASES = (
    "over-ear", "in-ear", "wireless", "usb-c", "zip pouch", "screw cap",
    "insulated", "spiral", "felt sleeve", "round-frame", "badge sleeve",
    "brass keys", "resin strap", "hardcover", "soft case", "grid",
)

CATEGORY_QUESTIONS: dict[str, tuple[str, ...]] = {
    "electronics": (
        "Are there any stickers, scratches, or custom marks on the casing or near the ports?",
        "Did it come inside a pouch or with a specific cable or accessory?",
    ),
    "drinkware": (
        "Are there any stickers, dents, or initials on the bottle body or base?",
        "What type of lid or cap does it have (screw, flip, straw)?",
    ),
    "keys": (
        "How many keys or cards are attached, and what colour is the strap or clasp?",
        "What non-public name, tag, or keyring charm is attached?",
    ),
    "documents": (
        "How many keys or cards are attached, and what colour is the strap or clasp?",
        "What non-public name, tag, or keyring charm is attached?",
    ),
    "accessories": (
        "What distinct detail inside the frame, strap, or sleeve helps identify it?",
        "Was it inside a case or pouch when misplaced?",
    ),
    "stationery": (
        "What subject notes, sketches, or inscription appear on the inside pages?",
        "Is there a bookmark, pen, or sticky note tucked inside?",
    ),
}

DEFAULT_VERIFICATION_QUESTION = "Describe a non-public scratch, sticker, or inside detail only the owner would know."


@dataclass(frozen=True)
class CoordinatedWorkflowTrace:
    """Audit summary of a report's coordinated agentic intake, vision, and matching pipeline."""

    report_id: str
    stages: tuple[str, ...]
    vision_colour: str | None
    feature_version: str


def _classify_hsv_colour(hue_deg: float, sat: float, val: float) -> str:
    """Map an HSV pixel triplet to Foundry's canonical colour vocabulary."""
    if val < 0.22:
        return "black"
    if sat < 0.16:
        return "white" if val > 0.78 else "silver"
    if hue_deg < 18 or hue_deg >= 340:
        return "pink" if val > 0.72 and sat < 0.55 else "red"
    if hue_deg < 45:
        return "brown" if val < 0.65 else "yellow"
    if hue_deg < 72:
        return "yellow"
    if hue_deg < 165:
        return "green"
    if hue_deg < 255:
        return "blue"
    return "purple"


def analyze_image_palette(content: bytes) -> dict[str, str]:
    """Extract dominant colour, brightness, and aspect ratio cues from uploaded image bytes."""
    try:
        with Image.open(io.BytesIO(content)) as raw:
            transposed = ImageOps.exif_transpose(raw)
            width, height = transposed.size
            sample = transposed.convert("RGB").resize((24, 24))
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
        return {}

    pixels = list(sample.get_flattened_data()) if hasattr(sample, "get_flattened_data") else list(sample.getdata())
    if not pixels:
        return {}

    buckets: dict[str, int] = {}
    luminance_total = 0.0
    for r, g, b in pixels:
        rn, gn, bn = r / 255.0, g / 255.0, b / 255.0
        luminance_total += 0.2126 * rn + 0.7152 * gn + 0.0722 * bn
        h, s, v = colorsys.rgb_to_hsv(rn, gn, bn)
        bucket = _classify_hsv_colour(h * 360.0, s, v)
        buckets[bucket] = buckets.get(bucket, 0) + 1

    # Prefer vivid object hues over plain studio white/silver backgrounds when both are present.
    chromatic = {k: c for k, c in buckets.items() if k not in ("white", "silver")}
    dominant = max(chromatic.items(), key=lambda item: item[1])[0] if chromatic and max(chromatic.values()) >= len(pixels) * 0.15 else max(buckets.items(), key=lambda item: item[1])[0]

    avg_lum = luminance_total / len(pixels)
    brightness = "dark" if avg_lum < 0.32 else "light" if avg_lum > 0.72 else "balanced"
    ratio = width / max(height, 1)
    aspect = "landscape" if ratio > 1.15 else "portrait" if ratio < 0.85 else "square"
    return {
        "dominant_colour": dominant,
        "brightness": brightness,
        "aspect": aspect,
        "vision_source": "pil-pixel-analyzer-v1",
    }


def canonical_token(token: str) -> str:
    """Normalize inflections and domain synonyms into canonical semantic tokens."""
    t = token.casefold()
    if t in SYNONYM_MAP:
        return SYNONYM_MAP[t]
    if len(t) > 4 and t.endswith("es"):
        stem = t[:-2]
        return SYNONYM_MAP.get(stem, stem)
    if len(t) > 3 and t.endswith("s"):
        stem = t[:-1]
        return SYNONYM_MAP.get(stem, stem)
    return t


def canonical_colour(value: str | None) -> str | None:
    """Normalize a colour phrase to its primary colour family name."""
    if not value:
        return None
    for part in TOKEN_RE.findall(value.casefold()):
        if part in COLOUR_ALIASES:
            return COLOUR_ALIASES[part]
    return value.strip().casefold()


def extract_features(
    safe_title: str,
    safe_desc: str,
    category: str,
    brand: str | None,
    model: str | None,
    colour: str | None,
    visual_features: dict[str, str] | None = None,
):
    """Extract normalized structured traits, provenance metadata, and canonical tokens for matching."""
    combined = f"{safe_title} {safe_desc} {brand or ''} {model or ''} {colour or ''}".strip()
    tokens = TOKEN_RE.findall(combined.casefold())

    detected_brand = brand.strip() if brand else None
    if not detected_brand:
        detected_brand = next((KNOWN_BRANDS[t] for t in tokens if t in KNOWN_BRANDS), None)

    detected_colour = canonical_colour(colour) or next((COLOUR_ALIASES[t] for t in tokens if t in COLOUR_ALIASES), None)
    colour_source = "user" if colour else ("extracted" if detected_colour else None)
    if not detected_colour and visual_features and visual_features.get("dominant_colour"):
        detected_colour = canonical_colour(visual_features["dominant_colour"])
        colour_source = "vision"

    detected_material = next((t for t in tokens if t in MATERIAL_TERMS), None)
    lowered = combined.casefold()
    distinctive = [phrase for phrase in FEATURE_PHRASES if phrase in lowered][:4]

    attributes = {"category": category.strip().casefold()}
    provenance = {"category": {"source": "user", "confidence": "high"}}
    if detected_colour:
        attributes["colour"] = detected_colour
        provenance["colour"] = {
            "source": colour_source or "extracted",
            "confidence": "high" if colour_source == "user" else "medium",
        }
    if detected_brand:
        attributes["brand"] = detected_brand
        provenance["brand"] = {"source": "user" if brand else "extracted", "confidence": "high" if brand else "medium"}
    if detected_material:
        attributes["material"] = detected_material
        provenance["material"] = {"source": "extracted", "confidence": "medium"}
    if model and model.strip():
        attributes["model"] = model.strip()
        provenance["model"] = {"source": "user", "confidence": "high"}
    if distinctive:
        attributes["distinctive_features"] = ", ".join(distinctive)
        provenance["distinctive_features"] = {"source": "extracted", "confidence": "medium"}

    normalized_tokens = {canonical_token(t) for t in tokens if t not in STOP_WORDS and t != "redacted"}
    if detected_colour:
        normalized_tokens.add(detected_colour)
    normalized_text = " ".join(sorted(normalized_tokens))
    return attributes, provenance, normalized_text


def suggest_verification_questions(category: str, found_attrs: dict, missing_clues: list[str]) -> list[str]:
    """Generate up to three neutral, non-leaking verification prompts for staff reviewing a claim."""
    cat = (category or "").casefold()
    questions: list[str] = []

    if any("brand" in m.casefold() for m in missing_clues) or not found_attrs.get("brand"):
        questions.append("What brand name or logo is visible on the item?")
    if any("colour" in m.casefold() or "color" in m.casefold() for m in missing_clues) and not found_attrs.get("colour"):
        questions.append("What is the primary colour or trim shade of the item?")

    questions.extend(CATEGORY_QUESTIONS.get(cat, (DEFAULT_VERIFICATION_QUESTION,)))
    questions.append("Roughly what time window and specific spot in that area was it last seen?")

    seen: set[str] = set()
    unique: list[str] = []
    for q in questions:
        if q not in seen:
            seen.add(q)
            unique.append(q)
    return unique[:3]
