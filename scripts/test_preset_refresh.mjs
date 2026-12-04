import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({ console, window: { addEventListener() {}, setTimeout() {} }, location: { hostname: '127.0.0.1', protocol: 'http:' } });
const read = (name) => fs.readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8');
vm.runInContext(read('node-graph-presets-page.js'), context);
vm.runInContext(read('node-graph-patch-normalizers.js'), context);
vm.runInContext(`
  renderNodeGraphPresetExplorer = () => {};
  let disk = [{ slug: 'hyperpluck/one', name: 'One', folder: 'hyperpluck' }];
  let fetches = [];
  fetch = async (url) => {
    fetches.push(url);
    return { ok: true, json: async () => ({ ok: true, patches: url === '/api/patches/catalog' ? disk.slice() : [] }) };
  };
`, context);
await context.nodeGraphPresetExplorerRefresh({ announce: true });
assert.equal(vm.runInContext('nodeGraphPresetExplorerState.factory.length', context), 1);
vm.runInContext(`disk.push({ slug: 'hyperpluck/recent', name: 'Recent', folder: 'hyperpluck' });`, context);
await context.nodeGraphPresetExplorerRefresh({ announce: true });
assert.equal(vm.runInContext('nodeGraphPresetExplorerState.factory.length', context), 2);
assert.ok(vm.runInContext('nodeGraphPresetExplorerState.catalogFromDisk', context));
assert.ok(vm.runInContext('fetches.every(url => !url.includes("index.json"))', context));
vm.runInContext(read('node-graph-file-actions.js'), context);
vm.runInContext(`
  let saved = false;
  let refreshed = 0;
  nodeGraphPatchExportPayload = () => ({ text: '{}', filename: 'recent.json', patch: {} });
  nodeGraphSaveTextFileWithNativeDialog = async () => ({ name: 'recent.json', handle: { createWritable: async () => ({ write: async () => {}, close: async () => { saved = true; } }) } });
  nodeGraphApplySavedPatchIdentity = () => 'recent.json';
  rememberNodeGraphFilePickerMeta = () => {};
  nodeGraphRememberTabPatchFile = async () => {};
  nodeGraphPresetExplorerRefresh = async () => { if (!saved) throw Error('Refreshed before file close'); refreshed++; };
  setNodeGraphScriptStatus = () => {};
  setNodeGraphCurrentSavedPatch = () => {};
`, context);
assert.equal(await context.saveNodeGraphPatchWithNativeDialog(), true);
assert.equal(vm.runInContext('refreshed', context), 1);
vm.runInContext(`nodeGraphSaveTextFileWithNativeDialog = async () => ({ cancelled: true });`, context);
assert.equal(await context.saveNodeGraphPatchWithNativeDialog(), false);
assert.equal(vm.runInContext('refreshed', context), 1);
console.log('PASS refreshed disk rows bypass static index; native Save refreshes only after close; cancelled Save does not refresh');
