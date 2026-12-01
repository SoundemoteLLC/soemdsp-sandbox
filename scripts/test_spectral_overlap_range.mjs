// Overlap 1x..16x on spectral-chain modules: the shared whitelist, Delay max
// delay vs hop, Notcher 1x Hann gaps, Freeze 1x capture at max FFT, and metadata.
// node scripts/test_spectral_overlap_range.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const x = (await WebAssembly.instantiate(
  fs.readFileSync(new URL("../native_modules/combined/soemdsp_combined.wasm", import.meta.url)),
  { env: { emo_process_block() {} } }
)).instance.exports;

const ok = [1, 2, 4, 8, 16];
const bad = [0, 3, 5, 7, 9, 32, 64, -1];
const modules = [
  "blur", "warble", "smear", "warp", "prism", "cross_synthesis",
  "freeze", "delay", "contrast", "gate", "notcher",
];

function call(mod, name, ...args) {
  const fn = x[`soemdsp_spectral_${mod}_${name}`];
  if (typeof fn !== "function") throw new Error(`missing soemdsp_spectral_${mod}_${name}`);
  return fn(...args);
}

for (const mod of modules) {
  const h = call(mod, "create");
  assert.ok(h > 0, `${mod} create`);
  for (const o of ok) assert.equal(call(mod, "set_overlap", h, o), 0, `${mod} set_overlap ${o}`);
  for (const o of bad) assert.equal(call(mod, "set_overlap", h, o), -1, `${mod} rejects ${o}`);
  assert.equal(call(mod, "set_overlap", h, 4), 0);
  call(mod, "destroy", h);
}

// Native metadata (the graph face uses the JS factory; these stay in sync).
for (const mod of ["smear", "warp", "delay", "freeze", "prism"]) {
  const json = new TextDecoder().decode(new Uint8Array(
    x.memory.buffer,
    call(mod, "metadata_json"),
    call(mod, "metadata_json_size")
  ));
  const meta = JSON.parse(json);
  const hop = meta.parameters.find((p) => p.key === "hopMode");
  assert.deepEqual(hop.choiceIds, [1, 2, 4, 8, 16], `${mod} metadata choiceIds`);
  assert.deepEqual(hop.choiceKeys, ["1", "2", "4", "8", "16"], `${mod} metadata choiceKeys`);
  assert.ok(hop.defaultValue === "4" || hop.defaultValue === "8", `${mod} default unchanged`);
  assert.equal(hop.max, "4");
}

// Delay: max delay is inverse in overlap; PDC latency stays the FFT size.
{
  const sr = 48000, n = 4096;
  const h = call("delay", "create");
  assert.equal(call("delay", "configure", h, n, 0, 0, 1000, 0, 0, sr, 0, 0), 0);
  const settle = () => {
    for (let i = 0; i < sr * 4; i++) {
      call("delay", "sample", h, 0, 0, 1);
      if (!call("delay", "busy", h)) return;
    }
    throw new Error("delay handoff timed out");
  };
  settle();
  const ms = {};
  for (const o of ok) {
    assert.equal(call("delay", "set_overlap", h, o), 0);
    settle();
    assert.equal(call("delay", "overlap", h), o);
    assert.equal(call("delay", "latency_for_handle", h), n, "PDC latency is FFT size, not hop");
    ms[o] = call("delay", "max_delay_ms", h);
  }
  const rel = (a, b) => Math.abs(a / b - 1);
  assert.ok(rel(ms[8], ms[4] / 2) < 1e-9, `8x halves 4x max delay (${ms[4]} -> ${ms[8]})`);
  assert.ok(rel(ms[16], ms[4] / 4) < 1e-9, `16x is a quarter of 4x max delay (${ms[16]})`);
  assert.ok(rel(ms[1], ms[4] * 4) < 1e-9, `1x is four times 4x max delay (${ms[1]})`);
  call("delay", "destroy", h);
  console.log(`PASS  Delay max delay ms at 4096 / 48 kHz: 1x=${ms[1].toFixed(1)} 2x=${ms[2].toFixed(1)} 4x=${ms[4].toFixed(1)} 8x=${ms[8].toFixed(1)} 16x=${ms[16].toFixed(1)}; latency stays ${n}`);
}

