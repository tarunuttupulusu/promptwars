import re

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


def canonical_token(token: str) -> str:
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
    if not value:
        return None
    for part in TOKEN_RE.findall(value.casefold()):
        if part in COLOUR_ALIASES:
            return COLOUR_ALIASES[part]
    return value.strip().casefold()


def extract_features(safe_title: str, safe_desc: str, category: str, brand: str | None, model: str | None, colour: str | None):
    combined = f"{safe_title} {safe_desc} {brand or ''} {model or ''} {colour or ''}".strip()
    tokens = TOKEN_RE.findall(combined.casefold())

    detected_brand = brand.strip() if brand else None
    if not detected_brand:
        for t in tokens:
            if t in KNOWN_BRANDS:
                detected_brand = KNOWN_BRANDS[t]
                break

    detected_colour = canonical_colour(colour)
    if not detected_colour:
        for t in tokens:
            if t in COLOUR_ALIASES:
                detected_colour = COLOUR_ALIASES[t]
                break

    detected_material = next((t for t in tokens if t in MATERIAL_TERMS), None)
    lowered = combined.casefold()
    distinctive = [phrase for phrase in FEATURE_PHRASES if phrase in lowered][:4]

    attributes = {"category": category.strip().casefold()}
    provenance = {"category": {"source": "user", "confidence": "high"}}
    if detected_colour:
        attributes["colour"] = detected_colour
        provenance["colour"] = {"source": "user" if colour else "extracted", "confidence": "high" if colour else "medium"}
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

    normalized_tokens = sorted({canonical_token(t) for t in tokens if t not in STOP_WORDS and t != "redacted"})
    normalized_text = " ".join(normalized_tokens)
    return attributes, provenance, normalized_text


def suggest_verification_questions(category: str, found_attrs: dict, missing_clues: list[str]) -> list[str]:
    cat = (category or "").casefold()
    questions: list[str] = []

    if any("brand" in m.casefold() for m in missing_clues) or not found_attrs.get("brand"):
        questions.append("What brand name or logo is visible on the item?")

    if cat == "electronics":
        questions.append("Are there any stickers, scratches, or custom marks on the casing or near the ports?")
        questions.append("Did it come inside a pouch or with a specific cable or accessory?")
    elif cat == "drinkware":
        questions.append("Are there any stickers, dents, or initials on the bottle body or base?")
        questions.append("What type of lid or cap does it have (screw, flip, straw)?")
    elif cat in ("keys", "documents"):
        questions.append("How many keys or cards are attached, and what colour is the strap or clasp?")
        questions.append("What non-public name, tag, or keyring charm is attached?")
    elif cat == "accessories":
        questions.append("What distinct detail inside the frame, strap, or sleeve helps identify it?")
        questions.append("Was it inside a case or pouch when misplaced?")
    elif cat == "stationery":
        questions.append("What subject notes, sketches, or inscription appear on the inside pages?")
        questions.append("Is there a bookmark, pen, or sticky note tucked inside?")
    else:
        questions.append("Describe a non-public scratch, sticker, or inside detail only the owner would know.")

    questions.append("Roughly what time window and specific spot in that area was it last seen?")
    # Return up to 3 deduplicated neutral questions
    seen: set[str] = set()
    unique: list[str] = []
    for q in questions:
        if q not in seen:
            seen.add(q)
            unique.append(q)
    return unique[:3]
