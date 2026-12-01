// Graph latency readout (STFT plan Phase 0 / Phase 1, docs/STFT_CHAIN_AND_PDC_PLAN.md).
// 1. Measures each latent module's true delay through the graph: an impulse into the module with Mix 0 (dry path only), and the
//    sample index where it comes out. That is the delay the module's whole output carries (its Mix is aligned internally).
// 2. When the engine has the latency exports (Phase 1), checks that each node reports exactly the measured delay, and that the
//    per-path arrival maths is right on a small fork (dry + Smear + Gate summed into Output).
// 3. Prints a hash of a fixed render (noise + sine through Smear and Gate, summed with the dry path), so two builds can be compared
//    for bit-identical output: node scripts/test_graph_latency.mjs [path/to/soemdsp_combined.wasm]
//    The hash is rendered with delay compensation Off, so it matches engines from before Phase 2 (3a1c647f72947d50).
// 4. Delay compensation (Phase 2): an impulse through Smear and Gate (Mix 0) plus a dry cable must arrive at Output as one spike
//    (sum 3, nothing else), also with Smear bypassed, and again after Smear's FFT size changes.
import assert from "node:assert/strict";
import fs from "node:fs";
const wasmPath = process.argv[2] || new URL("../native_modules/combined/soemdsp_combined.wasm", import.meta.url);
const x = (await WebAssembly.instantiate(fs.readFileSync(wasmPath), { env: { emo_process_block() {} } })).instance.exports;
const N = 128, rate = 48000, kMix = 40, kFftSize = 22;
const hasLatency = typeof x.soemdsp_graph_latency_samples === "function";
const hasPdc = typeof x.soemdsp_graph_set_delay_compensation === "function";
const buffer = (g, id, port) => new Float64Array(x.memory.buffer, x.soemdsp_graph_node_port_ptr(g, id, port), N);

// type id, name. Impulse goes into Left (1) and Dry L (3): the second input of Vocoder (carrier) and Cross Synthesis (Synth).
const latent = [
  [272, "Spectral Cloud"], [281, "Spectral Warble"], [282, "Spectral Smear"], [279, "Spectral Shift / Warp"], [283, "Spectral Prism"],
  [278, "Spectral Cross-Synthesis"], [273, "Spectral Freeze"], [275, "Spectral Delay"], [270, "Spectral Contrast"], [271, "Spectral Gate"],
  [297, "Spectral Notcher"], [269, "Vocoder"], [268, "Spectral Resonator"], [274, "Early Reflection Convolution"],
];
const at = 1000; // impulse sample (not on a block edge)
const rows = [];
for (const [type, name] of latent) {
  const g = x.soemdsp_graph_create();
  x.soemdsp_graph_set_sample_rate(g, rate);
  for (const [id, kind] of [[1, 132], [2, type], [3, 6]]) assert.equal(x.soemdsp_graph_add_node(g, id, kind), 0, name);
  for (const p of [1, 3]) x.soemdsp_graph_connect(g, 1, p, 2, p);
  for (const p of [1, 2]) x.soemdsp_graph_connect(g, 2, p, 3, p);
  x.soemdsp_graph_set_param(g, 2, kMix, 0);
  x.soemdsp_graph_snap_controls(g);
  assert.equal(x.soemdsp_graph_compile(g), 0, name);
  let found = -1, value = 0, extra = 0;
  for (let b = 0; b < 200; ++b) {
    for (const p of [1, 3]) { const a = buffer(g, 1, p); a.fill(0); if (b * N <= at && at < (b + 1) * N) a[at - b * N] = 1; }
    x.soemdsp_graph_process_block(g, N);
    const out = buffer(g, 2, 1);
    for (let i = 0; i < N; ++i) if (Math.abs(out[i]) > 1e-9) { if (found < 0) { found = b * N + i - at; value = out[i]; } else extra += 1; }
  }
  const reported = hasLatency ? x.soemdsp_graph_node_latency(g, 2) : null;
  rows.push({ type, name, measured: found, peak: +value.toFixed(6), otherNonZero: extra, reported });
  x.soemdsp_graph_destroy(g);
}
console.table(rows);
if (hasLatency) for (const r of rows) assert.equal(r.reported, r.measured, `${r.name}: reported latency must equal the measured impulse delay`);

