// Spectral chains (STFT plan Phase 3, implied chains; join rule 2026-12-01), native engine, headless, the real combined wasm.
// A cable from a spectral module's Out / Left / Right into the next spectral module's In / Left / Right carries frames when the two
// modules' FFT Size and Overlap match (the next one joins the chain), else audio (it starts a new chain).
//   1) Standalone Spectral Smear / Gate / Contrast (and Blur / Warble, which share Smear's engine) at their defaults are sample-identical
//      to the previous engine (OLD_WASM=<path to the previous combined wasm>).
//   2) Smear -> Left / Right -> neutral Gate at Smear's settings equals Smear alone: one analysis, one window of delay, no second one.
//      Smear's Amplitude rides on the frames (the chain sounds as Smear's Out does). Out of a module running both sides (a stereo
//      input) is their average, which frames cannot carry: that cable stays audio; fed mono, Out carries frames.
//   3) The chain reports a single latency (the first module's window).
//   4) The same cables with Gate at its own (different) FFT Size: audio, Gate's own window adds, and delay compensation aligns a
//      parallel path. Changing the member's FFT Size splits the chain and setting it back joins it again (latency follows each edit).
//   5) A cable that closes a feedback loop never carries frames; a size change of the whole chain crossfades without a click or a NaN.
//   6) Spectral Cloud (Blur), Warble, Delay, Shift / Warp, Prism, Notcher and Reverb: as heads they publish (X -> neutral Gate == X alone); as members they take
//      the head's frames (one latency) and a bypassed member passes them through; their other Overlap runs.
//   8) Spectral Freeze: standalone (Live and held with Refresh) == the previous engine; held, it publishes (Freeze -> neutral Gate == Freeze
//      alone once the hold has faded in); as a member it captures from the cable's frames, Live it passes them, bypassed too.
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
assert.equal(typeof x.soemdsp_spectral_gate_chain_sample, "function", "gate chain export");
assert.equal(typeof x.soemdsp_spectral_smear_chain_sample, "function", "smear chain export");

const SR = 48000, BLK = 128;
const OSC = 1, OUTPUT = 6, BIAS = 12, SMEAR = 282, GATE = 271, CONTRAST = 270, BLUR = 272, WARBLE = 281, DELAY = 275, WARP = 279, PRISM = 283, CROSS = 278, NOTCHER = 297, FREEZE = 273, REVERB = 298;
const P_OFFSET = 71, P_FREQ = 10, P_WAVEFORM = 11, P_MODE = 21, P_STAGES = 22, P_CENTER = 30, P_FEEDBACK = 50, P_OVERSAMPLE = 32, P_WIDTH = 31;
const MONO = 0, LEFT = 1, RIGHT = 2, SAW = 3, SYNTH_L = 3, SYNTH_R = 4, P_AMPLITUDE = 12;
const ID = { osc: 1, osc2: 2, smear: 3, gate: 4, contrast: 5, sum: 6, blur: 7, warble: 8, out: 9, delay: 10, warp: 11, prism: 12, cross: 13, notcher: 14, freeze: 15, reverb: 16 };

const lastGraph = new Map();
function graph(w, build) {
  if (lastGraph.has(w)) w.soemdsp_graph_destroy(lastGraph.get(w));
  const h = w.soemdsp_graph_create();
  lastGraph.set(w, h);
  w.soemdsp_graph_set_sample_rate(h, SR);
  w.soemdsp_graph_add_node(h, ID.osc, OSC);
  w.soemdsp_graph_set_param(h, ID.osc, P_FREQ, 220);
  w.soemdsp_graph_add_node(h, ID.osc2, OSC);
  w.soemdsp_graph_set_param(h, ID.osc2, P_FREQ, 331);
  w.soemdsp_graph_add_node(h, ID.out, OUTPUT);
  build(w, h);
  w.soemdsp_graph_compile?.(h);
  w.soemdsp_graph_snap_controls(h);
  return h;
}
const port = (w, h, node, p) => { const q = w.soemdsp_graph_node_port_ptr(h, node, p) / 8; return new Float64Array(w.memory.buffer).slice(q, q + BLK); };
function run(w, h, blocks, taps, each) {
  const out = taps.map(() => []);
  for (let b = 0; b < blocks; b++) {
    each?.(b);
    w.soemdsp_graph_process_block(h, BLK);
    taps.forEach(([n, p], i) => out[i].push(...port(w, h, n, p)));
  }
  return out;
}
const hash = (a) => crypto.createHash("sha256").update(Buffer.from(Float64Array.from(a.flat()).buffer)).digest("hex").slice(0, 16);
const maxDiff = (a, b, shift = 0) => { let m = 0; for (let i = shift; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i - shift])); return m; };
const peak = (a, from = 0) => { let m = 0; for (let i = from; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); return m; };
const report = {};
// Two oscillators: Left / Right differ, so a channel swap would show.
const stereoIn = (w, h, dst) => { w.soemdsp_graph_connect(h, ID.osc, SAW, dst, LEFT); w.soemdsp_graph_connect(h, ID.osc2, SAW, dst, RIGHT); };
const neutralGate = (w, h) => { w.soemdsp_graph_set_param(h, ID.gate, P_CENTER, -200); w.soemdsp_graph_set_param(h, ID.gate, P_FEEDBACK, 0); };
// Gate's FFT Size (stages slot) and Overlap (waveform slot), so it joins the chain of the module feeding it.
const gateAt = (w, h, size, overlap = 4) => { w.soemdsp_graph_set_param(h, ID.gate, P_STAGES, size); w.soemdsp_graph_set_param(h, ID.gate, P_WAVEFORM, overlap); };

