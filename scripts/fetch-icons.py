#!/usr/bin/env python3
"""Collect app icons into public/icons/.

1. Papirus icon theme (GPL-3.0) -> <app-id>.svg, for everything it has.
2. For the rest (mostly Windows-only apps): the icon of the app's Chocolatey
   package (IconUrl from the community feed) or an entry of EXTRA_PNG,
   re-encoded with Pillow as a 128 px PNG -> <app-id>.png. Remote SVGs are
   never copied: an SVG served from our origin could carry script.

Run by hand when apps are added; the result is committed, so builds and
visitors never contact a third-party server. Usage: python3 scripts/fetch-icons.py
Needs: PyYAML, Pillow.
"""

import glob
import os
import shutil
import subprocess
import sys
import tempfile

import io
import re
import urllib.parse
import urllib.request

import yaml  # PyYAML
from PIL import Image

# PNG icons for apps that neither Papirus nor Chocolatey cover.
EXTRA_PNG = {
    "microsoft-teams": "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/microsoft-teams.png",
    "greenshot": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/GreenshotLogo.png/120px-GreenshotLogo.png",
    "windirstat": "https://raw.githubusercontent.com/windirstat/windirstat/master/windirstat/logos/logo_256px.png",
}

USER_AGENT = "Loadout icon fetcher (+https://github.com/leotrax3d/loadout)"


NOTICE = """# App icons

- `*.svg`: [Papirus icon theme](https://github.com/PapirusDevelopmentTeam/papirus-icon-theme), GPL-3.0 (see `LICENSE-papirus.txt`).
- `*.png`: the icons of the apps' Chocolatey packages (or the app's own logo), re-encoded to 128 px.
  They are trademarks of their respective owners and are shown only to identify the app.

Collected by `scripts/fetch-icons.py`.
"""


def fetch(url: str, limit: int = 2_000_000) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=20) as res:
        return res.read(limit + 1)[:limit]


def choco_icon_url(pkg: str) -> str | None:
    q = urllib.parse.quote(f"Id eq '{pkg}' and IsLatestVersion")
    xml = fetch(f"https://community.chocolatey.org/api/v2/Packages()?$filter={q}&$select=IconUrl").decode("utf-8", "replace")
    m = re.search(r"<d:IconUrl>([^<]+)</d:IconUrl>", xml)
    return m.group(1).strip() if m else None


def save_png(data: bytes, dest: str) -> bool:
    try:
        img = Image.open(io.BytesIO(data))
        img.load()
    except Exception:
        return False  # not a raster image (e.g. SVG): skip
    img = img.convert("RGBA")
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    side = max(img.size)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
    square.resize((128, 128), Image.LANCZOS).save(dest, "PNG", optimize=True)
    return True


# Papirus file names that differ from every package id of the app.
OVERRIDES = {
    "docker-engine": "docker-desktop",
    "gnome-tweaks": "org.gnome.tweaks",
    "gpg4win": "kleopatra",
    "neovim": "io.neovim.nvim",
    "temurin-jdk": "applications-java",
}

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, "public", "icons")

with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(
        ["git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--sparse",
         "https://github.com/PapirusDevelopmentTeam/papirus-icon-theme", tmp],
        check=True,
    )
    subprocess.run(["git", "-C", tmp, "sparse-checkout", "set", "--no-cone", "Papirus/64x64/apps/*", "/LICENSE"], check=True)
    src = os.path.join(tmp, "Papirus", "64x64", "apps")
    # Keep PNGs of a previous run in case a download fails this time.
    previous = {os.path.basename(f): open(f, "rb").read() for f in glob.glob(os.path.join(out, "*.png"))}
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    shutil.copy(os.path.join(tmp, "LICENSE"), os.path.join(out, "LICENSE-papirus.txt"))
    with open(os.path.join(out, "NOTICE.md"), "w", encoding="utf-8") as fh:
        fh.write(NOTICE)
    missing = []
    for f in sorted(glob.glob(os.path.join(root, "catalog", "apps", "*.yaml"))):
        app = yaml.safe_load(open(f, encoding="utf-8"))
        p = app["packages"]
        candidates = [
            OVERRIDES.get(app["id"]), p.get("flatpak"), app["id"], app.get("icon"), p.get("pacman"),
            p.get("apt"), p.get("aur"), (p.get("snap") or "").split(":")[0], p.get("dnf"),
        ]
        for c in candidates:
            path = c and os.path.join(src, c + ".svg")
            if path and os.path.exists(path):
                shutil.copy(os.path.realpath(path), os.path.join(out, app["id"] + ".svg"))
                break
        else:
            missing.append(app["id"])
    still_missing = []
    for app_id in missing:
        app = yaml.safe_load(open(os.path.join(root, "catalog", "apps", app_id + ".yaml"), encoding="utf-8"))
        url = EXTRA_PNG.get(app_id)
        try:
            if not url and app["packages"].get("choco"):
                url = choco_icon_url(app["packages"]["choco"])
            if url and save_png(fetch(url), os.path.join(out, app_id + ".png")):
                continue
        except Exception as e:  # network errors: keep the previous icon or the fallback tile
            print(f"  {app_id}: {e}", file=sys.stderr)
        if app_id + ".png" in previous:
            open(os.path.join(out, app_id + ".png"), "wb").write(previous[app_id + ".png"])
            continue
        still_missing.append(app_id)
    print(
        f"{len(glob.glob(os.path.join(out, '*.svg')))} Papirus, {len(glob.glob(os.path.join(out, '*.png')))} PNG; "
        f"fallback tile for: {', '.join(still_missing)}",
        file=sys.stderr,
    )
