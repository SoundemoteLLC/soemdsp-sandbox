"""Behavior metadata in temporary Factory/User/variation files only."""
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlencode
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from preset_catalog import scan_patch_catalog

class Probe(server.SandboxServer):
    def __init__(self,path='',payload=None):
        self.path=path;self.payload=payload;self.status=200
    def send_json(self,data,status=200):
        self.data=data;self.status=status
    def read_json_preset_payload(self,label):
        return self.payload

with TemporaryDirectory(prefix='sandbox-behavior-') as temporary:
    root=Path(temporary);server.PAGE_PATCHES=root/'factory';server.SAVED_PATCHES=root/'user'
    for directory in (server.PAGE_PATCHES,server.SAVED_PATCHES):directory.mkdir()
    patch={'format':{'kind':'soemdsp-sandbox-node-patch','version':2},'nodes':[],'previewBehavior':'loop'}
    original=server.PAGE_PATCHES/'proof.json';original.write_text(json.dumps(patch),encoding='utf8')
    user=server.SAVED_PATCHES/'proof.json';user.write_text(json.dumps(patch),encoding='utf8')
    folder=server.SAVED_PATCHES/'proof__variations';folder.mkdir()
    variation=folder/'proof__1.json';variation.write_text(json.dumps({**patch,'previewBehavior':'oneshot'}),encoding='utf8')
    assert scan_patch_catalog(server.PAGE_PATCHES)['patches'][0]['previewBehavior']=='loop'
    listed=Probe();listed.serve_variations('base=proof');assert listed.data['variations'][0]['previewBehavior']=='oneshot'
    baseline=Probe();baseline.serve_patch_file_meta('filename=proof.json&source=user')
    params={'filename':'proof.json','source':'user','expectedMtimeMs':baseline.data['mtimeMs'],'expectedSize':baseline.data['bytes']}
    save=Probe('/api/patches/overwrite?'+urlencode(params),{**patch,'previewBehavior':'pitched'});save.overwrite_patch_file()
    assert save.status==200,save.data
    assert json.loads(user.read_text())['previewBehavior']=='pitched'
    assert json.loads(original.read_text())['previewBehavior']=='loop'
print('PASS behavior catalog/listing and guarded User persistence; Factory original unchanged')
