"""Tandai satu story selesai dan catat satu iterasi: python done.py US-001 "catatan" """
import json
import sys
from pathlib import Path

here = Path(__file__).parent
prd = json.loads((here / "prd.json").read_text(encoding="utf-8"))
story = next(s for s in prd["userStories"] if s["id"] == sys.argv[1])
n = sum(s["passes"] for s in prd["userStories"]) + 1
assert n <= prd["maxIterations"] and not story["passes"]
story.update(passes=True, notes=sys.argv[2])
(here / "prd.json").write_text(json.dumps(prd, indent=2, ensure_ascii=False), encoding="utf-8", newline="\n")
with open(here / "progress.txt", "a", encoding="utf-8", newline="\n") as f:
    f.write(f"\n### Iterasi {n}: {story['id']} {story['title']}: LULUS\n{sys.argv[2]}\n")
