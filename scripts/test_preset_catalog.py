"""Targeted local catalog proof; no repository patches are written."""
import json
import sys
import tempfile
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from preset_catalog import scan_patch_catalog


with tempfile.TemporaryDirectory(prefix="sandbox-catalog-test-") as temporary:
    root = Path(temporary) / "patches"
    folder = root / "hyperpluck"
    folder.mkdir(parents=True)
    saved = Path(temporary) / "saved-patches"
    saved.mkdir()
    patch = {"nodes": [], "info": {"name": "New pluck", "tags": ["warm", "pluck"]}}
    (root / "index.json").write_text('{"patches": []}', encoding="utf-8")
    (folder / "new pluck.json").write_text(json.dumps(patch), encoding="utf-8")
    variation = folder / "new pluck__variations"
    variation.mkdir()
    (variation / "new pluck__1.json").write_text(json.dumps(patch), encoding="utf-8")
    (folder / "bad.json").write_text("broken JSON", encoding="utf-8")
    (folder / "not-a-patch.json").write_text('{"info": {}}', encoding="utf-8")
    (saved / "Mine.json").write_text(json.dumps(patch), encoding="utf-8")
    server.PAGE_PATCHES = root
    server.SAVED_PATCHES = saved
    http = ThreadingHTTPServer(("127.0.0.1", 0), server.SandboxServer)
    thread = threading.Thread(target=http.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{http.server_port}"
    try:
        with urlopen(base + "/api/patches/catalog") as response:
            assert "no-store" in response.headers["Cache-Control"]
            first = json.load(response)
        assert len(first["patches"]) == 1, first
        row = first["patches"][0]
        assert row["slug"] == "hyperpluck/new pluck"
        assert row["tags"] == ["warm", "pluck"]
        assert row["variations"] == ["1"]
        assert len(first["warnings"]) == 1
        with urlopen(base + row["url"]) as response:
            assert json.load(response) == patch
        nested = folder / "nested"
        nested.mkdir()
        (nested / "recent.json").write_text(json.dumps(patch), encoding="utf-8")
        with urlopen(base + "/api/patches/catalog") as response:
            second = json.load(response)
        assert any(row["slug"] == "hyperpluck/nested/recent" for row in second["patches"])
        with urlopen(base + "/api/patches") as response:
            assert json.load(response)["patches"][0]["tags"] == ["warm", "pluck"]
        assert (root / "index.json").read_text(encoding="utf-8") == '{"patches": []}'
    finally:
        http.shutdown()
        http.server_close()
        thread.join()

if "--check-hyperpluck" in sys.argv:
    actual = scan_patch_catalog(Path(__file__).resolve().parents[1] / "patches")
    slugs = {entry["slug"] for entry in actual["patches"]}
    for slug in ("hyperpluck/starter_pluck2", "hyperpluck/strange arp pluck", "hyperpluck/strange arp pluck soft"):
        assert slug in slugs, slug
print("PASS disk rescan, nested/space URLs, real tags, variations excluded, malformed-file warning, User tags, unchanged index")
