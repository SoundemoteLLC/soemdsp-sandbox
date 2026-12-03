import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const context = vm.createContext({ console, currentFrame: 0, sampleRate: 44100,
  nodeGraphFiniteNumber: (n, fallback = 0) => Number.isFinite(Number(n)) ? Number(n) : fallback });
vm.runInContext("class NodeLiveAudioProcessor {}; globalThis.NodeLiveAudioProcessor = NodeLiveAudioProcessor;", context);
vm.runInContext(fs.readFileSync("public/node-live-audio-worklet-native-graph.js", "utf8"), context);
const P = context.NodeLiveAudioProcessor;
function processor(process) {
  const proc = Object.create(P.prototype), messages = [];
  let compiles = 0;
  Object.assign(proc, { efficientProduct: true, nativeGraphCompiled: true, nativeGraphHandle: 1,
    nativeGraph: { soemdsp_graph_max_block_frames: () => 128, soemdsp_graph_process_block: process,
      soemdsp_graph_compile: () => { compiles++; return 0; } },
    nativeGraphBlockViews: {}, port: { postMessage: m => messages.push(m) }, bindNativeGraphBlockViews: () => false });
  for (const name of ["syncNativeGraphParams", "syncNativeAudioPlayerPcm", "syncNativeGraphCurvePoints",
    "syncNativeHostCvFeeders", "syncNativeArpNoteMasks", "syncNativeGravityWalkerNoteMasks",
    "syncNativeScaleMasks", "syncNativeMetaPolyphonyVoiceGates", "clearNativeHostCvSampleBlocks"]) proc[name] = () => {};
  return { proc, messages, compiles: () => compiles };
}
let calls = 0;
const trapped = processor(() => { calls++; throw new WebAssembly.RuntimeError("memory access out of bounds"); });
const out = [new Float32Array(128).fill(1), new Float32Array(128).fill(1)];
trapped.proc.processNativeGraphQuantum(out, 128);
trapped.proc.processNativeGraphQuantum(out, 128);
assert.equal(calls, 1); assert.equal(trapped.compiles(), 0);
assert.ok(out.every(channel => channel.every(v => v === 0)));
assert.match(trapped.messages[0].message, /process_block threw RuntimeError/);
assert.match(trapped.messages[0].details.error.stack, /memory access out of bounds/);
assert.equal(trapped.messages[0].details.frames, 128);
let retryCalls = 0;
const uncompiled = processor(() => ++retryCalls === 1 ? -1 : 128);
uncompiled.proc.processNativeGraphQuantum(out, 128);
assert.equal(uncompiled.compiles(), 1); assert.equal(retryCalls, 2);
assert.match(uncompiled.messages[0].message, /output view binding failed/);
assert.equal(uncompiled.messages[0].details.stage, "output_views");
console.log("PASS actionable trap stack, bounded fault handling, uncompiled recovery, distinct view-binding errors");
