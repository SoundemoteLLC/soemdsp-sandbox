"""Names and on-disk paths for preset variations.

The client never sends a path. It sends `base` (the parent patch stem) and
`name`. This module is the only place those are turned into filesystem paths.
"""
from __future__ import annotations

import re
from pathlib import Path

VARIATIONS_DIR_SUFFIX = "__variations"
MAX_NEW_NAME_LEN = 64
MAX_EXISTING_STEM_LEN = 160
UNSAFE_NAME_CHARS = re.compile(r'[\\/:*?"<>|\x00-\x1f]')
WINDOWS_RESERVED_NAMES = frozenset(
    {
        "CON",
        "PRN",
        "AUX",
        "NUL",
        *[f"COM{i}" for i in range(1, 10)],
        *[f"LPT{i}" for i in range(1, 10)],
    }
)
_SPLIT_DIGITS = re.compile(r"(\d+)")


def is_variations_directory(path: Path) -> bool:
    return path.is_dir() and path.name.lower().endswith(VARIATIONS_DIR_SUFFIX.lower())


def is_under_variations_directory(path: Path, root: Path) -> bool:
    try:
        relative = path.resolve().relative_to(root.resolve())
    except ValueError:
        return False
    return any(part.lower().endswith(VARIATIONS_DIR_SUFFIX.lower()) for part in relative.parts[:-1])


def is_windows_reserved_name(value: str) -> bool:
    stem = value.split(".", 1)[0].upper()
    return stem in WINDOWS_RESERVED_NAMES


def sanitize_preset_name(value: object, *, max_len: int = MAX_NEW_NAME_LEN) -> str:
    """Return a safe name, or "" if nothing usable remains.

    Strips forbidden characters; does not invent a substitute name.
    """
    if not isinstance(value, str):
        return ""
    text = value.strip()
    if ".." in text:
        return ""
    text = UNSAFE_NAME_CHARS.sub("", text)
    text = text.strip().rstrip(".")
    if not text:
        return ""
    if len(text) > max_len:
        text = text[:max_len].rstrip().rstrip(".")
    if not text or ".." in text or is_windows_reserved_name(text):
        return ""
    return text


def validate_existing_stem(value: object) -> str:
    """Accept a parent stem as-is if it is already safe. Do not rewrite it."""
    if not isinstance(value, str):
        return ""
    text = value.strip()
    if not text or text != value.strip():
        text = value.strip()
    if not text or text in {".", ".."} or ".." in text:
        return ""
    if Path(text).name != text:
        return ""
    if UNSAFE_NAME_CHARS.search(text):
        return ""
    if len(text) > MAX_EXISTING_STEM_LEN:
        return ""
    if is_windows_reserved_name(text):
        return ""
    return text


def variations_dir(root: Path, stem: str) -> Path:
    return root / f"{stem}{VARIATIONS_DIR_SUFFIX}"


def variation_filename(stem: str, name: str) -> str:
    return f"{stem}__{name}.json"


def variation_file(root: Path, stem: str, name: str) -> Path:
    return variations_dir(root, stem) / variation_filename(stem, name)


def variation_display_name(filename: str, stem: str) -> str:
    """Everything after the first `<stem>__`, without the .json suffix."""
    if not filename.lower().endswith(".json"):
        return ""
    prefix = f"{stem}__"
    if len(filename) <= len(prefix) + 5:
        return ""
    if not filename.lower().startswith(prefix.lower()):
        return ""
    return filename[len(prefix) : -5]


def natural_sort_key(name: str) -> tuple:
    parts = _SPLIT_DIGITS.split(name)
    key = []
    for part in parts:
        if part.isdigit():
            key.append((0, int(part)))
        else:
            key.append((1, part.lower()))
    return tuple(key)


def find_named_file(folder: Path, filename: str) -> Path | None:
    """Find a file in folder whose name matches filename case-insensitively."""
    if not folder.is_dir() or not filename:
        return None
    wanted = filename.lower()
    for path in folder.iterdir():
        if path.is_file() and path.name.lower() == wanted:
            return path
    return None


def find_variation_file(folder: Path, stem: str, name: str) -> Path | None:
    return find_named_file(folder, variation_filename(stem, name))


def list_variation_names(folder: Path, stem: str) -> list[str]:
    """Display names of variation files in folder, naturally sorted.

    Case-insensitive unique: the first casing seen (after sort) is kept.
    """
    if not folder.is_dir():
        return []
    found: list[str] = []
    seen: set[str] = set()
    for path in folder.iterdir():
        if not path.is_file():
            continue
        name = variation_display_name(path.name, stem)
        if not name:
            continue
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        found.append(name)
    found.sort(key=natural_sort_key)
    return found


def iter_factory_variation_dirs(patches_root: Path, stem: str) -> list[Path]:
    """Shipped variation folders for a stem: root, then one folder deep."""
    if not patches_root.is_dir() or not stem:
        return []
    found: list[Path] = []
    root_dir = variations_dir(patches_root, stem)
    if root_dir.is_dir():
        found.append(root_dir)
    for folder in sorted(patches_root.iterdir(), key=lambda p: p.name.lower()):
        if not folder.is_dir() or is_variations_directory(folder):
            continue
        candidate = variations_dir(folder, stem)
        if candidate.is_dir():
            found.append(candidate)
    return found


def merge_variation_listings(
    *,
    factory_items: list[dict],
    user_items: list[dict],
) -> list[dict]:
    """User items win on a case-insensitive name. Result is naturally sorted."""
    merged: dict[str, dict] = {}
    for item in factory_items:
        name = str(item.get("name") or "")
        if name:
            merged[name.lower()] = item
    for item in user_items:
        name = str(item.get("name") or "")
        if name:
            merged[name.lower()] = item
    return sorted(merged.values(), key=lambda item: natural_sort_key(str(item.get("name") or "")))


def next_auto_variation_name(existing_names: list[str]) -> str:
    """Next unused whole number: 1, 2, 3, …"""
    used: set[int] = set()
    for raw in existing_names:
        text = str(raw or "").strip()
        if text.isdigit():
            try:
                used.add(int(text))
            except ValueError:
                continue
    n = 1
    while n in used:
        n += 1
    return str(n)


def next_untitled_preset_name(existing_names: list[str]) -> str:
    """Next unused 'Untitled N' among the given names, case-insensitive."""
    used = {str(raw or "").strip().lower() for raw in existing_names if str(raw or "").strip()}
    n = 1
    while f"untitled {n}" in used:
        n += 1
    return f"Untitled {n}"


def user_preset_file(saved_root: Path, filename: str) -> Path | None:
    """A basename-only user preset path, or None if the name is not safe."""
    if not filename or Path(filename).name != filename:
        return None
    if not filename.lower().endswith(".json") or filename in {".", ".."}:
        return None
    if ".." in filename or UNSAFE_NAME_CHARS.search(filename):
        return None
    path = (saved_root / filename).resolve()
    try:
        if not path.is_relative_to(saved_root.resolve()):
            return None
    except ValueError:
        return None
    return path


def rename_variation_files(folder: Path, old_stem: str, new_stem: str) -> None:
    """Rename `<old>__<name>.json` files inside a (already renamed) folder."""
    if not folder.is_dir():
        return
    for path in list(folder.iterdir()):
        if not path.is_file():
            continue
        name = variation_display_name(path.name, old_stem)
        if not name:
            continue
        dest = folder / variation_filename(new_stem, name)
        if dest.resolve() == path.resolve():
            continue
        if dest.exists():
            raise FileExistsError(dest.name)
        path.rename(dest)
