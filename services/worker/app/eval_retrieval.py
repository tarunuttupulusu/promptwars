"""Fictional campus retrieval benchmark measuring recall@1, recall@3, and safe abstention accuracy."""

import argparse
import json

from .matching import rank_candidates


def fictional_dataset(count: int = 36) -> list[dict]:
    objects = [
        ("headphones", "black wireless headphones", "Library"),
        ("phone", "silver identical phone", "Hostel"),
        ("bottle", "blue steel bottle", "Canteen"),
        ("notebook", "green engineering notebook", "Lab"),
        ("keys", "keyring with red tag", "Bus stop"),
        ("bag", "navy campus bag", "Gym"),
    ]
    rows = []
    for i in range(count):
        category, description, location = objects[i % len(objects)]
        is_no_match = i in (11, 23, 35)
        lost_category = "unmatched-artifact" if is_no_match else category
        lost_description = "no compatible found record" if is_no_match else description
        rows.append({
            "id": f"lost-{i:03}",
            "campus_id": "campus-a",
            "kind": "lost",
            "category": lost_category,
            "title": lost_description,
            "description": lost_description,
            "event_location_id": location,
            "attributes": {"category": lost_category},
        })
        rows.append({
            "id": f"found-{i:03}",
            "campus_id": "campus-a",
            "kind": "found",
            "category": category,
            "title": description,
            "description": description,
            "event_location_id": location,
            "attributes": {"category": category},
        })
    return rows


def evaluate(rows: list[dict]) -> dict:
    lost = [row for row in rows if row["kind"] == "lost"]
    found = [row for row in rows if row["kind"] == "found"]
    top1 = top3 = no_match_correct = measured = 0
    for query in lost:
        measured += 1
        candidates = rank_candidates(query, found, "baseline-v1", threshold=55)
        suffix = query["id"].removeprefix("lost-")
        true = None if query["category"] == "unmatched-artifact" else next(
            (item for item in found if item["id"] == f"found-{suffix}"), None
        )
        if true:
            ids = [candidate["id"] for candidate in candidates]
            top1 += bool(ids and ids[0] == true["id"])
            top3 += true["id"] in ids
        elif not candidates:
            no_match_correct += 1
    return {
        "pairs": measured,
        "top1_recall": round(top1 / measured, 3) if measured else 0,
        "top3_recall": round(top3 / measured, 3) if measured else 0,
        "correct_abstentions": no_match_correct,
        "model": "demo-baseline-v1",
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    result = evaluate(fictional_dataset())
    print(json.dumps(result, sort_keys=True) if args.json else
          f"Retrieval evaluation: pairs={result['pairs']} top1={result['top1_recall']} top3={result['top3_recall']} abstentions={result['correct_abstentions']} model={result['model']}")


if __name__ == "__main__":
    main()
