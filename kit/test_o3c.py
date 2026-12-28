"""Run with: python3 -m unittest discover -s kit"""
import copy
import json
import tempfile
import unittest
from pathlib import Path

import o3c

GOOD = json.loads((o3c.ROOT / "examples/tiny-block/block.json").read_text())


class CheckBlock(unittest.TestCase):
    def problems(self, **changes):
        b = copy.deepcopy(GOOD)
        b.update(changes)
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d) / "tiny-block"
            folder.mkdir()
            (folder / "block.json").write_text(json.dumps(b))
            return o3c.check_block(folder)

    def test_example_passes(self):
        self.assertEqual(self.problems(), [])

    def test_catches_bad_values(self):
        for change in ({"origin": [0, 0]}, {"origin": [200, 10]}, {"status": "done"}, {"spec": "9"},
                       {"id": "other"}, {"attribution": ""}, {"sources": []}, {"elements": None}):
            self.assertTrue(self.problems(**change), change)

    def test_catches_bad_elements(self):
        base = GOOD["elements"][0]
        for change in ({"source": "nope"}, {"source": []}, {"basis": "guess"}, {"height": -1}, {"polygon": [[0, 0]]},
                       {"point": [0, 0, 0]}, {"height": float("nan")}):
            self.assertTrue(self.problems(elements=[{**base, **change}]), change)
        self.assertTrue(self.problems(elements=[base, base]))

    def test_repo_is_clean(self):
        self.assertEqual(o3c.check_all(), {})


if __name__ == "__main__":
    unittest.main()
