// Gradient Snap (native engine, headless, the real combined wasm). A Gradient node (type 286) plays a lane LUT onto a Bias offset.
//   - Snap Off (mode 0) is sample-identical to the engine before Snap existed (OLD_WASM=<path to the previous combined wasm>).
//   - Snap On, smoothing off: the playhead sits only on stop positions and the target only on the stop values (hard steps).
//   - Snap On, with the Blend knob's smoothing: a jump to the next stop glides through in-between values and lands on the stop.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
async function load(file) {
  const mod = await WebAssembly.compile(fs.readFileSync(file));
  const imports = {};
  for (const i of WebAssembly.Module.imports(mod)) {
    imports[i.module] ??= {};
    imports[i.module][i.name] = i.kind === "function" ? () => 0 : undefined;
  }
  return (await WebAssembly.instantiate(mod, imports)).exports;
}
const x = await load(path.join(root, "native_modules/combined/soemdsp_combined.wasm"));
assert.equal(typeof x.soemdsp_graph_set_gradient_stop, "function", "stop export");
assert.equal(typeof x.soemdsp_graph_set_gradient_stop_count, "function", "stop count export");

const SR = 48000, BLK = 128, LUT_N = 257;
const GRADIENT = 286, OSC = 1, BIAS = 12, OUTPUT = 6;
const P_FREQ = 10, P_MODE = 21, P_OFFSET = 71, PORT_MONO = 0, PORT_PHASE01 = 10, SINE = 5;
const SMOOTH_INTERNAL = 0, SMOOTH_OFF = 3;
const STOPS = [[0, 0], [0.4, 300], [1, 1000]]; // [position, target offset]
const lut = Float32Array.from({ length: LUT_N }, (_, i) => {
  const p = i / (LUT_N - 1);
  const k = p < 0.4 ? 0 : 1;
  const [a, va] = STOPS[k], [b, vb] = STOPS[k + 1];
  return va + (vb - va) * ((p - a) / (b - a));
});

const lastGraph = new Map(); // one graph per engine instance at a time (the engine has a few graph slots)
function graph(w, { snap = null, input = false, smoothOff = false, smoothSamples = 0 } = {}) {
  if (lastGraph.has(w)) w.soemdsp_graph_destroy(lastGraph.get(w));
  const h = w.soemdsp_graph_create();
  lastGraph.set(w, h);
  w.soemdsp_graph_set_sample_rate(h, SR);
  w.soemdsp_graph_add_node(h, 1, GRADIENT);
  w.soemdsp_graph_add_node(h, 3, BIAS);
  w.soemdsp_graph_set_param(h, 3, P_OFFSET, 0);
  w.soemdsp_graph_add_node(h, 9, OUTPUT); // only what reaches the Output runs
  w.soemdsp_graph_connect(h, 3, PORT_MONO, 9, 0);
  if (input) {
    w.soemdsp_graph_add_node(h, 4, OSC);
    w.soemdsp_graph_set_param(h, 4, P_FREQ, 3);
    w.soemdsp_graph_connect(h, 4, SINE, 1, 0);
  }
  const index = w.soemdsp_graph_add_param_lut_edge(h, 1, PORT_PHASE01, 3, P_OFFSET);
  assert.ok(index >= 0, `lane added (${index})`);
  new Float32Array(w.memory.buffer, w.soemdsp_graph_param_lut_ptr(h, index), LUT_N).set(lut);
  if (snap !== null) {
    STOPS.forEach(([pos], i) => w.soemdsp_graph_set_gradient_stop(h, 1, i, pos));
    w.soemdsp_graph_set_gradient_stop_count(h, 1, STOPS.length);
    w.soemdsp_graph_set_param(h, 1, P_MODE, snap ? 1 : 0);
  }
  if (smoothOff) w.soemdsp_graph_set_smooth_mode(h, 1, P_OFFSET, SMOOTH_OFF);
  if (smoothSamples > 0) {
    w.soemdsp_graph_set_smooth_mode(h, 1, P_OFFSET, SMOOTH_INTERNAL);
    w.soemdsp_graph_set_smooth_time(h, 1, P_OFFSET, smoothSamples);
  }
  w.soemdsp_graph_set_param(h, 1, P_OFFSET, 0);
  w.soemdsp_graph_compile?.(h);
  w.soemdsp_graph_snap_controls(h);
  return h;
}
const port = (w, h, node, p) => { const q = w.soemdsp_graph_node_port_ptr(h, node, p) / 8; return new Float64Array(w.memory.buffer).slice(q, q + BLK); };
// Knob sweep 0 -> 1 -> 0 (one value per block), every block's playhead, Out and target.
const sweep = Array.from({ length: 96 }, (_, b) => (b < 48 ? b / 47 : (95 - b) / 47));
function run(w, h, knobs) {
  const phase = [], out = [], target = [];
  for (const k of knobs) {
    w.soemdsp_graph_set_param(h, 1, P_OFFSET, k);
    w.soemdsp_graph_process_block(h, BLK);
    phase.push(...port(w, h, 1, PORT_PHASE01));
    out.push(...port(w, h, 1, PORT_MONO));
    target.push(...port(w, h, 3, PORT_MONO));
  }
  return { phase, out, target };
}
const hash = (r) => crypto.createHash("sha256").update(Buffer.from(Float64Array.from([...r.phase, ...r.out, ...r.target]).buffer)).digest("hex").slice(0, 16);
const report = {};

