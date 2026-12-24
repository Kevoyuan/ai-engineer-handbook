"""Generate the Reader's immutable, compact projection of a measured retrieval run."""
import argparse
import hashlib
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
SNAPSHOT = HERE / "current-169-sections.json"
PROJECTION = REPO / "preview/handbook-custom/src/retrieval-benchmark-data.json"
SOURCE_COMMIT = "8eea6bc53195a727d209686fd4553d66666e2eae"

def project():
    source = json.loads(SNAPSHOT.read_text())
    cases_raw = (HERE / "cases.json").read_bytes()
    if hashlib.sha256(cases_raw).hexdigest() != source["cases_sha256"]:
        raise ValueError("Frozen case snapshot changed; re-run the benchmark before updating the display")
    cases = json.loads(cases_raw)
    if source["questions"] != len(cases) or len({c["id"] for c in cases}) != len(cases):
        raise ValueError("Invalid benchmark question identity")
    methods = {}
    if set(source["methods"]) != {"grep", "literal", "bm25"}:
        raise ValueError("Unexpected methods")
    for method, measured in source["methods"].items():
        details = measured["details"]
        if len(details) != len(cases):
            raise ValueError(f"{method}: incomplete measured rows")
        rows = []
        for case, row in zip(cases, details):
            if (case["id"], case["query"], case["kind"]) != (row["id"], row["query"], row["kind"]):
                raise ValueError(f"{method}: query identity mismatch")
            retrieved = row["retrieved"]
            if len(retrieved) > 5 or len(set(retrieved)) != len(retrieved):
                raise ValueError(f"{method}: invalid result list")
            if any(not href.startswith("#read/") for href in retrieved + case["relevant"]):
                raise ValueError("Non-Reader result link")
            expected = next((i + 1 for i, href in enumerate(retrieved) if href in case["relevant"]), None)
            if expected != row["rank"] or not isinstance(row["context_chars"], int) or row["context_chars"] < 0:
                raise ValueError(f"{method}: incorrect rank or character count")
            rows.append({"rank": expected, "retrieved": retrieved, "contextChars": row["context_chars"]})
        for depth in (1, 5):
            hit = sum(r["rank"] is not None and r["rank"] <= depth for r in rows) / len(rows)
            if not math.isclose(hit, measured[f"hit_at_{depth}"]):
                raise ValueError(f"{method}: reported Hit@{depth} disagrees with rows")
        mean = sum(r["contextChars"] for r in rows) / len(rows)
        if not math.isclose(mean, measured["mean_context_chars"]):
            raise ValueError(f"{method}: character mean disagrees with rows")
        methods[method] = {"meanContextChars": round(mean), "rows": rows}
    return {
        "sourceCommit": SOURCE_COMMIT, "indexSha256": source["index_sha256"],
        "casesSha256": source["cases_sha256"], "sections": source["sections"],
        "cases": cases, "methods": methods,
    }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = json.dumps(project(), ensure_ascii=False, separators=(",", ":")) + "\n"
    if args.check:
        if PROJECTION.read_text() != output:
            raise SystemExit("Reader projection is stale; run export_visual.py after validating the measured snapshot")
        print("Measured retrieval projection matches the frozen benchmark and question labels")
    else:
        PROJECTION.write_text(output)

if __name__ == "__main__":
    main()
