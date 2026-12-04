"""Tag persistence against a temporary library, never repository patches."""
import json
import sys
import tempfile
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server

tags = {"type": ["Pluck"], "nonInstrument": [], "style": ["Ambient"],
        "character": ["Dark"], "source": ["Synthetic"]}
with tempfile.TemporaryDirectory(prefix="sandbox-tags-") as temporary:
    root = Path(temporary)
    server.PAGE_PATCHES = root / "factory"
    server.SAVED_PATCHES = root / "user"
    for folder in (server.PAGE_PATCHES, server.SAVED_PATCHES):
        folder.mkdir()
        (folder / "proof.json").write_text(json.dumps({"format": {"kind": "soemdsp-sandbox-node-patch", "version": 2},
                                                       "nodes": [], "tags": tags, "sentinel": 42}), encoding="utf8")
        (folder / "plain.json").write_text('{"nodes": []}', encoding="utf8")
    http = ThreadingHTTPServer(("127.0.0.1", 0), server.SandboxServer)
    thread = threading.Thread(target=http.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{http.server_port}"
    def get(path):
        with urlopen(base + path) as response:
            return json.load(response)
    try:
        for path in ("/api/patches/catalog", "/api/patches"):
            rows = get(path)["patches"]
            tagged = next(row for row in rows if row.get("slug", row.get("filename")) in ("proof", "proof.json"))
            assert tagged["tags"] == tags
        meta = get("/api/patches/meta?filename=proof.json&source=user")
        payload = get("/api/patches/file?name=proof.json")
        payload["tags"]["type"] = ["Bass"]
        query = urlencode({"filename": "proof.json", "source": "user",
                           "expectedMtimeMs": meta["mtimeMs"], "expectedSize": meta["bytes"]})
        request = Request(base + "/api/patches/overwrite?" + query,
                          json.dumps(payload).encode(), {"Content-Type": "application/json"})
        with urlopen(request) as response:
            assert json.load(response)["ok"]
        saved = json.loads((server.SAVED_PATCHES / "proof.json").read_text())
        assert saved["tags"]["type"] == ["Bass"] and saved["sentinel"] == 42
        assert json.loads((server.PAGE_PATCHES / "proof.json").read_text())["tags"] == tags
        assert (server.SAVED_PATCHES / "plain.json").read_text() == '{"nodes": []}'
        try:
            urlopen(request)
            raise AssertionError("stale overwrite should fail")
        except HTTPError as error:
            assert error.code == 409
    finally:
        http.shutdown(); http.server_close(); thread.join()
print("PASS structured tags in Factory/User catalogs, disk save/reload, unchanged unrelated fields/plain/factory files, stale-write rejection")