// 1) Standalone at defaults == the previous engine.
const BLOCKS = 260; // > 16384 / 128 samples of steady output for every module
if (process.env.OLD_WASM) {
  const old = await load(process.env.OLD_WASM);
  // Spectral Blur (Cloud) and Warble share Smear's engine: unchanged too.
  for (const [name, type, id, act = () => {}] of [["smear", SMEAR, ID.smear], ["gate", GATE, ID.gate], ["contrast", CONTRAST, ID.contrast], ["blur", BLUR, ID.blur], ["warble", WARBLE, ID.warble], ["delay", DELAY, ID.delay], ["warp", WARP, ID.warp], ["prism", PRISM, ID.prism], ["notcher", NOTCHER, ID.notcher], ["freeze", FREEZE, ID.freeze], ["freeze held", FREEZE, ID.freeze, (w, h) => { w.soemdsp_graph_set_param(h, ID.freeze, P_MODE, 1); w.soemdsp_graph_set_param(h, ID.freeze, P_WIDTH, 2); }]]) {
    const build = (w, h) => { w.soemdsp_graph_add_node(h, id, type); act(w, h); stereoIn(w, h, id); w.soemdsp_graph_connect(h, id, LEFT, ID.out, LEFT); w.soemdsp_graph_connect(h, id, RIGHT, ID.out, RIGHT); };
    const taps = [[id, MONO], [id, LEFT], [id, RIGHT]];
    const a = run(old, graph(old, build), BLOCKS, taps);
    const b = run(x, graph(x, build), BLOCKS, taps);
    let diffs = 0;
    a.forEach((ch, c) => ch.forEach((v, i) => { if (!Object.is(v, b[c][i])) diffs += 1; }));
    report[`standalone ${name}`] = { samples: a.flat().length, differing: diffs, oldHash: hash(a), newHash: hash(b), peak: +peak(b[1]).toFixed(4) };
    assert.equal(diffs, 0, `${name} standalone is sample-identical to the previous engine`);
    assert.ok(peak(b[1]) > 0.01, `${name} makes sound`);
  }
}

