import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from index_text import STOPWORDS, tokenize  # noqa: E402
import seed_workspace  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


class TokenizeTest(unittest.TestCase):
    def test_lowercases_and_splits_on_punctuation(self):
        self.assertEqual(tokenize("Ship the Workspace, then read the notes."), ["ship", "workspace", "read", "note"])

    def test_drops_stopwords_and_single_characters(self):
        self.assertEqual(tokenize("a I am the one"), ["one"])

    def test_trims_plurals(self):
        self.assertEqual(tokenize("pages blocks stories"), ["page", "block", "story"])

    def test_empty_input(self):
        self.assertEqual(tokenize(""), [])
        self.assertEqual(tokenize(None), [])

    def test_stopword_list_is_sorted_and_unique(self):
        self.assertEqual(STOPWORDS, sorted(set(STOPWORDS)))


class SeedTest(unittest.TestCase):
    def test_every_block_type_is_parsed(self):
        text = "%%page Demo | x\n# Title\n## Sub\nA line.\n* bullet\n[ ] open\n[x] done\n"
        page = seed_workspace.parse(text)[0]
        self.assertEqual([block["type"] for block in page["blocks"]],
                         ["heading1", "heading2", "paragraph", "bulleted_list_item", "to_do", "to_do"])
        self.assertEqual([block["checked"] for block in page["blocks"]], [False, False, False, False, False, True])

    def test_ids_are_stable(self):
        self.assertEqual(seed_workspace.page_id("Demo"), seed_workspace.page_id("Demo"))
        self.assertNotEqual(seed_workspace.block_id("Demo", 0), seed_workspace.block_id("Demo", 1))


class BuiltIndexTest(unittest.TestCase):
    def setUp(self):
        path = ROOT / "data" / "index.json"
        if not path.exists():
            self.skipTest("run tools/build_index.py first")
        self.index = json.loads(path.read_text(encoding="utf-8"))

    def test_counts_match_the_workspace(self):
        pages = json.loads((ROOT / "data" / "workspace.json").read_text(encoding="utf-8"))["pages"]
        self.assertEqual(len(self.index["pages"]), len(pages))
        self.assertEqual(len(self.index["blocks"]), sum(len(page["blocks"]) for page in pages))

    def test_every_block_term_is_in_the_dictionary(self):
        for block in self.index["blocks"]:
            for term in block["tf"]:
                self.assertIn(term, self.index["df"])

    def test_document_frequency_never_exceeds_document_count(self):
        for term, count in self.index["df"].items():
            self.assertLessEqual(count, self.index["N"], term)


if __name__ == "__main__":
    unittest.main(verbosity=2)
