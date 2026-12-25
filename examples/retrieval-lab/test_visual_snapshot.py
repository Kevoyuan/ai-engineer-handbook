import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import export_visual

class VisualSnapshotTest(unittest.TestCase):
    def test_projection_is_exact_and_matches_known_counts(self):
        projected = export_visual.project()
        expected = json.loads(export_visual.PROJECTION.read_text())
        self.assertEqual(projected, expected)
        self.assertEqual(projected["sections"], 169)
        self.assertEqual(len(projected["cases"]), 24)
        for method, result in projected["methods"].items():
            ranks = [r["rank"] for r in result["rows"]]
            self.assertEqual(sum(r is not None for r in ranks), 22 if method == "bm25" else 8)

    def test_inconsistent_measured_rank_rejected(self):
        data = json.loads(export_visual.SNAPSHOT.read_text())
        data["methods"]["bm25"]["details"][0]["rank"] = 4
        with tempfile.TemporaryDirectory() as temp:
            fake = Path(temp) / "tampered.json"
            fake.write_text(json.dumps(data))
            with patch.object(export_visual, "SNAPSHOT", fake):
                with self.assertRaisesRegex(ValueError, "incorrect rank"):
                    export_visual.project()

    def test_inconsistent_measured_aggregate_rejected(self):
        data = json.loads(export_visual.SNAPSHOT.read_text())
        data["methods"]["grep"]["hit_at_5"] = 1
        with tempfile.TemporaryDirectory() as temp:
            fake = Path(temp) / "tampered.json"
            fake.write_text(json.dumps(data))
            with patch.object(export_visual, "SNAPSHOT", fake):
                with self.assertRaisesRegex(ValueError, "reported Hit@5"):
                    export_visual.project()

if __name__ == "__main__":
    unittest.main()