// 2) + 3) Smear -> Left / Right -> neutral Gate at Smear's settings == Smear alone, one latency.
{
  const solo = run(x, graph(x, (w, h) => {
    w.soemdsp_graph_add_node(h, ID.smear, SMEAR); stereoIn(w, h, ID.smear);
    w.soemdsp_graph_connect(h, ID.smear, LEFT, ID.out, LEFT); w.soemdsp_graph_connect(h, ID.smear, RIGHT, ID.out, RIGHT);
  }), BLOCKS, [[ID.smear, LEFT], [ID.smear, RIGHT]]);
  let h = 0;
  const chain = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g);
    gateAt(w, g, 4096); // Smear's FFT Size and Overlap: Gate joins Smear's chain
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.gate, RIGHT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT); w.soemdsp_graph_connect(g, ID.gate, RIGHT, ID.out, RIGHT);
  }), BLOCKS, [[ID.gate, LEFT], [ID.gate, RIGHT], [ID.smear, LEFT]]);
  const dl = maxDiff(chain[0], solo[0]), dr = maxDiff(chain[1], solo[1]), p = peak(solo[0]);
  const lat = { gate: x.soemdsp_graph_node_latency(h, ID.gate), gateArrival: x.soemdsp_graph_node_arrival(h, ID.gate), total: x.soemdsp_graph_latency_samples(h) };
  report["chain smear->gate (neutral) vs smear alone"] = { maxDiffL: dl, maxDiffR: dr, peak: +p.toFixed(4), latency: lat };
  assert.ok(p > 0.01, "smear makes sound");
  assert.ok(dl < 1e-5 * Math.max(1, p) && dr < 1e-5 * Math.max(1, p), `chain equals smear alone (${dl}, ${dr})`);
  assert.deepEqual(lat, { gate: 4096, gateArrival: 0, total: 4096 }, "one window of delay for the chain");
  // Swapped cables swap the channels (Left carries the left frames).
  const swapped = run(x, graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); gateAt(w, g, 4096);
    w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, RIGHT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT);
  }), BLOCKS, [[ID.gate, LEFT]]);
  report["swapped cables"] = { maxDiffVsSmearRight: maxDiff(swapped[0], solo[1]) };
  assert.ok(maxDiff(swapped[0], solo[1]) < 1e-5 * Math.max(1, p), "Right carries the right channel");
  // A gate that does gate in the chain changes the sound (the member's kernel runs).
  const gated = run(x, graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); w.soemdsp_graph_set_param(g, ID.gate, P_CENTER, 0); gateAt(w, g, 4096);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.gate, RIGHT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT);
  }), BLOCKS, [[ID.gate, LEFT]]);
  report["chain with a closed gate"] = { peakGated: +peak(gated[0], 8192).toFixed(5), peakSmear: +peak(solo[0], 8192).toFixed(5) };
  assert.ok(peak(gated[0], 8192) < 0.5 * peak(solo[0], 8192), "the member's gate acts on the frames");
  // Smear's Amplitude rides on the frames: Smear (Amplitude 0.5) -> neutral Gate == Smear (Amplitude 0.5) alone.
  const quiet = (chained) => (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); w.soemdsp_graph_set_param(g, ID.smear, P_AMPLITUDE, 0.5); stereoIn(w, g, ID.smear);
    if (!chained) { w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.out, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.out, RIGHT); return; }
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); gateAt(w, g, 4096);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.gate, RIGHT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT);
  };
  const quietSolo = run(x, graph(x, quiet(false)), BLOCKS, [[ID.smear, LEFT]]);
  const quietChain = run(x, graph(x, quiet(true)), BLOCKS, [[ID.gate, LEFT]]);
  const qd = maxDiff(quietChain[0], quietSolo[0]), qp = peak(quietSolo[0]);
  report["amplitude on the frames"] = { maxDiff: qd, peakHalf: +qp.toFixed(4), peakFull: +p.toFixed(4) };
  assert.ok(qp > 0.3 * p && qp < 0.7 * p, "Amplitude 0.5 halves Smear");
  assert.ok(qd < 1e-5 * Math.max(1, qp), `the chain carries Smear's Amplitude (${qd})`);
  // Out: fed stereo (Left and Right in), Smear runs both sides and Out is their average: audio, a new chain. Fed mono, Out carries frames.
  const viaOut = (stereo) => (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR);
    if (stereo) stereoIn(w, g, ID.smear); else w.soemdsp_graph_connect(g, ID.osc, SAW, ID.smear, MONO);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); gateAt(w, g, 4096);
    w.soemdsp_graph_connect(g, ID.smear, MONO, ID.gate, MONO); w.soemdsp_graph_connect(g, ID.gate, MONO, ID.out, MONO);
  };
  // (80 blocks: Gate starts at its default 1024 and reaches 4096 after 4096 warm + 50 ms crossfade; a head reports its running size.)
  let ho = 0;
  run(x, ho = graph(x, viaOut(false)), 80, [[ID.gate, MONO]]);
  const monoOut = { gate: x.soemdsp_graph_node_latency(ho, ID.gate), gateArrival: x.soemdsp_graph_node_arrival(ho, ID.gate), total: x.soemdsp_graph_latency_samples(ho) };
  run(x, ho = graph(x, viaOut(true)), 80, [[ID.gate, MONO]]);
  const stereoOut = { gate: x.soemdsp_graph_node_latency(ho, ID.gate), gateArrival: x.soemdsp_graph_node_arrival(ho, ID.gate), total: x.soemdsp_graph_latency_samples(ho) };
  report["Out cable"] = { fedMono: monoOut, fedStereo: stereoOut };
  assert.deepEqual(monoOut, { gate: 4096, gateArrival: 0, total: 4096 }, "fed mono, Out carries frames (one window)");
  assert.deepEqual(stereoOut, { gate: 4096, gateArrival: 4096, total: 8192 }, "fed stereo, Out (the average) is audio: a new chain");
}