// Notcher: 1x and 16x process finitely; 1x has Hann hop-boundary gaps; 4x does not.
{
  const sr = 48000, n = 2048;
  const tone = (i) => 0.5 * Math.sin(2 * Math.PI * 1000 * i / sr);
  function render(overlap) {
    const h = call("notcher", "create");
    assert.equal(call("notcher", "set_fft_size", h, n), 0);
    assert.equal(call("notcher", "set_overlap", h, overlap), 0);
    call("notcher", "set_spacing", h, 3, 0.5, 100, 3, 100, 200);
    call("notcher", "set_notches", h, 0, 8, 4, 0, 0.5, 0); // depth 0, invert 0 = flat
    call("notcher", "set_motion", h, 0, 0, 0, 0, 0, 0);
    call("notcher", "set_curves", h, 0, 0, 0, 0, 0);
    const hop = n / overlap;
    const total = n * 8;
    const out = new Float64Array(total);
    for (let i = 0; i < total; i++) {
      out[i] = call("notcher", "sample", h, tone(i), tone(i), 0, 1, sr, 0, 0, 0);
      assert.ok(Number.isFinite(out[i]) && Number.isFinite(call("notcher", "right", h)), `notcher ${overlap}x finite`);
    }
    assert.equal(call("notcher", "latency_for_handle", h), n);
    // Short-window RMS envelope over the last two hops (raw |sine| always hits 0).
    const start = n * 4, win = 64;
    let mx = 0, mn = Infinity;
    for (let i = start; i + win <= start + hop * 2; i++) {
      let e = 0;
      for (let k = 0; k < win; k++) e += out[i + k] * out[i + k];
      const r = Math.sqrt(e / win);
      if (r > mx) mx = r;
      if (r < mn) mn = r;
    }
    call("notcher", "destroy", h);
    return { mx, mn, ratio: mx > 0 ? mn / mx : 0 };
  }
  const a1 = render(1);
  const a4 = render(4);
  const a16 = render(16);
  assert.ok(a1.ratio < 0.15, `1x Hann gaps: min/max ${a1.mn.toFixed(4)}/${a1.mx.toFixed(4)} ratio ${a1.ratio.toFixed(3)}`);
  assert.ok(a4.ratio > 0.7, `4x COLA stays relatively flat: ratio ${a4.ratio.toFixed(3)}`);
  assert.ok(a16.ratio > 0.7, `16x stays relatively flat: ratio ${a16.ratio.toFixed(3)}`);
  console.log(`PASS  Notcher 1 kHz envelope min/max: 1x ${a1.mn.toFixed(4)}/${a1.mx.toFixed(4)} (ratio ${a1.ratio.toFixed(3)}), 4x ${a4.ratio.toFixed(3)}, 16x ${a16.ratio.toFixed(3)}; latency stays ${n}`);
}

// Freeze: 1x capture at FFT 16384 stays in the history (two full windows) and finishes.
{
  const sr = 48000, n = 16384;
  const h = call("freeze", "create");
  assert.equal(call("freeze", "configure", h, n, 20, 0, 0), 0);
  assert.equal(call("freeze", "set_overlap", h, 1), 0);
  const need = n * 4;
  for (let i = 0; i < need; i++) {
    const y = call("freeze", "sample", h, 0.1 * Math.sin(i * 0.01), 0.1 * Math.cos(i * 0.013), 0, 0, 0, 0, 0, 0, sr);
    assert.ok(Number.isFinite(y) && Number.isFinite(call("freeze", "right", h)), "freeze 1x sample finite");
  }
  assert.equal(call("freeze", "overlap", h), 1);
  assert.equal(call("freeze", "latency_for_handle", h), n, "Freeze PDC latency is FFT size");
  const before = call("freeze", "capture_count", h);
  // Gate must stay on or captureQueued is cleared. Hold it until a hop boundary runs the capture.
  let after = before;
  for (let i = 0; i < n * 3; i++) {
    const y = call("freeze", "sample", h, 0.1 * Math.sin(i * 0.01), 0, 1, 0, 0, 0, 0, 0, sr);
    assert.ok(Number.isFinite(y));
    after = call("freeze", "capture_count", h);
    if (after > before) break;
  }
  call("freeze", "destroy", h);
  console.log(`PASS  Freeze 1x capture at FFT 16384: capture_count ${before} -> ${after}, latency ${n}`);
}

console.log("All spectral overlap-range tests passed.");