// Fixed render: input → Smear (default, Mix 1) → Output, input → Gate (default) → Output, input → Output (dry). Summed on Output.
{
  const g = x.soemdsp_graph_create();
  x.soemdsp_graph_set_sample_rate(g, rate);
  for (const [id, kind] of [[1, 132], [2, 282], [3, 271], [4, 6]]) assert.equal(x.soemdsp_graph_add_node(g, id, kind), 0);
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 1, p, 2, p); x.soemdsp_graph_connect(g, 1, p, 3, p); }
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 2, p, 4, p); x.soemdsp_graph_connect(g, 3, p, 4, p); x.soemdsp_graph_connect(g, 1, p, 4, p); }
  if (hasPdc) {
    assert.equal(x.soemdsp_graph_delay_compensation(g), 1, "engine default: compensation On");
    x.soemdsp_graph_set_delay_compensation(g, 0);
  }
  x.soemdsp_graph_snap_controls(g);
  assert.equal(x.soemdsp_graph_compile(g), 0);
  if (hasLatency) {
    assert.equal(x.soemdsp_graph_latency_samples(g), 4096, "patch latency = slowest path (Smear 4096)");
    assert.equal(x.soemdsp_graph_node_latency(g, 2), 4096); assert.equal(x.soemdsp_graph_node_latency(g, 3), 1024);
    assert.equal(x.soemdsp_graph_node_arrival(g, 4), 4096); assert.equal(x.soemdsp_graph_node_skew(g, 4), 4096, "Output mixes 0, 1024 and 4096");
    assert.equal(x.soemdsp_graph_node_arrival(g, 2), 0); assert.equal(x.soemdsp_graph_node_skew(g, 2), 0);
  }
  let seed = 12345, hash = 0xcbf29ce484222325n;
  const mask = (1n << 64n) - 1n;
  const serial0 = hasLatency ? x.soemdsp_graph_latency_serial(g) : 0;
  for (let b = 0; b < 400; ++b) {
    for (const p of [1, 2]) {
      const a = buffer(g, 1, p);
      for (let i = 0; i < N; ++i) { seed = (seed * 1103515245 + 12345) >>> 0; a[i] = 0.25 * (seed / 2 ** 32 - 0.5) + 0.2 * Math.sin((b * N + i) * 0.031 * p); }
    }
    x.soemdsp_graph_process_block(g, N);
    for (const ch of [0, 1]) {
      const bytes = new Uint8Array(x.memory.buffer, x.soemdsp_graph_block_output_channel_ptr(g, ch), N * 8);
      for (const byte of bytes) hash = ((hash ^ BigInt(byte)) * 0x100000001b3n) & mask;
    }
  }
  if (hasLatency) {
    assert.equal(x.soemdsp_graph_latency_serial(g), serial0, "steady patch: no latency events while playing");
    // A size change is an event: Smear FFT Size 4096 → 1024 changes its latency once its crossfade finishes.
    x.soemdsp_graph_set_param(g, 2, kFftSize, 1024);
    x.soemdsp_graph_snap_controls(g);
    for (let b = 0; b < 100; ++b) x.soemdsp_graph_process_block(g, N);
    assert.equal(x.soemdsp_graph_node_latency(g, 2), 1024, "Smear reports its new size after the crossfade");
    assert.equal(x.soemdsp_graph_latency_samples(g), 1024);
    assert.equal(x.soemdsp_graph_node_skew(g, 4), 1024, "Output now mixes 0 and 1024");
    assert.ok(x.soemdsp_graph_latency_serial(g) > serial0, "the change raised a latency event");
    // Compensation Off: bypass passes the input straight through, so a bypassed latent node reports 0 (what it really does).
    x.soemdsp_graph_set_bypassed(g, 3, 1);
    x.soemdsp_graph_set_bypassed(g, 2, 1);
    x.soemdsp_graph_process_block(g, N);
    assert.equal(x.soemdsp_graph_latency_samples(g), 0, "everything bypassed: no latency");
  }
  console.log(`render hash ${hash.toString(16).padStart(16, "0")} (400 blocks, ${hasLatency ? "engine with latency exports" : "engine without latency exports"})`);
  x.soemdsp_graph_destroy(g);
}