// 4) Smear Left / Right -> Gate at its own FFT Size (1024, not Smear's 4096): audio, Gate's own chain (its own window), and PDC aligns
//    Smear's direct path to the Output with it.
{
  const solo = run(x, graph(x, (w, h) => {
    w.soemdsp_graph_add_node(h, ID.smear, SMEAR); stereoIn(w, h, ID.smear);
    w.soemdsp_graph_connect(h, ID.smear, LEFT, ID.out, LEFT);
  }), BLOCKS + 16, [[ID.smear, LEFT]]);
  let h = 0;
  const r = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.gate, RIGHT);
    // Both paths meet at a Bias (Offset 0): its In sums its cables, and the delay compensation lines sit on that merge.
    w.soemdsp_graph_add_node(g, ID.sum, BIAS); w.soemdsp_graph_set_param(g, ID.sum, P_OFFSET, 0);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.sum, MONO);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.sum, MONO); // parallel path, compensated by 1024
    w.soemdsp_graph_connect(g, ID.sum, MONO, ID.out, MONO);
  }), BLOCKS + 16, [[ID.sum, MONO], [ID.gate, LEFT]]);
  const lat = { gate: x.soemdsp_graph_node_latency(h, ID.gate), gateArrival: x.soemdsp_graph_node_arrival(h, ID.gate), total: x.soemdsp_graph_latency_samples(h) };
  // Out = Gate (Smear delayed by Gate's window) + Smear delayed by the compensation line: both are Smear 1024 samples late.
  const expect = solo[0].map((v) => 2 * v);
  const d = maxDiff(r[0].slice(16384), expect.slice(16384 - 1024, r[0].length - 1024));
  const gateVsSmear = maxDiff(r[1].slice(16384), solo[0].slice(16384 - 1024, r[1].length - 1024));
  report["audio cable starts a new chain + PDC"] = { latency: lat, outVs2xSmearDelayed1024: d, gateVsSmearDelayed1024: gateVsSmear };
  assert.deepEqual(lat, { gate: 1024, gateArrival: 4096, total: 5120 }, "the gate adds its own window");
  assert.ok(d < 1e-4 && gateVsSmear < 1e-4, `PDC aligns the parallel path (${d}, ${gateVsSmear})`);
}
// 4b) Membership follows FFT Size edits (event-driven, on the next quantum): Gate at Smear's 4096 joins; set to 2048 it splits off
//     (its own window after Smear's); back to 4096 it joins again.
{
  let h = 0;
  const lat = () => ({ gate: x.soemdsp_graph_node_latency(h, ID.gate), gateArrival: x.soemdsp_graph_node_arrival(h, ID.gate), total: x.soemdsp_graph_latency_samples(h) });
  const seen = {};
  const r = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); gateAt(w, g, 4096);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.gate, RIGHT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT);
  }), 300, [[ID.gate, LEFT]], (b) => {
    if (b === 99) seen.joined = lat();
    if (b === 100) x.soemdsp_graph_set_param(h, ID.gate, P_STAGES, 2048);
    if (b === 199) seen.split = lat();
    if (b === 200) x.soemdsp_graph_set_param(h, ID.gate, P_STAGES, 4096);
  });
  seen.rejoined = lat();
  report["membership follows FFT Size edits"] = { ...seen, finite: r[0].every(Number.isFinite) };
  assert.deepEqual(seen.joined, { gate: 4096, gateArrival: 0, total: 4096 }, "joined: one window");
  assert.deepEqual(seen.split, { gate: 2048, gateArrival: 4096, total: 6144 }, "split: Gate's own window after Smear's");
  assert.deepEqual(seen.rejoined, { gate: 4096, gateArrival: 0, total: 4096 }, "rejoined: one window again");
  assert.ok(r[0].every(Number.isFinite));
}

// 5a) Feedback: Gate Out -> Smear In and Smear Left -> Gate at Smear's settings: the cable closes a loop, so it stays audio.
{
  let h = 0;
  const r = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); gateAt(w, g, 4096);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, LEFT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.smear, MONO);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT);
  }), 80, [[ID.gate, LEFT]]);
  report["cable in a loop"] = { gateLatency: x.soemdsp_graph_node_latency(h, ID.gate), loopCables: x.soemdsp_graph_latency_loop_cables(h), finite: r[0].every(Number.isFinite) };
  assert.equal(x.soemdsp_graph_node_latency(h, ID.gate), 4096, "its own window");
  assert.ok(x.soemdsp_graph_latency_loop_cables(h) >= 1, "the loop is seen");
  assert.ok(r[0].every(Number.isFinite));
}

