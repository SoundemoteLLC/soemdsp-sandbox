import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const contexts = [];
class AudioContextStub {
  state = 'running';
  constructor() { contexts.push(this); }
  async close() { this.state = 'closed'; }
}
const context = vm.createContext({ console, clearTimeout, setTimeout, window: { AudioContext: AudioContextStub },
  nodeGraphMvp: { live: { node: {id: 'builder'} } },
  createNodeGraphLiveWorkletNode: async () => { throw new Error('native preload failure'); },
  nodeGraphBuildLivePlanForPatch: () => ({ nodes: [] }),
});
const source = fs.readFileSync(new URL('../public/node-graph-presets-page.js', import.meta.url), 'utf8');
vm.runInContext(source, context);
vm.runInContext(`
  renderNodeGraphPresetExplorer = () => {};
  nodeGraphPresetExplorerSyncScope = () => {};
  nodeGraphPresetExplorerFetchItem = async () => ({ patch: { nodes: [] } });
`, context);
assert.equal(await context.nodeGraphPresetExplorerAudition({ id: 'test', type: 'preset', name: 'Test' }), false);
assert.equal(contexts[0].state, 'closed', 'startup failure closes the context created before the worklet');
assert.equal(vm.runInContext('nodeGraphPresetExplorerPreview.context', context), null);
assert.equal(vm.runInContext('nodeGraphPresetExplorerState.previewId', context), '');
assert.match(vm.runInContext('nodeGraphPresetExplorerState.status', context), /native preload failure/);
assert.equal(context.nodeGraphMvp.live.node.id, 'builder', 'failed preview startup does not stop the builder before it can play');
vm.runInContext(`
  nodeGraphPresetExplorerPreview.context = new window.AudioContext();
  nodeGraphPresetExplorerPreview.serial = 20;
  nodeGraphPresetExplorerState.previewId = 'test';
`, context);
context.nodeGraphPresetExplorerPreviewOnMessage({ data: { type: 'nativeGraphStatus', status: 'error', detail: 'process failed' } }, 20);
await Promise.resolve();
assert.equal(contexts[1].state, 'closed');
assert.equal(vm.runInContext('nodeGraphPresetExplorerPreview.context', context), null);
assert.equal(vm.runInContext('nodeGraphPresetExplorerState.statusOk', context), false);
assert.equal(vm.runInContext('nodeGraphPresetExplorerState.tab', context), 'text');
assert.ok(source.indexOf('<button id="nodePresetExplorerPerformanceTab"') < source.indexOf('<button id="nodePresetExplorerTextTab"'));
assert.ok(source.indexOf('<button id="nodePresetExplorerCircuitTab"') < source.indexOf('<button id="nodePresetExplorerPerformanceTab"'));
console.log('PASS failed startup releases context; native process error stops preview visibly; Text remains default with Circuit before Performance');
