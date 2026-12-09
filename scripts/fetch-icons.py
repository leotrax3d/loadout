#!/usr/bin/env python3
"""Copy app icons from the Papirus icon theme (GPL-3.0) into public/icons/<app-id>.svg.

Run by hand when apps are added; the result is committed, so builds and
visitors never contact a third-party server. Usage: python3 scripts/fetch-icons.py
"""

import glob
import os
import shutil
import subprocess
import sys
import tempfile

import yaml  # PyYAML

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
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    shutil.copy(os.path.join(tmp, "LICENSE"), os.path.join(out, "LICENSE-papirus.txt"))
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
    print(f"copied {len(glob.glob(os.path.join(out, '*.svg')))} icons; fallback for: {', '.join(missing)}", file=sys.stderr)