// 5b) The whole chain's FFT Size changes together: it stays one chain, crossfades (no NaN, no jump beyond the signal), the latency follows.
{
  let h = 0;
  const r = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); gateAt(w, g, 4096);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.gate, RIGHT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT);
  }), 400, [[ID.gate, LEFT], [ID.smear, LEFT]], (b) => { if (b === 200) { x.soemdsp_graph_set_param(h, ID.smear, P_STAGES, 2048); x.soemdsp_graph_set_param(h, ID.gate, P_STAGES, 2048); } });
  let jump = 0, smearJump = 0;
  for (let i = 1; i < r[0].length; i++) { jump = Math.max(jump, Math.abs(r[0][i] - r[0][i - 1])); smearJump = Math.max(smearJump, Math.abs(r[1][i] - r[1][i - 1])); }
  const lat = x.soemdsp_graph_node_latency(h, ID.gate), arrival = x.soemdsp_graph_node_arrival(h, ID.gate);
  report["chain size change 4096 -> 2048"] = { finite: r[0].every(Number.isFinite), maxStepChain: +jump.toFixed(4), maxStepSmear: +smearJump.toFixed(4), gateLatencyAfter: lat, gateArrivalAfter: arrival };
  assert.ok(r[0].every(Number.isFinite));
  assert.ok(jump < 1.5 * smearJump + 1e-3, "no click beyond the head's own");
  assert.equal(lat, 2048, "the chain latency follows");
  assert.equal(arrival, 0, "still one chain");
}

