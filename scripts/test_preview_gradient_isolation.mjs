import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c = vm.createContext({ console });
const run = (name) => vm.runInContext(fs.readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8'), c);
run('node-graph-stdlib/node-graph-param-surface-helpers.js');
run('node-graph-param-offsets.js');
run('node-graph-segment-curves.js');
vm.runInContext(`
  nodeGraphMvp = { patch: null, live: { usesWorklet: false } };
  nodeGraphReadPatchParameterMetadata = (node, key) => node.paramMeta[key];
  nodeGraphEfficientProductEnabled = () => true;
`, c);
run('node-graph-gradients.js');
run('node-graph-gradient-lanes.js');
vm.runInContext(`
  const node = { id: 'n1', type: 'test', params: { x: 2 }, paramMeta: { x: { min: 0, max: 10, step: 'any' } } };
  const gradient = { id: 'g1', enabled: true, position: 0.5, origin: {}, params: [{ nodeId: 'n1', key: 'x' }],
    stops: [{ pos: 0, offsets: {} }, { pos: 1, offsets: { n1: { x: 0.4 } } }] };
  globalThis.preview = { nodes: [node, { id: 'gradient-1', type: 'gradient', gradientId: 'g1' }], gradients: [gradient] };
  globalThis.live = structuredClone(preview);
  live.gradients[0].position = 1;
  live.gradients[0].stops[1].offsets.n1.x = 0.9;
  nodeGraphMvp.patch = live;
`, Object.assign(c, { structuredClone }));
const before = JSON.stringify(c.preview);
assert.equal(c.nodeGraphGradientLanesForLive(c.preview), undefined, 'normal live gate still follows its own engine');
const lanes = c.nodeGraphGradientLanesForPatch(c.preview);
assert.equal(lanes[0].sourceId, 'gradient-1');
assert.equal(lanes[0].targets[0].base, 2);
assert.equal(lanes[0].targets[0].lut.at(-1), 4);
const nativeParams = { x: 2 };
c.applyNodeGraphParamOffsets(c.preview.nodes[0], nativeParams, { notify: false, patch: c.preview, nativeGradientLanes: true });
assert.equal(nativeParams.x, 2, 'native lane targets retain base params, not current UI offsets');
const ownParams = { x: 2 };
c.applyNodeGraphParamOffsets(c.preview.nodes[0], ownParams, { notify: false, patch: c.preview });
assert.equal(ownParams.x, 4, 'explicit offscreen patch uses its own gradient and position');
const liveParams = { x: 2 };
c.applyNodeGraphParamOffsets(c.live.nodes[0], liveParams, { notify: false });
assert.equal(liveParams.x, 10, 'existing live default behavior unchanged');
assert.equal(JSON.stringify(c.preview), before);
vm.runInContext(`preview.nodes[0].params.x = 10; preview.nodes[0].paramMeta.x = { min: 1, max: 100, mid: 10, nonlinearSlider: true, step: 'any' };`, c);
const first = Array.from(c.nodeGraphGradientLanesForPatch(c.preview)[0].targets[0].lut);
c.preview.nodes[0].paramMeta.x.mid = 30;
const second = Array.from(c.nodeGraphGradientLanesForPatch(c.preview)[0].targets[0].lut);
assert.notDeepEqual(first, second, 'LUT cache distinguishes metadata curves across circuits with identical IDs');
console.log('PASS preview lanes with main engine off, own gradient shape/base, no live gradient contamination, native base not double-applied, unchanged live default, curve-aware LUT cache');

// Run the real scope-publication block: listeners may not observe the preceding data frame.
const runtime=fs.readFileSync(new URL('../public/node-graph-live-runtime.js',import.meta.url),'utf8');
const begin=runtime.indexOf('// Snapshot listeners must see this frame');
const end=runtime.indexOf('    // After pause',begin);
const publication=vm.createContext({message:{dataPorts:[['gradient-1','Playhead',[0.33]]],sampleRate:48000},scopeValues:[],scopeFingerprint:'proof',
 nodeGraphMvp:{live:{}},bus:new Map([['gradient-1.Playhead',[0.31]]])});
vm.runInContext(`writeNodeGraphDataOutput=(id,port,value)=>bus.set(id+'.'+port,value);pushNodeGraphLiveModuleScopeSnapshot=()=>{globalThis.observed=bus.get('gradient-1.Playhead')[0];};`,publication);
vm.runInContext(runtime.slice(begin,end),publication);
assert.equal(publication.observed,0.33,'gradient offset provider/display sees the current frame before scope listeners run');
console.log('PASS current-frame data ports precede scope listeners (0.31 -> 0.33, no stale gradient provider input)');
