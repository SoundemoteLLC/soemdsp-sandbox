#!/usr/bin/env python3
"""Rebuild patches/index.json for the Pages picker (root + one folder deep)."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from preset_variations import is_variations_directory, list_variation_names  # noqa: E402

PATCHES = ROOT / "patches"
BASE = "/soemdsp-sandbox/patches"

# Bare site routes (/callnow) that should resolve to a folder patch URL without
# duplicating the JSON file. Survives sync_soundemote_io.ps1 regenerations.
# slug -> path relative to patches/ (POSIX-style for URL building).
PAGE_PATCH_ALIASES: list[tuple[str, str]] = [
    ("callnow", "foley/callnow.json"),
    ("sabrinareverb", "livedemos/sabrinareverb.json"),
]


def read_patch_info(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    if not isinstance(data, dict):
        return {}
    patch_data = data.get("patch_data")
    if isinstance(patch_data, dict) and isinstance(patch_data.get("info"), dict):
        return patch_data["info"]
    if isinstance(data.get("info"), dict):
        return data["info"]
    return {}


def attach_variations(entry: dict, path: Path) -> dict:
    names = list_variation_names(path.with_name(path.stem + "__variations"), path.stem)
    if names:
        entry["variations"] = names
    return entry


def catalog_entry(path: Path, *, slug: str, folder: str | None, url: str) -> dict:
    info = read_patch_info(path)
    name = str(info.get("name") or "").strip()
    entry = {
        "slug": slug,
        "label": path.stem,
        "name": name,
        "url": url,
        "author": str(info.get("author") or "").strip(),
        "emoji": str(info.get("emoji") or "").strip(),
    }
    if folder:
        entry["folder"] = folder
    return attach_variations(entry, path)


def alias_entry(slug: str, rel_path: str, patches_dir: Path | None = None) -> dict:
    root = patches_dir or PATCHES
    path = root / Path(rel_path)
    if not path.is_file():
        raise FileNotFoundError(f"PAGE_PATCH_ALIASES target missing: {rel_path}")
    parts = Path(rel_path).parts
    url = BASE + "/" + "/".join(quote(p, safe="") for p in parts)
    info = read_patch_info(path)
    entry = {
        "slug": slug,
        "label": slug,
        "name": str(info.get("name") or "").strip(),
        "url": url,
        "author": str(info.get("author") or "").strip(),
        "emoji": str(info.get("emoji") or "").strip(),
    }
    return attach_variations(entry, path)


def catalog_folders(patches_dir: Path) -> list[Path]:
    return sorted(
        [p for p in patches_dir.iterdir() if p.is_dir() and not is_variations_directory(p)],
        key=lambda p: p.name.lower(),
    )


def build_catalog(patches_dir: Path | None = None) -> dict:
    root = patches_dir or PATCHES
    entries: list[dict] = []
    for path in sorted(root.glob("*.json"), key=lambda p: p.name.lower()):
        if path.name.lower() == "index.json":
            continue
        entries.append(
            catalog_entry(
                path,
                slug=path.stem,
                folder=None,
                url=f"{BASE}/{quote(path.name, safe='')}",
            )
        )
    for folder in catalog_folders(root):
        for path in sorted(folder.glob("*.json"), key=lambda p: p.name.lower()):
            entries.append(
                catalog_entry(
                    path,
                    slug=f"{folder.name}/{path.stem}",
                    folder=folder.name,
                    url=f"{BASE}/{quote(folder.name, safe='')}/{quote(path.name, safe='')}",
                )
            )

    # Every live demo gets a bare route (/superlove -> livedemos/superlove.json)
    # automatically, so adding a file to patches/livedemos/ is all it takes.
    auto_aliases: list[tuple[str, str]] = []
    # EVERY folder patch gets a bare /<name> route, generated from disk.
    # livedemos/ wins name clashes, then folders alphabetically; root patches
    # already own their bare slug.
    folders = sorted(
        catalog_folders(root),
        key=lambda p: (p.name.lower() != "livedemos", p.name.lower()),
    )
    for folder in folders:
        for path in sorted(folder.glob("*.json"), key=lambda p: p.name.lower()):
            auto_aliases.append((path.stem, f"{folder.name}/{path.name}"))

    for slug, rel in PAGE_PATCH_ALIASES + auto_aliases:
        if any(e.get("slug") == slug for e in entries):
            continue
        try:
            entries.append(alias_entry(slug, rel, root))
        except FileNotFoundError as err:
            print(f"skip alias {slug}: {err}")

    def sort_key(e: dict) -> tuple:
        folder = e.get("folder") or ""
        # filter* folders on top of everything, then other folders, then root.
        if folder.lower().startswith("filter"):
            tier = 0
        elif folder:
            tier = 1
        else:
            tier = 2
        return (tier, folder.lower(), str(e["label"]).lower())

    entries.sort(key=sort_key)
    return {
        "kind": "soundemote-page-patches",
        "version": 1,
        "base": BASE,
        "patches": entries,
    }


def main(patches_dir: Path | None = None) -> None:
    root = patches_dir or PATCHES
    catalog = build_catalog(root)
    out = root / "index.json"
    out.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {out} ({len(catalog['patches'])} patches)")


if __name__ == "__main__":
    main()
