#!/usr/bin/env python3
"""Rewrite the PRECACHE list in sw.js from the files actually on disk.

Run this after adding, renaming or removing any file, before you deploy:

    python3 tools/update_precache.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INCLUDE_DIRS = ["css", "js", "icons", "assets"]
INCLUDE_FILES = ["index.html", "manifest.json"]

paths = ["./"] + [f for f in INCLUDE_FILES]
for folder in INCLUDE_DIRS:
    paths += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / folder).rglob("*") if p.is_file())

body = ",\n".join(f"  '{p}'" for p in paths)
block = f"// <precache>\nconst PRECACHE = [\n{body}\n];\n// </precache>"

sw = ROOT / "sw.js"
text = sw.read_text(encoding="utf-8")
new, count = re.subn(r"// <precache>.*?// </precache>", lambda _: block, text, flags=re.S)
if count != 1:
    raise SystemExit("Could not find the <precache> markers in sw.js")
sw.write_text(new, encoding="utf-8")
print(f"sw.js: {len(paths)} files in the pre-cache list")
