import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const context = vm.createContext({ console, sampleRate: 48000 });
vm.runInContext("class NodeLiveAudioProcessor {}; globalThis.NodeLiveAudioProcessor = NodeLiveAudioProcessor;", context);
vm.runInContext(fs.readFileSync("public/node-live-audio-worklet-native-graph.js", "utf8"), context);
const P = context.NodeLiveAudioProcessor;
const module = await WebAssembly.compile(fs.readFileSync("native_modules/combined/soemdsp_combined.wasm"));
const imports = {};
for (const i of WebAssembly.Module.imports(module)) { imports[i.module] ??= {}; imports[i.module][i.name] = () => 0; }
const x = (await WebAssembly.instantiate(module, imports)).exports;
for (const type of ["combResonator", "combFilter"]) for (const source of ["knob", "pitch", "both"]) {
  const h = x.soemdsp_graph_create();
  x.soemdsp_graph_set_sample_rate(h, 48000);
  for (const [id, nodeType] of [[1, "polyBlep"], [2, type], [3, "bias"], [4, "bias"], [9, "output"]])
    assert.equal(x.soemdsp_graph_add_node(h, id, P.NATIVE_GRAPH_TYPE_IDS[nodeType]), 0);
  const set = (id, p, value) => x.soemdsp_graph_set_param(h, id, P[p], value);
  set(1, "NATIVE_GRAPH_PARAM_FREQUENCY", 220);
  set(2, "NATIVE_GRAPH_PARAM_FREQUENCY", 220);
  set(2, "NATIVE_GRAPH_PARAM_WAVEFORM", 1);
  set(2, "NATIVE_GRAPH_PARAM_TIME_NUMERATOR", 0.2);
  set(2, "NATIVE_GRAPH_PARAM_SHAPE", 0.35);
  set(2, "NATIVE_GRAPH_PARAM_AMPLITUDE", 1);
  set(3, "NATIVE_GRAPH_PARAM_ATT_OFFSET", 69);
  set(4, "NATIVE_GRAPH_PARAM_ATT_OFFSET", 880);
  x.soemdsp_graph_connect(h, 1, 7, 2, 0);
  x.soemdsp_graph_connect(h, 2, 0, 9, 0);
  if (source !== "knob") x.soemdsp_graph_connect(h, 3, 0, 2, P.NATIVE_GRAPH_PORT_PITCH_CV);
  if (source === "both") x.soemdsp_graph_connect(h, 4, 0, 2, P.NATIVE_GRAPH_PORT_F);
  x.soemdsp_graph_compile(h);
  x.soemdsp_graph_snap_controls(h);
  for (let b = 0; b < 24; b++) x.soemdsp_graph_process_block(h, 128);
  // The telemetry API deliberately reports -1 while the knob owns Frequency.
  assert.equal(x.soemdsp_graph_node_effective_hz(h, 2), source === "knob" ? -1 : source === "pitch" ? 440 : 880);
  const out = new Float64Array(x.memory.buffer, x.soemdsp_graph_node_port_ptr(h, 2, 0), 128);
  assert.ok(out.every(Number.isFinite) && out.some(v => Math.abs(v) > 1e-6));
  x.soemdsp_graph_destroy(h);
}
console.log("PASS real graph: knob/Pitch/Hz priority, tuning slot, finite audible comb output");
