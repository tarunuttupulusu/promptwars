from services.worker.app.matching import baseline_score, rank_candidates, semantic_score


def lost_report():
    return {
        "id": "lost-1",
        "campus_id": "campus-a",
        "kind": "lost",
        "category": "headphones",
        "title": "Black wireless headphones",
        "description": "noise cancelling headphones",
        "brand": "Fiction",
        "model": "X1",
        "event_location_id": "library",
        "location_alias": "library",
        "event_start": "2026-10-10T10:00:00",
        "attributes": {"category": "headphones", "colour": "black", "brand": "Fiction"},
        "embedding": [1.0, 0.2, 0.1],
    }


def found_report():
    return {
        "id": "found-1",
        "campus_id": "campus-a",
        "kind": "found",
        "category": "headphones",
        "title": "Black headphones",
        "description": "wireless headphones",
        "brand": "Fiction",
        "model": "X1",
        "event_location_id": "library",
        "location_alias": "library",
        "event_start": "2026-10-10T12:00:00",
        "attributes": {"category": "headphones", "colour": "black", "brand": "Fiction"},
        "embedding": [0.9, 0.3, 0.1],
    }


def test_baseline_scoring_weights():
    result = baseline_score(lost_report(), found_report())
    assert result["scoring_version"] == "baseline-v1"
    assert result["score"] >= 70


def test_semantic_scoring_coverage_and_contradictions():
    left = lost_report()
    right = found_report()
    right["attributes"]["colour"] = "white"
    result = semantic_score(left, right)
    assert result["scoring_version"] == "semantic-v1"
    assert "colour" in result["contradictions"]
    assert result["evidence_coverage"] in ("strong", "partial")


def test_category_only_abstains():
    left = lost_report()
    right = found_report()
    left.update({"embedding": [], "description": "headphones", "title": "headphones",
                 "brand": "", "model": ""})
    right.update({"embedding": [], "description": "headphones", "title": "headphones",
                  "brand": "", "model": ""})
    left["attributes"] = {"category": "headphones"}
    right["attributes"] = {"category": "headphones"}
    assert rank_candidates(left, [right], "semantic-v1") == []


def test_no_compatible_item_returns_empty():
    left = lost_report()
    left["category"] = "camera"
    right = found_report()
    right["category"] = "headphones"
    right["embedding"] = [0.0, 1.0, 0.0]
    assert rank_candidates(left, [right], "semantic-v1") == []


def test_both_arrival_orders_find_opposite_type_candidate():
    left = lost_report()
    right = found_report()
    assert rank_candidates(left, [right], "baseline-v1")
    assert rank_candidates(right, [left], "baseline-v1")
