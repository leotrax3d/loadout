#!/usr/bin/env python3
"""Build the compact search indexes for sources without a usable search API.

Output (one JSON file per source, arrays of [id, name, version, description, homepage]):
  winget.json  from the official winget source (cdn.winget.microsoft.com/cache/source.msix)
  scoop.json   from the ScoopInstaller main and extras buckets
  brew.json    from formulae.brew.sh (Linux formulae only, no casks)

Standard library only. Runs nightly in .github/workflows/index.yml, the result is
published as assets of the GitHub release "search-index".
"""

import io
import json
import re
import sqlite3
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

UA = "Loadout-index-builder (+https://github.com/leotrax3d/loadout)"


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=300) as r:
        return r.read()


def version_key(v: str):
    return [(0, int(p), "") if p.isdigit() else (1, 0, p) for p in re.split(r"[.\-+_]", v or "")]


def clip(s, n=200):
    if not isinstance(s, str):
        return ""
    s = " ".join(s.split())
    return s[:n]


def build_winget():
    data = fetch("https://cdn.winget.microsoft.com/cache/source.msix")
    with zipfile.ZipFile(io.BytesIO(data)) as z, tempfile.TemporaryDirectory() as tmp:
        db = Path(tmp) / "index.db"
        db.write_bytes(z.read("Public/index.db"))
        con = sqlite3.connect(db)
        rows = con.execute(
            """select ids.id, names.name, versions.version
               from manifest
               join ids on ids.rowid = manifest.id
               join names on names.rowid = manifest.name
               join versions on versions.rowid = manifest.version"""
        )
        best: dict[str, tuple[str, str]] = {}
        for pid, name, ver in rows:
            cur = best.get(pid)
            if cur is None or version_key(ver) > version_key(cur[1]):
                best[pid] = (name, ver)
        con.close()
    return sorted([pid, clip(n, 80), v, "", ""] for pid, (n, v) in best.items())


def build_scoop():
    out = []
    for bucket, repo in (("main", "Main"), ("extras", "Extras")):
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(
                ["git", "clone", "-q", "--depth", "1", f"https://github.com/ScoopInstaller/{repo}", tmp],
                check=True,
            )
            for path in sorted((Path(tmp) / "bucket").glob("*.json")):
                try:
                    man = json.loads(path.read_text("utf-8-sig"))
                except (ValueError, UnicodeDecodeError):
                    continue
                if not isinstance(man, dict):
                    continue
                desc = man.get("description")
                if isinstance(desc, list):
                    desc = " ".join(x for x in desc if isinstance(x, str))
                app = path.stem
                out.append([f"{bucket}/{app}", app, clip(man.get("version"), 40), clip(desc), clip(man.get("homepage"))])
    return sorted(out)


def build_brew():
    formulae = json.loads(fetch("https://formulae.brew.sh/api/formula.json"))
    out = []
    for f in formulae:
        if f.get("disabled") or f.get("deprecated"):
            continue
        ver = (f.get("versions") or {}).get("stable") or ""
        out.append([f["name"], f["name"], clip(ver, 40), clip(f.get("desc")), clip(f.get("homepage"))])
    return sorted(out)


def main():
    outdir = Path(sys.argv[1] if len(sys.argv) > 1 else "index")
    outdir.mkdir(parents=True, exist_ok=True)
    for name, fn in (("winget", build_winget), ("scoop", build_scoop), ("brew", build_brew)):
        rows = fn()
        if len(rows) < 500:
            raise SystemExit(f"{name}: only {len(rows)} entries, refusing to publish")
        (outdir / f"{name}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), "utf-8")
        print(f"{name}: {len(rows)} entries")


if __name__ == "__main__":
    main()
