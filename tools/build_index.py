"""Build the search index the API ranks queries against.

Reads data/workspace.json and writes data/index.json: term frequencies per block
and per page title, document frequencies, document lengths, the average length and
the tokenizer rules. src/workspace/search.js reads that file and applies BM25 with
these weights, so the numbers the live search uses come from measuring the real
content rather than from constants typed into the API.
"""
import json
import math
from pathlib import Path

from index_text import rules, tokenize

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "workspace.json"
OUT = ROOT / "data" / "index.json"
SAMPLES = ROOT / "data" / "token_samples.json"

K1 = 1.5
B = 0.75


def term_counts(text):
    counts = {}
    for token in tokenize(text):
        counts[token] = counts.get(token, 0) + 1
    return counts


def main():
    pages = json.loads(SOURCE.read_text(encoding="utf-8"))["pages"]
    blocks, titles, df = [], [], {}
    lengths = []

    for page in pages:
        title_counts = term_counts(page["title"])
        titles.append({"id": page["id"], "len": sum(title_counts.values()), "tf": title_counts})
        for term in title_counts:
            df[term] = df.get(term, 0) + 1
        lengths.append(sum(title_counts.values()))

        for block in page["blocks"]:
            counts = term_counts(block["text"])
            blocks.append({"id": block["id"], "pageId": page["id"], "len": sum(counts.values()), "tf": counts})
            for term in counts:
                df[term] = df.get(term, 0) + 1
            lengths.append(sum(counts.values()))

    docs = len(blocks) + len(titles)
    avgdl = (sum(lengths) / docs) if docs else 0.0
    idf = {
        term: round(math.log(1 + (docs - count + 0.5) / (count + 0.5)), 6)
        for term, count in sorted(df.items())
    }
    index = {
        "builtFrom": "data/workspace.json",
        "idf": idf,
        "docs": docs,
        "N": docs,
        "avgdl": round(avgdl, 4),
        "k1": K1,
        "b": B,
        "df": dict(sorted(df.items())),
        "pages": titles,
        "blocks": blocks,
        "tokenizer": rules(),
    }
    OUT.write_text(json.dumps(index, ensure_ascii=False) + "\n", encoding="utf-8")

    sample_texts = [
        "Water the plants before the standup",
        "The retriever keeps the stronger of the two scores",
        "Ship the workspace, then read the notes",
        "No blocks, no pages, nothing to index",
        "Pagination and validation are covered by tests",
    ]
    SAMPLES.write_text(
        json.dumps([{"text": text, "tokens": tokenize(text)} for text in sample_texts], indent=2) + "\n",
        encoding="utf-8",
    )
    print("wrote %s: %d documents, %d distinct terms, avgdl %s" % (OUT.relative_to(ROOT), docs, len(df), index["avgdl"]))


if __name__ == "__main__":
    main()
