import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context = vm.createContext({console});
vm.runInContext(fs.readFileSync('public/node-graph-patch-normalizers.js', 'utf8'), context);
vm.runInContext(fs.readFileSync('public/node-graph-presets-page.js', 'utf8'), context);
vm.runInContext(`
  const elements = Object.fromEntries(['nodePresetExplorerText', 'nodePresetExplorerPerformance',
    'nodePresetExplorerCircuit', 'nodePresetsPage'].map(id => [id, {hidden:false}]));
  const tabs = ['circuit','performance','text'].map(key => ({dataset:{explorerTab:key},
    setAttribute(name,value){this[name]=value;}}));
  globalThis.document = {getElementById:id=>elements[id], querySelectorAll:()=>tabs};
  nodeGraphPresetExplorerAllItems = () => [];
  nodeGraphPresetExplorerSelected = () => null;
  nodeGraphPresetExplorerReleasePerformance = () => {};
  nodeGraphPresetExplorerState.tab = 'circuit';
  nodeGraphPresetExplorerRenderDetail();
  globalThis.result = {circuit:elements.nodePresetExplorerCircuit.hidden,
    text:elements.nodePresetExplorerText.hidden, performance:elements.nodePresetExplorerPerformance.hidden,
    selected:tabs.filter(tab=>tab['aria-selected']==='true').map(tab=>tab.dataset.explorerTab)};
`, context);
assert.equal(context.result.circuit, false);
assert.equal(context.result.text, true);
assert.equal(context.result.performance, true);
assert.deepEqual(Array.from(context.result.selected), ['circuit']);
console.log('PASS Circuit tab activates its empty panel without loading Performance or patch data');
