// MUTATOR-GATE-2: key pitch is written before gate-on, so no old-pitch sample is exposed under an open gate.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wasmPath = process.env.NATIVE_WASM || path.join(root, "native_modules/combined/soemdsp_combined.wasm");
const { instance } = await WebAssembly.instantiate(fs.readFileSync(wasmPath), { env: { emo_process_block: () => 0 } });
const ex = instance.exports;
const graph = ex.soemdsp_graph_create();
const mutator = 0x2201;
const frequencyParam = 10;
const block = 128;
const pitchPort = 3;
const gatePort = 1;

ex.soemdsp_graph_set_sample_rate(graph, 48000);
assert.ok(ex.soemdsp_graph_add_node(graph, mutator, 280) >= 0, "add Pitch Mutator");
ex.soemdsp_graph_set_param_domain(graph, mutator, frequencyParam, 0, 127, 0);
ex.soemdsp_graph_set_smooth_type(graph, mutator, frequencyParam, 3);
ex.soemdsp_graph_set_param(graph, mutator, frequencyParam, 60);
ex.soemdsp_graph_snap_param(graph, mutator, frequencyParam);
assert.ok(ex.soemdsp_graph_compile(graph) >= 0, "compile");
assert.ok(ex.soemdsp_graph_process_block(graph, block) >= 0, "render key A");

// Same ordering as the worklet key-event handler: pitch write + snap, then gate-on.
ex.soemdsp_graph_set_param(graph, mutator, frequencyParam, 62);
ex.soemdsp_graph_snap_param(graph, mutator, frequencyParam);
assert.equal(ex.soemdsp_graph_set_mutator_gate(graph, mutator, 1), 1, "open gate after pitch is committed");
assert.ok(ex.soemdsp_graph_process_block(graph, block) >= 0, "render key B with gate open");
const pitch = new Float64Array(ex.memory.buffer, ex.soemdsp_graph_node_port_ptr(graph, mutator, pitchPort), block);
const gate = new Float64Array(ex.memory.buffer, ex.soemdsp_graph_node_port_ptr(graph, mutator, gatePort), block);
const firstHigh = gate.findIndex((value) => value > 0);
assert.ok(firstHigh >= 0, "gate rises in rendered block");
assert.equal(pitch[firstHigh], 62, "the first open-gate sample already has key B pitch");
for (let i = firstHigh; i < block; i++) {
  if (gate[i] > 0) assert.equal(pitch[i], 62, `no old pitch under open gate at sample ${i}`);
}
assert.equal(ex.soemdsp_graph_set_mutator_gate(graph, mutator, 0), 1, "release gate");
ex.soemdsp_graph_destroy(graph);
console.log("test_mutator_gate_pitch_alignment: ok");