// Delay compensation On: dry + Smear (Mix 0) + Gate (Mix 0) summed on Output. Every path carries the same impulse, so aligned
// paths give one spike at the patch latency; any misalignment shows as separate spikes (combing). The impulse is small (0.1) so
// the Output's ear protection never touches it; the reference is the same patch with compensation Off (three separate spikes),
// whose sum the compensated spike must equal. Turning compensation On while playing also checks the live switch-over.
if (hasPdc) {
  const g = x.soemdsp_graph_create();
  x.soemdsp_graph_set_sample_rate(g, rate);
  for (const [id, kind] of [[1, 132], [2, 282], [3, 271], [4, 6]]) assert.equal(x.soemdsp_graph_add_node(g, id, kind), 0);
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 1, p, 2, p); x.soemdsp_graph_connect(g, 1, p, 3, p); }
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 2, p, 4, p); x.soemdsp_graph_connect(g, 3, p, 4, p); x.soemdsp_graph_connect(g, 1, p, 4, p); }
  x.soemdsp_graph_set_param(g, 2, kMix, 0);
  x.soemdsp_graph_set_param(g, 3, kMix, 0);
  x.soemdsp_graph_set_delay_compensation(g, 0);
  x.soemdsp_graph_snap_controls(g);
  assert.equal(x.soemdsp_graph_compile(g), 0);
  let clock = 0, sum = 0;
  const idle = (blocks) => { for (let b = 0; b < blocks; ++b) { for (const p of [1, 2]) buffer(g, 1, p).fill(0); x.soemdsp_graph_process_block(g, N); clock += N; } };
  const impulse = (label, expectDelay) => {
    const start = clock, at = start + 1000; // not on a block edge
    const spikes = [];
    for (let b = 0; b < 120; ++b) {
      for (const p of [1, 2]) { const a = buffer(g, 1, p); a.fill(0); if (clock <= at && at < clock + N) a[at - clock] = 0.1; }
      x.soemdsp_graph_process_block(g, N);
      const out = new Float64Array(x.memory.buffer, x.soemdsp_graph_block_output_channel_ptr(g, 0), N);
      for (let i = 0; i < N; ++i) if (Math.abs(out[i]) > 1e-9) spikes.push([clock + i - at, +out[i].toFixed(9)]);
      clock += N;
    }
    console.log(`${label}: spikes ${JSON.stringify(spikes)}`);
    if (expectDelay === null) return spikes;
    assert.equal(spikes.length, 1, `${label}: one spike, no combing`);
    assert.equal(spikes[0][0], expectDelay, `${label}: spike at ${expectDelay}`);
    assert.ok(Math.abs(spikes[0][1] - sum) < 1e-6, `${label}: spike equals the sum of the three paths (${sum})`);
    return spikes;
  };
  const off = impulse("PDC off (reference)", null);
  assert.deepEqual(off.map((s) => s[0]), [0, 1024, 4096], "PDC off: dry, Gate and Smear arrive separately");
  sum = +off.reduce((a, s) => a + s[1], 0).toFixed(9);
  x.soemdsp_graph_set_delay_compensation(g, 1);
  idle(100); // lines fill their history, then crossfade in (50 ms)
  impulse("PDC on, Smear 4096 + Gate 1024 + dry", 4096);
  assert.equal(x.soemdsp_graph_latency_comp_failed(g), 0);
  x.soemdsp_graph_set_bypassed(g, 2, 1);
  idle(60);
  assert.equal(x.soemdsp_graph_latency_samples(g), 4096, "bypassed Smear keeps its latency with compensation On");
  impulse("PDC on, Smear bypassed", 4096);
  x.soemdsp_graph_set_bypassed(g, 2, 0);
  x.soemdsp_graph_set_param(g, 2, kFftSize, 1024);
  x.soemdsp_graph_snap_controls(g);
  idle(100);
  assert.equal(x.soemdsp_graph_latency_samples(g), 1024);
  impulse("PDC on, Smear FFT 1024", 1024);
  x.soemdsp_graph_destroy(g);
}
console.log("test_graph_latency: ok");
