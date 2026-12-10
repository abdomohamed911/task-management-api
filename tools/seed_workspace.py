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


PRIORITIES = ("low", "medium", "high")


def split_markers(text):
    """Pull a trailing {{high due:+2 uni,exam}} marker off a line.

    The marker carries the priority, a due date relative to today and any tags,
    which keeps the seed readable while still describing a real task.
    """
    priority, due_in, tags = "medium", 0, []
    if text.endswith("}}") and "{{" in text:
        body, _, marker = text.rpartition("{{")
        text = body.strip()
        for token in marker[:-2].split():
            if token in PRIORITIES:
                priority = token
            elif token.startswith("due:"):
                try:
                    due_in = int(token[4:])
                except ValueError:
                    due_in = 0
            elif token:
                tags.extend(part for part in token.split(",") if part)
    return text, priority, due_in, tags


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
        text, priority, due_in, tags = split_markers(body.strip())
        pages[-1]["blocks"].append(
            {"type": block_type, "text": text, "checked": checked, "priority": priority, "dueIn": due_in, "tags": tags}
        )
    return pages


def main():
    pages = parse(SEED.read_text(encoding="utf-8"))
    stamp = "2026-12-10T20:00:00.000Z"
    for page in pages:
        page["id"] = page_id(page["title"])
        page["createdAt"] = stamp
        page["updatedAt"] = stamp
        page["blocks"] = [
            {
                "id": block_id(page["title"], index),
                "type": block["type"],
                "text": block["text"],
                "checked": block["checked"],
                "priority": block.get("priority", "medium"),
                "dueIn": block.get("dueIn", 0),
                "tags": block.get("tags", []),
            }
            for index, block in enumerate(page["blocks"])
        ]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"pages": pages}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("wrote %s with %d pages and %d blocks" % (OUT.relative_to(ROOT), len(pages), sum(len(p["blocks"]) for p in pages)))


if __name__ == "__main__":
    main()
