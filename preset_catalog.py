"""Read the local patch library from disk without writing its deployment index."""
from __future__ import annotations

import json
import os
from pathlib import Path
from urllib.parse import quote

from preset_variations import list_variation_names


def patch_tags(patch: dict):
    info = patch.get("info") if isinstance(patch.get("info"), dict) else {}
    tags = patch.get("tags", info.get("tags", []))
    return tags if isinstance(tags, (dict, list)) else []


def scan_patch_catalog(root: Path) -> dict:
    root = root.resolve()
    entries = []
    warnings = []
    for directory, folders, files in os.walk(root, followlinks=False):
        folders[:] = sorted(
            name for name in folders
            if not name.startswith(".") and not name.lower().endswith("__variations")
            and not (Path(directory) / name).is_symlink()
        )
        for name in sorted(files):
            if not name.lower().endswith(".json") or name.lower() == "index.json":
                continue
            path = Path(directory) / name
            if path.is_symlink() or not path.resolve().is_relative_to(root):
                continue
            relative = path.relative_to(root)
            try:
                data = json.loads(path.read_text(encoding="utf-8-sig"))
                if not isinstance(data, dict):
                    continue
                patch = data.get("patch_data", data)
                if data.get("kind") == "sandbox_patch":
                    patch = data.get("project")
                if not isinstance(patch, dict) or not isinstance(patch.get("nodes"), list):
                    continue
                info = patch.get("info") if isinstance(patch.get("info"), dict) else {}
                tags = patch_tags(patch)
                entry = {
                    "slug": relative.with_suffix("").as_posix(),
                    "label": path.stem,
                    "name": str(info.get("name") or path.stem),
                    "folder": relative.parent.as_posix() if relative.parent != Path(".") else "",
                    "url": "/patches/" + "/".join(quote(part, safe="") for part in relative.parts),
                    "author": str(info.get("author") or ""),
                    "tags": tags,
                    "previewBehavior": patch.get("previewBehavior", "pitched"),
                    "variations": list_variation_names(path.with_name(path.stem + "__variations"), path.stem),
                }
                entries.append(entry)
            except (OSError, ValueError) as error:
                warnings.append(f"{relative.as_posix()}: {error}")
    return {"ok": True, "patches": entries, "warnings": warnings}
