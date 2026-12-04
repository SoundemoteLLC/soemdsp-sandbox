import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlencode

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from preset_catalog import scan_patch_catalog


class Probe(server.SandboxServer):
    def __init__(self, path='', payload=None):
        self.path, self.payload, self.status = path, payload, 200

    def read_json_preset_payload(self, label):
        return self.payload

    def send_json(self, data, status=200):
        self.data, self.status = data, status


tags = {'type': ['Pluck'], 'character': ['Dark']}
with TemporaryDirectory(prefix='explorer-tag-disk-') as temporary:
    server.PAGE_PATCHES = Path(temporary) / 'factory'
    server.SAVED_PATCHES = Path(temporary) / 'user'
    for source, root in [('factory', server.PAGE_PATCHES), ('user', server.SAVED_PATCHES)]:
        (root / 'nested').mkdir(parents=True)
        target = root / 'nested/proof.json'
        original = '{\r\n  "nodes": [], "number": 1.00000, "tags": {"type":[]}, "text":"tags \\\"x\\\""\r\n}\r\n'
        target.write_bytes(original.encode())
        index = server.PAGE_PATCHES / 'index.json'
        index.write_text(json.dumps({'patches': [
            {'slug': 'nested/proof', 'url': '/patches/nested/proof.json'},
            {'slug': 'alias', 'url': '/soemdsp-sandbox/patches/nested/proof.json'},
            {'slug': 'untouched', 'tags': ['Other']},
        ]}))
        before_index = index.read_bytes()
        stat = target.stat()
        query = urlencode({'filename':'nested/proof.json','source':source,
                           'expectedMtimeMs':round(stat.st_mtime*1000),'expectedSize':stat.st_size})
        probe = Probe('/api/patches/tags?' + query, {'tags': tags})
        probe.save_patch_tags()
        assert probe.status == 200, probe.data
        expected = original.replace('{"type":[]}', json.dumps(tags))
        assert target.read_bytes() == expected.encode(), 'Only tag value may change, including CRLF'
        rows = json.loads(index.read_text())['patches']
        if source == 'factory':
            assert rows[0]['tags'] == rows[1]['tags'] == tags
        else:
            assert index.read_bytes() == before_index
        assert rows[2]['tags'] == ['Other']
        # A fresh catalog scan has no stale in-memory metadata.
        catalog = scan_patch_catalog(root)
        assert any(row.get('tags') == tags for row in catalog['patches']), catalog
        probe.save_patch_tags()
        assert probe.status == 409, 'Stale tag baseline must fail'
        stat = target.stat()
        bad = Probe('/api/patches/tags?' + urlencode({'filename':'nested/proof.json','source':source,
                    'expectedMtimeMs':round(stat.st_mtime*1000),'expectedSize':stat.st_size}), {'tags': tags,'nodes':[]})
        bad.save_patch_tags()
        assert bad.status == 400
    plain = '{ "nodes": []  }\r\n'
    result = server.replace_json_field(plain, 'tags', tags)
    assert result == '{ "nodes": [], "tags": ' + json.dumps(tags) + '  }\r\n'
print('PASS tag-only byte preservation, Factory/User direct saves, aliases, fresh catalog, stale/restricted writes')
