"""Real overwrite API and browser proof, exclusively against TEMP patch files."""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from http.server import ThreadingHTTPServer

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory(prefix='explorer-pending-proof-') as temporary:
    fixture = Path(temporary)
    server.PAGE_PATCHES = fixture / 'patches'
    server.SAVED_PATCHES = fixture / 'user'
    server.SAVED_PATCHES.mkdir()
    (server.PAGE_PATCHES / 'acoustic').mkdir(parents=True)
    patch = json.loads((root / 'patches/acoustic/bass1.json').read_text(encoding='utf-8-sig'))
    patch['info'] = {**patch.get('info', {}), 'name': 'bass1'}
    patch['tags'] = {'type': [], 'nonInstrument': [], 'style': [], 'character': [], 'source': []}
    bass = server.PAGE_PATCHES / 'acoustic/bass1.json'
    bass.write_text(json.dumps(patch), encoding='utf-8')
    other = {**patch, 'info': {**patch['info'], 'name': 'bass2'}}
    (server.PAGE_PATCHES / 'acoustic/bass2.json').write_text(json.dumps(other), encoding='utf-8')
    index = server.PAGE_PATCHES / 'index.json'
    index.write_text(json.dumps({'patches': [
        {'slug':'acoustic/bass1','url':'/patches/acoustic/bass1.json','tags':[]},
        {'slug':'alias','url':'/soemdsp-sandbox/patches/acoustic/bass1.json','tags':[]},
    ]}), encoding='utf-8')

    class FixtureHandler(server.SandboxServer):
        def do_GET(self):
            if self.path.startswith('/fixture-bass'):
                name = 'bass2' if self.path.startswith('/fixture-bass2') else 'bass1'
                self.send_json(json.loads((server.PAGE_PATCHES / f'acoustic/{name}.json').read_text()))
                return
            super().do_GET()

        def do_POST(self):
            if not self.path.startswith('/api/patches/overwrite?'):
                self.send_json({'ok':False,'error':'Unmocked write blocked'}, status=400)
                return
            super().do_POST()

        def log_message(self, *args):
            pass

    http = ThreadingHTTPServer(('127.0.0.1', 0), FixtureHandler)
    worker = Thread(target=http.serve_forever, daemon=True)
    worker.start()
    env = {**os.environ, 'EXPLORER_FIXTURE_URL': f'http://127.0.0.1:{http.server_port}'}
    try:
        subprocess.run(['node', 'scripts/test_explorer_pending_edits.mjs'], cwd=root, env=env, check=True, timeout=360)
        saved = json.loads(bass.read_text())
        assert saved['tags']['type'] == ['Bass']
        assert saved['nodes'] == patch['nodes'] and saved['connections'] == patch['connections']
        rows = json.loads(index.read_text())['patches']
        assert all(row['tags']['type'] == ['Bass'] for row in rows)
        assert all(row['name'] == 'bass1' for row in rows)
        assert all(row['previewBehavior'] == 'oneshot' for row in rows)
        print('PASS real overwrite API, TEMP bass1 nodes preserved, tags/name/behavior indexes and aliases updated')
    finally:
        http.shutdown()
        http.server_close()
