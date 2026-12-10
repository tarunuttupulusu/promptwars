"""Deterministic baseline and semantic embedding scoring functions for lost/found candidate ranking."""

import math
import re
from datetime import datetime
from typing import Iterable, Mapping


def _tokens(text: str) -> set[str]:
    return {token for token in re.findall(r"[^\W\d_]+", (text or "").lower()) if len(token) > 1}


def _cosine(left: Iterable[float], right: Iterable[float]) -> float:
    a, b = list(left), list(right)
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return dot / norm if norm else 0.0


def baseline_score(left: Mapping, right: Mapping) -> dict:
    score = 0.0
    if left.get("category") and left.get("category") == right.get("category"):
        score += 35
    l_tokens = _tokens(" ".join(str(left.get(k, "")) for k in ("title", "description", "brand", "model")))
    r_tokens = _tokens(" ".join(str(right.get(k, "")) for k in ("title", "description", "brand", "model")))
    if l_tokens or r_tokens:
        union = l_tokens | r_tokens
        score += 35 * (len(l_tokens & r_tokens) / len(union)) if union else 0
    if left.get("event_location_id") and left.get("event_location_id") == right.get("event_location_id"):
        score += 20
    elif left.get("location_alias") and left.get("location_alias") == right.get("location_alias"):
        score += 12
    for lk, rk in (("event_start", "event_start"), ("event_end", "event_end")):
        lv, rv = left.get(lk), right.get(rk)
        if lv and rv:
            try:
                ld, rd = datetime.fromisoformat(str(lv)), datetime.fromisoformat(str(rv))
                if abs((ld - rd).total_seconds()) <= 48 * 3600:
                    score += 5
                    break
            except ValueError:
                pass
    return {"score": round(min(score, 100), 2), "scoring_version": "baseline-v1",
            "category_only": bool(left.get("category") and not (l_tokens & r_tokens))}


def semantic_score(left: Mapping, right: Mapping) -> dict:
    left_attrs = left.get("attributes") or {}
    right_attrs = right.get("attributes") or {}
    text_similarity = max(0.0, _cosine(left.get("embedding") or [], right.get("embedding") or []))
    text_available = bool(left.get("embedding") and right.get("embedding"))
    attr_keys = {"category", "colour", "brand", "material", "model"}
    agreements = []
    contradictions = []
    present = 0
    for key in attr_keys:
        lv, rv = left_attrs.get(key), right_attrs.get(key)
        if lv is not None or rv is not None:
            present += 1
        if lv and rv:
            lv, rv = str(lv).lower(), str(rv).lower()
            if lv == rv:
                agreements.append(1.0)
            else:
                agreements.append(0.0)
                contradictions.append(key)
    attr_similarity = sum(agreements) / len(agreements) if agreements else 0.0
    location_similarity = 1.0 if left.get("event_location_id") and left.get("event_location_id") == right.get("event_location_id") else 0.0
    if left.get("location_alias") and left.get("location_alias") == right.get("location_alias"):
        location_similarity = 1.0
    time_similarity = 0.0
    for lk, rk in (("event_start", "event_start"), ("event_end", "event_end")):
        lv, rv = left.get(lk), right.get(rk)
        if lv and rv:
            try:
                ld, rd = datetime.fromisoformat(str(lv)), datetime.fromisoformat(str(rv))
                delta = abs((ld - rd).total_seconds()) / 86400
                time_similarity = max(time_similarity, max(0.0, 1.0 - delta / 7.0))
            except ValueError:
                pass
    available_weights = []
    weighted = 0.0
    for value, weight, available in (
        (text_similarity, 50, text_available),
        (attr_similarity, 20, bool(agreements)),
        (location_similarity, 20, bool(left.get("event_location_id") or left.get("location_alias"))),
        (time_similarity, 10, bool(left.get("event_start") or right.get("event_start"))),
    ):
        if available:
            weighted += value * weight
            available_weights.append(weight)
    total_weight = sum(available_weights)
    score = weighted * 100 / total_weight if total_weight else 0.0
    score -= min(30, len(contradictions) * 10)
    evidence_coverage = "strong" if present >= 3 and (text_available or agreements) else "partial" if present or text_available else "weak"
    category_only = bool(left_attrs.get("category") and right_attrs.get("category") and
                         left_attrs["category"] == right_attrs["category"] and present == 1 and not text_available)
    return {"score": round(max(0, min(score, 100)), 2), "scoring_version": "semantic-v1",
            "evidence_coverage": evidence_coverage, "contradictions": contradictions,
            "category_only": category_only}


def rank_candidates(left: Mapping, candidates: Iterable[Mapping], scorer="baseline-v1", threshold=55) -> list[dict]:
    fn = baseline_score if scorer == "baseline-v1" else semantic_score
    ranked = []
    for candidate in candidates:
        if left.get("campus_id") and candidate.get("campus_id") and left["campus_id"] != candidate["campus_id"]:
            continue
        if left.get("kind") and candidate.get("kind") and left["kind"] == candidate["kind"]:
            continue
        left_category = left.get("category") or (left.get("attributes") or {}).get("category")
        right_category = candidate.get("category") or (candidate.get("attributes") or {}).get("category")
        if left_category and right_category and str(left_category).lower() != str(right_category).lower():
            continue
        result = fn(left, candidate)
        if result["category_only"] or result["score"] < threshold:
            continue
        ranked.append({**candidate, **result})
    ranked.sort(key=lambda item: item["score"], reverse=True)
    return ranked[:3]
