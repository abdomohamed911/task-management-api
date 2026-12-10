"""Turn seed/workspace.md into data/workspace.json.

The markdown is a small, explicit format so the demo content stays readable in the
repo: `%%page Title | icon` starts a page, `#` and `##` are headings, `*` is a
bullet, `[ ]` and `[x]` are to-do items, and any other line is a paragraph.
Ids are derived from the page title and the position of the block, so rebuilding
the seed gives the same ids and links stay stable.
"""
import json
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = ROOT / "seed" / "workspace.md"
OUT = ROOT / "data" / "workspace.json"
NAMESPACE = uuid.UUID("5d0d1f7e-3b0c-4a49-9a5e-1f2c3d4e5f60")


def page_id(title):
    return str(uuid.uuid5(NAMESPACE, "page:" + title))


def block_id(title, index):
    return str(uuid.uuid5(NAMESPACE, "block:" + title + ":" + str(index)))


def parse(text):
    pages = []
    for line in text.splitlines():
        line = line.rstrip()
        if line.startswith("%%page "):
            title, _, icon = line[len("%%page "):].partition("|")
            pages.append({"title": title.strip(), "icon": icon.strip(), "blocks": []})
            continue
        if not line.strip() or not pages:
            continue
        block_type = "paragraph"
        checked = False
        body = line
        if line.startswith("## "):
            block_type, body = "heading2", line[3:]
        elif line.startswith("# "):
            block_type, body = "heading1", line[2:]
        elif line.startswith("* "):
            block_type, body = "bulleted_list_item", line[2:]
        elif line.startswith("[ ] "):
            block_type, body = "to_do", line[4:]
        elif line.startswith("[x] ") or line.startswith("[X] "):
            block_type, body, checked = "to_do", line[4:], True
        pages[-1]["blocks"].append({"type": block_type, "text": body.strip(), "checked": checked})
    return pages


def main():
    pages = parse(SEED.read_text(encoding="utf-8"))
    stamp = "2026-12-10T20:00:00.000Z"
    for page in pages:
        page["id"] = page_id(page["title"])
        page["createdAt"] = stamp
        page["updatedAt"] = stamp
        page["blocks"] = [
            {"id": block_id(page["title"], index), "type": block["type"], "text": block["text"], "checked": block["checked"]}
            for index, block in enumerate(page["blocks"])
        ]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"pages": pages}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("wrote %s with %d pages and %d blocks" % (OUT.relative_to(ROOT), len(pages), sum(len(p["blocks"]) for p in pages)))


if __name__ == "__main__":
    main()
