import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlencode

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server


class Probe(server.SandboxServer):
    def __init__(self, path="", payload=None):
        self.path = path
        self.payload = payload or {"nodes": [], "connections": []}
        self.status = 200

    def send_json(self, data, status=200):
        self.data, self.status = data, status

    def read_json_preset_payload(self, label):
        return self.payload

    def validate_node_patch_payload(self, payload, label):
        return True


with TemporaryDirectory(prefix="explorer-path-proof-") as tmp:
    server.PAGE_PATCHES = Path(tmp) / "factory"
    server.SAVED_PATCHES = Path(tmp) / "user"
    for root in (server.PAGE_PATCHES, server.SAVED_PATCHES):
        (root / "nested").mkdir(parents=True)
        (root / "nested/same.json").write_text('{"nodes": [], "old": true}', encoding="utf8")
        (root / "same.json").write_text('{"nodes": [], "root": true}', encoding="utf8")
    untouched = {p: p.read_bytes() for p in Path(tmp).rglob("*.json")}
    for source, root in (("factory", server.PAGE_PATCHES), ("user", server.SAVED_PATCHES)):
        query = {"filename": "nested/same.json", "source": source}
        meta = Probe()
        meta.serve_patch_file_meta(urlencode(query))
        assert meta.status == 200 and meta.data["filename"] == "nested/same.json"
        query.update(expectedMtimeMs=meta.data["mtimeMs"], expectedSize=meta.data["bytes"])
        save = Probe("/api/patches/overwrite?" + urlencode(query), {"nodes": [], "source": source})
        save.overwrite_patch_file()
        if source == "factory":
            assert save.status == 403, save.data
            assert (root / "nested/same.json").read_bytes() == untouched[root / "nested/same.json"]
            continue
        assert save.status == 200, save.data
        assert json.loads((root / "nested/same.json").read_text())["source"] == source
        for p, original in untouched.items():
            if p != root / "nested/same.json":
                assert p.read_bytes() == original, f"wrong file changed: {p}"
        untouched[root / "nested/same.json"] = (root / "nested/same.json").read_bytes()
        save.overwrite_patch_file()
        assert save.status == 409, "stale size must reject a second overwrite"
    for filename in ("../escape.json", str(Path(tmp) / "outside.json")):
        probe = Probe()
        probe.serve_patch_file_meta(urlencode({"filename": filename, "source": "user"}))
        assert probe.status == 400
    variation = Probe("/api/variations/save?base=same", {"nodes": [], "new": True})
    variation.save_variation()
    assert variation.status == 200, variation.data
    listed = Probe()
    listed.serve_variations("base=same")
    assert len(listed.data["variations"]) == 1
    for p, original in untouched.items():
        assert p.read_bytes() == original, "saving variation must not alter original"
print("PASS nested/source-specific overwrite, duplicate basenames isolated, stale/traversal rejected, variation preserves original")