// 5c) Gate's own FFT Size / Overlap (standalone): latency and sound follow.
{
  let h = 0;
  const r = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.gate, GATE); stereoIn(w, g, ID.gate);
    w.soemdsp_graph_set_param(g, ID.gate, P_STAGES, 4096); w.soemdsp_graph_set_param(g, ID.gate, P_WAVEFORM, 8);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT);
  }), 200, [[ID.gate, LEFT]]);
  report["gate standalone 4096 / 8x"] = { latency: x.soemdsp_graph_node_latency(h, ID.gate), peak: +peak(r[0], 12000).toFixed(4) };
  assert.equal(x.soemdsp_graph_node_latency(h, ID.gate), 4096);
  assert.ok(peak(r[0], 12000) > 0.01 && r[0].every(Number.isFinite));
}
// 6) Spectral Cloud (Blur), Warble, Delay, Shift / Warp, Prism, Notcher and Reverb on spectral cables.
// (otherOverlap: the value that is not the default; headSize: the default FFT Size; act: settings that make the module audible, used
// throughout this section; Shift / Warp is neutral at its defaults. slots: the FFT Size / Overlap parameter ids. from: the sample the
// head comparison starts at.)
const P_PITCH = 10;
const noAct = () => {};
const usual = { size: P_STAGES, overlap: P_MODE };
for (const [name, type, id, otherOverlap, headSize, act, slots = usual, from = 0] of [["blur", BLUR, ID.blur, 4, 4096, noAct], ["warble", WARBLE, ID.warble, 4, 4096, noAct],
  ["delay", DELAY, ID.delay, 8, 4096, noAct], ["warp", WARP, ID.warp, 8, 1024, (w, g) => w.soemdsp_graph_set_param(g, ID.warp, P_PITCH, 7)],
  ["prism", PRISM, ID.prism, 8, 2048, noAct], ["notcher", NOTCHER, ID.notcher, 8, 2048, noAct, { size: P_WAVEFORM, overlap: P_OVERSAMPLE }],
  ["reverb", REVERB, ID.reverb, 8, 2048, noAct],
  // Freeze held (Freeze on from the start): the published frames take the hold in hop steps, so the head comparison starts once the
  // capture (4096 of history, 4096 warm, 20 ms Capture Blend and hold) has settled.
  ["freeze", FREEZE, ID.freeze, 8, 4096, (w, g) => w.soemdsp_graph_set_param(g, ID.freeze, P_MODE, 1), { size: P_STAGES, overlap: P_OVERSAMPLE }, 16000]]) {
  // As a head: X -> Left / Right -> neutral Gate at X's settings == X alone.
  const headOverlap = otherOverlap === 4 ? 8 : 4;
  const solo = run(x, graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, id, type); act(w, g); stereoIn(w, g, id);
    // Both outputs wired: an unwired Right output mirrors Left on most modules, but not on Prism (it always outputs both sides).
    w.soemdsp_graph_connect(g, id, LEFT, ID.out, LEFT); w.soemdsp_graph_connect(g, id, RIGHT, ID.out, RIGHT);
  }), BLOCKS, [[id, LEFT], [id, RIGHT]]);
  let h = 0;
  const chain = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, id, type); act(w, g); stereoIn(w, g, id);
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); gateAt(w, g, headSize, headOverlap);
    w.soemdsp_graph_connect(g, id, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, id, RIGHT, ID.gate, RIGHT);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.out, LEFT); w.soemdsp_graph_connect(g, ID.gate, RIGHT, ID.out, RIGHT);
  }), BLOCKS, [[ID.gate, LEFT], [ID.gate, RIGHT]]);
  const p = peak(solo[0]);
  const headDiff = Math.max(maxDiff(chain[0].slice(from), solo[0].slice(from)), maxDiff(chain[1].slice(from), solo[1].slice(from)));
  const headLat = { gate: x.soemdsp_graph_node_latency(h, ID.gate), total: x.soemdsp_graph_latency_samples(h) };
  // As a member: Smear -> Left / Right -> X at Smear's settings (4096, 4x). One latency (Smear's window); X's kernel acts.
  const atSmear = (w, g) => { w.soemdsp_graph_set_param(g, id, slots.size, 4096); w.soemdsp_graph_set_param(g, id, slots.overlap, 4); };
  const smearSolo = run(x, graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.out, LEFT);
  }), BLOCKS, [[ID.smear, LEFT]]);
  const member = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, id, type); act(w, g); atSmear(w, g);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, id, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, id, RIGHT);
    w.soemdsp_graph_connect(g, id, LEFT, ID.out, LEFT);
  }), BLOCKS, [[id, LEFT]]);
  const memberLat = { member: x.soemdsp_graph_node_latency(h, id), total: x.soemdsp_graph_latency_samples(h) };
  const memberVsSmear = maxDiff(member[0], smearSolo[0]);
  // Bypassed member: the frames pass through, so it is Smear alone.
  const passed = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, id, type); act(w, g); atSmear(w, g);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, id, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, id, RIGHT);
    w.soemdsp_graph_connect(g, id, LEFT, ID.out, LEFT);
    w.soemdsp_graph_set_bypassed(g, id, 1);
  }), BLOCKS, [[id, LEFT]]);
  const passDiff = maxDiff(passed[0], smearSolo[0]);
  // Overlap 4x standalone.
  const four = run(x, h = graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, id, type); act(w, g); stereoIn(w, g, id); w.soemdsp_graph_set_param(g, id, slots.overlap, otherOverlap);
    w.soemdsp_graph_connect(g, id, LEFT, ID.out, LEFT);
  }), BLOCKS, [[id, LEFT]]);
  const fourDiff = maxDiff(four[0], solo[0]);
  report[`${name} on spectral cables`] = { headVsAlone: headDiff, headLatency: headLat, memberLatency: memberLat, memberVsSmear: +memberVsSmear.toFixed(4),
    bypassedMemberVsSmear: passDiff, otherOverlapVsDefault: +fourDiff.toFixed(4), otherOverlapPeak: +peak(four[0], 12000).toFixed(4) };
  assert.ok(p > 0.01, `${name} makes sound`);
  assert.ok(headDiff < 1e-5 * Math.max(1, p), `${name} as head publishes its frames (${headDiff})`);
  assert.deepEqual(headLat, { gate: headSize, total: headSize }, `${name} head: one window`);
  assert.deepEqual(memberLat, { member: 4096, total: 4096 }, `${name} member: the head's window`);
  assert.ok(memberVsSmear > 1e-3 && member[0].every(Number.isFinite), `${name} member's kernel acts`);
  assert.ok(passDiff < 1e-5, `${name} bypassed member passes the frames (${passDiff})`);
  assert.ok(fourDiff > 1e-4 && peak(four[0], 12000) > 0.01 && four[0].every(Number.isFinite), `${name} its other Overlap runs and differs`);
}
// 7) Spectral Cross-Synthesis: the Synth (carrier) side joins the chain, Voice stays audio. Voice = osc (220 Hz), Synth = osc2 (331 Hz).
{
  const voice = (w, g) => { w.soemdsp_graph_connect(g, ID.osc, SAW, ID.cross, LEFT); w.soemdsp_graph_connect(g, ID.osc, SAW, ID.cross, RIGHT); };
  const synth = (w, g) => { w.soemdsp_graph_connect(g, ID.osc2, SAW, ID.cross, SYNTH_L); w.soemdsp_graph_connect(g, ID.osc2, SAW, ID.cross, SYNTH_R); };
  const outs = (w, g, id) => { w.soemdsp_graph_connect(g, id, LEFT, ID.out, LEFT); w.soemdsp_graph_connect(g, id, RIGHT, ID.out, RIGHT); };
  const alone = (overlap) => (w, g) => { w.soemdsp_graph_add_node(g, ID.cross, CROSS); if (overlap) w.soemdsp_graph_set_param(g, ID.cross, P_MODE, overlap); voice(w, g); synth(w, g); outs(w, g, ID.cross); };
  const taps = [[ID.cross, MONO], [ID.cross, LEFT], [ID.cross, RIGHT]];
  if (process.env.OLD_WASM) {
    const old = await load(process.env.OLD_WASM);
    const a = run(old, graph(old, alone(0)), BLOCKS, taps), b = run(x, graph(x, alone(0)), BLOCKS, taps);
    let diffs = 0;
    a.forEach((ch, c) => ch.forEach((v, i) => { if (!Object.is(v, b[c][i])) diffs += 1; }));
    report["standalone cross-synthesis"] = { samples: a.flat().length, differing: diffs, oldHash: hash(a), newHash: hash(b), peak: +peak(b[1]).toFixed(4) };
    assert.equal(diffs, 0, "cross-synthesis standalone is sample-identical to the previous engine");
    assert.ok(peak(b[1]) > 0.01, "cross-synthesis makes sound");
  }
  let h = 0;
  const solo = run(x, graph(x, alone(0)), BLOCKS, [[ID.cross, LEFT], [ID.cross, RIGHT]]);
  // As a head: Cross-Synthesis -> Left / Right -> neutral Gate at its settings (2048, 4x) == Cross-Synthesis alone.
  const head = run(x, h = graph(x, (w, g) => {
    alone(0)(w, g); w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); gateAt(w, g, 2048);
    w.soemdsp_graph_connect(g, ID.cross, LEFT, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.cross, RIGHT, ID.gate, RIGHT); outs(w, g, ID.gate);
  }), BLOCKS, [[ID.gate, LEFT], [ID.gate, RIGHT]]);
  const headDiff = Math.max(maxDiff(head[0], solo[0]), maxDiff(head[1], solo[1]));
  const headLat = { gate: x.soemdsp_graph_node_latency(h, ID.gate), total: x.soemdsp_graph_latency_samples(h) };
  // As a member: neutral Gate (2048, 4x, the Synth) -> Left / Right -> Synth L / Synth R (Cross-Synthesis at 2048, 4x), Voice audio ==
  // Cross-Synthesis alone.
  const viaGate = (bypassed) => (w, g) => {
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); w.soemdsp_graph_set_param(g, ID.gate, P_STAGES, 2048);
    w.soemdsp_graph_connect(g, ID.osc2, SAW, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.osc2, SAW, ID.gate, RIGHT);
    w.soemdsp_graph_add_node(g, ID.cross, CROSS); voice(w, g);
    w.soemdsp_graph_connect(g, ID.gate, LEFT, ID.cross, SYNTH_L); w.soemdsp_graph_connect(g, ID.gate, RIGHT, ID.cross, SYNTH_R);
    outs(w, g, ID.cross);
    if (bypassed) w.soemdsp_graph_set_bypassed(g, ID.cross, 1);
  };
  const member = run(x, h = graph(x, viaGate(false)), BLOCKS, [[ID.cross, LEFT], [ID.cross, RIGHT]]);
  // (From sample 5000: the Gate starts at its default 1024 and hands over to 2048 (2048 warm + 50 ms crossfade), and the member follows.)
  const settled = (a) => a.slice(5000);
  const memberDiff = Math.max(maxDiff(settled(member[0]), settled(solo[0])), maxDiff(settled(member[1]), settled(solo[1])));
  const memberLat = { member: x.soemdsp_graph_node_latency(h, ID.cross), total: x.soemdsp_graph_latency_samples(h) };
  // Bypassed member: the Synth frames pass through, so it is the (neutral) Gate alone: the Synth delayed by one window.
  const gateSolo = run(x, graph(x, (w, g) => {
    w.soemdsp_graph_add_node(g, ID.gate, GATE); neutralGate(w, g); w.soemdsp_graph_set_param(g, ID.gate, P_STAGES, 2048);
    w.soemdsp_graph_connect(g, ID.osc2, SAW, ID.gate, LEFT); w.soemdsp_graph_connect(g, ID.osc2, SAW, ID.gate, RIGHT); outs(w, g, ID.gate);
  }), BLOCKS, [[ID.gate, LEFT]]);
  const passed = run(x, graph(x, viaGate(true)), BLOCKS, [[ID.cross, LEFT]]);
  const passDiff = maxDiff(passed[0], gateSolo[0]);
  const eight = run(x, graph(x, alone(8)), BLOCKS, [[ID.cross, LEFT]]);
  const eightDiff = maxDiff(eight[0], solo[0]);
  const p = peak(solo[0]);
  report["cross-synthesis on spectral cables"] = { headVsAlone: headDiff, headLatency: headLat, memberVsAlone: memberDiff, memberLatency: memberLat,
    bypassedMemberVsGate: passDiff, overlap8xVs4x: +eightDiff.toFixed(4), overlap8xPeak: +peak(eight[0], 12000).toFixed(4) };
  assert.ok(p > 0.01, "cross-synthesis makes sound");
  assert.ok(headDiff < 1e-5 * Math.max(1, p), `cross-synthesis as head publishes its frames (${headDiff})`);
  assert.deepEqual(headLat, { gate: 2048, total: 2048 }, "cross-synthesis head: one window");
  assert.ok(memberDiff < 1e-4 * Math.max(1, p) && member[0].every(Number.isFinite), `cross-synthesis member on a neutral head's Synth frames == alone (${memberDiff})`);
  assert.deepEqual(memberLat, { member: 2048, total: 2048 }, "cross-synthesis member: the head's window");
  assert.ok(passDiff < 1e-5, `cross-synthesis bypassed member passes the frames (${passDiff})`);
  assert.ok(eightDiff > 1e-4 && peak(eight[0], 12000) > 0.01 && eight[0].every(Number.isFinite), "cross-synthesis 8x runs and differs");
}
// 8) Spectral Freeze as a member, Live: the frames pass (Smear -> Freeze Live == Smear alone); held, Recapture keeps it finite and held.
{
  const smearSolo = run(x, graph(x, (w, g) => { w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear); w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.out, LEFT); }), BLOCKS, [[ID.smear, LEFT]]);
  const viaFreeze = (held) => (w, g) => {
    w.soemdsp_graph_add_node(g, ID.smear, SMEAR); stereoIn(w, g, ID.smear);
    w.soemdsp_graph_add_node(g, ID.freeze, FREEZE); if (held) w.soemdsp_graph_set_param(g, ID.freeze, P_MODE, 1);
    w.soemdsp_graph_connect(g, ID.smear, LEFT, ID.freeze, LEFT); w.soemdsp_graph_connect(g, ID.smear, RIGHT, ID.freeze, RIGHT);
    w.soemdsp_graph_connect(g, ID.freeze, LEFT, ID.out, LEFT);
  };
  const live = run(x, graph(x, viaFreeze(false)), BLOCKS, [[ID.freeze, LEFT]]);
  const liveDiff = maxDiff(live[0], smearSolo[0]);
  let h = 0;
  // Held, with a Recapture (the face's button counter, waveform slot) a third of the way in.
  const held = run(x, h = graph(x, viaFreeze(true)), BLOCKS, [[ID.freeze, LEFT]], (b) => { if (b === 90) x.soemdsp_graph_set_param(h, ID.freeze, P_WAVEFORM, 1); });
  // A held spectrum is steady: its level late on stays near its level before the recapture (the saw does not change).
  const before = peak(held[0].slice(9000, 11500)), after = peak(held[0].slice(28000));
  report["freeze member"] = { liveVsSmear: liveDiff, heldPeakBefore: +before.toFixed(4), heldPeakAfter: +after.toFixed(4), heldVsSmear: +maxDiff(held[0], smearSolo[0]).toFixed(4) };
  assert.ok(liveDiff < 1e-5, `freeze member Live passes the frames (${liveDiff})`);
  assert.ok(held[0].every(Number.isFinite) && before > 0.01 && after > 0.01 && after < 4 * before && before < 4 * after, "freeze member holds through a recapture");
}
console.log(JSON.stringify(report, null, 1));
console.log("spectral chain engine: ok");