// 1) Snap Off == before Snap existed (sample compare + hash), knob sweep with and without an audio-rate In.
if (process.env.OLD_WASM) {
  const old = await load(process.env.OLD_WASM);
  for (const input of [false, true]) {
    const a = run(old, graph(old, { input }), sweep);
    const b = run(x, graph(x, { input, snap: false }), sweep);
    let diffs = 0;
    for (const key of ["phase", "out", "target"]) a[key].forEach((v, i) => { if (!Object.is(v, b[key][i])) diffs += 1; });
    report[`snapOff${input ? "+In" : ""}`] = { samples: a.phase.length * 3, differing: diffs, oldHash: hash(a), newHash: hash(b) };
    assert.equal(diffs, 0, "Snap Off is sample-identical to the previous engine");
  }
}

// 2) Snap On, smoothing off: only stop positions / stop values.
const lutAt = (p) => { const pos = p * (LUT_N - 1); let i0 = Math.floor(pos); if (i0 >= LUT_N - 1) i0 = LUT_N - 2; const t = pos - i0; return lut[i0] + (lut[i0 + 1] - lut[i0]) * t; };
const stopPos = STOPS.map(([p]) => Math.fround(p));
for (const input of [false, true]) {
  const r = run(x, graph(x, { snap: true, input, smoothOff: true }), sweep);
  const positions = new Set(r.phase), values = new Set(r.target);
  assert.ok([...positions].every((v) => stopPos.includes(v)), `playhead only on stops (${[...positions]})`);
  const engineStopValues = stopPos.map(lutAt);
  assert.ok([...values].every((v) => engineStopValues.some((e) => Math.abs(v - e) < 1e-9)), `target only on stop values (${[...values]})`);
  const maxErr = Math.max(...[...values].map((v) => Math.min(...STOPS.map(([, s]) => Math.abs(v - s)))));
  assert.ok(values.size === STOPS.length || input, "every stop is reached by the sweep");
  report[`snapOnHard${input ? "+In" : ""}`] = { distinctPlayheads: [...positions].sort(), distinctTargets: [...values].sort((p, q) => p - q).map((v) => +v.toFixed(4)), maxErrorVsStopValue: +maxErr.toFixed(4) };
}

// 3) Snap On with smoothing (50 ms one-pole): a jump to 0.45 snaps to the 0.4 stop and glides there.
{
  const h = graph(x, { snap: true, smoothSamples: 0.05 * SR });
  run(x, h, Array(20).fill(0));
  const r = run(x, h, Array(150).fill(0.45));
  const inBetween = r.target.filter((v) => v > 1e-6 && v < lutAt(stopPos[1]) - 1e-6).length;
  const monotonic = r.target.every((v, i) => !i || v >= r.target[i - 1] - 1e-9);
  const end = r.target[r.target.length - 1];
  assert.ok(inBetween > 1000, `the jump glides (${inBetween} in-between samples)`);
  assert.ok(monotonic, "the glide is monotonic (no overshoot)");
  assert.ok(Math.abs(end - lutAt(stopPos[1])) < 1e-3, `lands on the 0.4 stop value (${end})`);
  assert.ok(Math.abs(r.phase[r.phase.length - 1] - stopPos[1]) < 1e-6, "the playhead lands on the stop");
  report.snapOnSmoothed = { first: +r.target[0].toFixed(3), at10ms: +r.target[480].toFixed(3), at50ms: +r.target[2400].toFixed(3), end: +end.toFixed(4), inBetweenSamples: inBetween, monotonic };
}
console.log(JSON.stringify(report, null, 1));
console.log("test_gradient_snap_engine: ok");
