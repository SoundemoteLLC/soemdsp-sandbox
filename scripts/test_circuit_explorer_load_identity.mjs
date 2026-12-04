import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({console});
vm.runInContext(fs.readFileSync('public/node-graph-patch-normalizers.js', 'utf8'), context);
vm.runInContext(fs.readFileSync('public/node-graph-presets-page.js', 'utf8'), context);
vm.runInContext(`
  globalThis.nodeGraphMvp = {};
  nodeGraphPresetExplorerReleasePerformance = () => {};
  nodeGraphPresetExplorerStopPreview = async () => {};
  nodeGraphPresetExplorerSetStatus = () => {};
  renderNodeGraphPresetExplorer = () => {};
  nodeGraphPresetExplorerClearConfirm = () => {};
  nodeGraphPresetExplorerMarkLive = () => {};
  setNodeGraphPresetsPageOpen = (open) => { globalThis.closed = !open; };
  nodeGraphPresetExplorerFetchItem = async () => {
    if (globalThis.failFetch) throw new Error('fetch failed');
    return {patch: {nodes: [{id: 'new-circuit'}]}};
  };
  globalThis.commitNodeGraphPatch = (patch) => {
    if (globalThis.failCommit) throw new Error('invalid patch');
    nodeGraphMvp.patch = patch;
  };
  globalThis.nodeGraphClearPatchFileTabState = () => {
    nodeGraphMvp.patchFileHandle = null; nodeGraphMvp.patchFileBaseline = null;
  };
  globalThis.setNodeGraphCurrentSavedPatch = (file) => {
    nodeGraphMvp.currentSavedPatchFilename = file;
    nodeGraphMvp.headerTitle = file;
  };
  globalThis.nodeGraphRefreshServerPatchFileBaseline = async (file) => {
    nodeGraphMvp.patchFileBaseline = {name: file, lastModified: 123};
  };
  globalThis.seed = () => Object.assign(nodeGraphMvp, {
    currentSavedPatchFilename: 'precious-old.json', selectedSavedPatchFilename: 'precious-old.json',
    loadedPatchSlug: 'precious-old', patchFileHandle: {name: 'precious-old.json', kind: 'file'},
    patchFileBaseline: {name: 'precious-old.json'}, patchRestoredFromSession: true,
  });
`, context);
for (const [item, expected] of [
  [{type: 'preset', source: 'factory', slug: 'hyperpluck/new-pluck', name: 'New pluck'}, 'hyperpluck/new-pluck.json'],
  [{type: 'preset', source: 'user', filename: 'Fresh.json', name: 'Fresh'}, 'Fresh.json'],
  [{type: 'variation', source: 'factory', folder: 'hyperpluck', base: 'pluck', name: 'Soft'}, 'hyperpluck/pluck__variations/pluck__Soft.json'],
  [{type: 'variation', source: 'user', folder: 'factory-folder', base: 'Fresh', name: 'Bright'}, 'Fresh__variations/Fresh__Bright.json'],
]) {
  context.seed();
  await context.nodeGraphPresetExplorerLoad(item);
  const state = context.nodeGraphMvp;
  assert.equal(state.currentSavedPatchFilename, expected);
  assert.equal(state.selectedSavedPatchFilename, expected);
  assert.equal(state.headerTitle, expected);
  assert.equal(state.patchFileHandle, null, 'old writable handle detached');
  assert.equal(state.loadedPatchSlug, item.source === 'factory' ? expected.replace(/\.json$/, '') : '');
  assert.equal(state.patchRestoredFromSession, false);
  assert.equal(state.patchFileBaseline?.name || null, expected);
  assert.notEqual(context.closed, true, 'loading keeps Explorer open');
}
for (const failure of ['failFetch', 'failCommit']) {
  context.seed(); context[failure] = true;
  await assert.rejects(() => context.nodeGraphPresetExplorerLoad({type: 'preset', source: 'factory', slug: 'bad'}));
  assert.equal(context.nodeGraphMvp.currentSavedPatchFilename, 'precious-old.json');
  assert.equal(context.nodeGraphMvp.patchFileHandle.name, 'precious-old.json');
  context[failure] = false;
}
console.log('PASS factory/user/variation loads replace save identity and detach old handles; failed loads preserve identity');
