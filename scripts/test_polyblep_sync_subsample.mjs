// PolyBLEP follower Reset driven by another oscillator: sub-sample sync check.
// Runs the real combined wasm headless; no browser.
//
//   node scripts/test_polyblep_sync_subsample.mjs [combined.wasm] [baseline_combined.wasm]
//
// docs/SYNC_RESET_SUBSAMPLE_PLAN.md "Testing": clean sync puts energy only on
// harmonics of the DRIVER's pitch; timing jitter (and aliasing of the follower's
// reset jump) puts energy between them. This prints the energy between driver
// harmonics (dB below total) for a naive driver, an antialiased PolyBLEP driver
// and a DSF driver, at a whole-sample driver period and at non-integer ones.
// With a baseline wasm it also checks what must stay bit-identical.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wasmPath = process.argv[2] || path.join(root, "native_modules", "combined", "soemdsp_combined.wasm");
const baselinePath = process.argv[3] || "";

async function load(p) {
  const mod = await WebAssembly.compile(fs.readFileSync(p));
  const imports = {};
  for (const i of WebAssembly.Module.imports(mod)) {
    imports[i.module] ??= {};
    imports[i.module][i.name] = i.kind === "function" ? () => 0 : undefined;
  }
  return (await WebAssembly.instantiate(mod, imports)).exports;
}

const SR = 44100;
const POLYBLEP = 1, DSF = 46, BIAS = 12;
const P_FREQ = 10, P_WAVE = 11, P_AMP = 12, P_LFO_STYLE = 56, P_OFFSET = 71;
const PORT_MONO = 0, PORT_RESET = 19;
const SAW = 1, SQUARE = 3, SINE = 5;
const N = 1 << 16, WARM = 4096;

let failures = 0;
function check(ok, message) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${message}`);
  if (!ok) failures += 1;
}

// driver: { type, freq, wave, aa, unipolar } (node 1) -> follower Reset (node 2).
// unipolar: driver at Amplitude 0.5 plus a Bias of 0.5 (node 3), so Reset sees 0..1.
function render(ex, { driver, follower, frames = WARM + N, blk = 128, wired = true }) {
  const h = ex.soemdsp_graph_create();
  ex.soemdsp_graph_set_sample_rate(h, SR);
  const setNow = (node, k, v) => {
    ex.soemdsp_graph_set_smooth_type(h, node, k, 3);
    ex.soemdsp_graph_set_smooth_time(h, node, k, 0);
    ex.soemdsp_graph_set_param(h, node, k, v);
  };
  if (driver) {
    ex.soemdsp_graph_add_node(h, 1, driver.type);
    setNow(1, P_FREQ, driver.freq);
    if (driver.type === POLYBLEP) {
      setNow(1, P_WAVE, driver.wave ?? SQUARE);
      setNow(1, P_LFO_STYLE, driver.aa ? 1 : 0);
      if (driver.unipolar) setNow(1, P_AMP, 0.5);
    }
    if (driver.unipolar) {
      ex.soemdsp_graph_add_node(h, 3, BIAS);
      setNow(3, P_OFFSET, 0.5);
    }
  }
  ex.soemdsp_graph_add_node(h, 2, POLYBLEP);
  setNow(2, P_FREQ, follower.freq);
  setNow(2, P_WAVE, follower.wave);
  setNow(2, P_LFO_STYLE, follower.aa === false ? 0 : 1);
  if (driver && wired) ex.soemdsp_graph_connect(h, 1, PORT_MONO, 2, PORT_RESET);
  if (driver && wired && driver.unipolar) ex.soemdsp_graph_connect(h, 3, PORT_MONO, 2, PORT_RESET);
  ex.soemdsp_graph_compile(h);
  const out = new Float64Array(frames);
  for (let f = 0; f < frames; f += blk) {
    const n = Math.min(blk, frames - f);
    ex.soemdsp_graph_process_block(h, n);
    const q = ex.soemdsp_graph_node_port_ptr(h, 2, PORT_MONO) / 8;
    out.set(new Float64Array(ex.memory.buffer).subarray(q, q + n), f);
  }
  ex.soemdsp_graph_destroy(h);
  return out;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// Energy between harmonics of f0 (Blackman-Harris, +-6 bins kept per harmonic).
function betweenHarmonicsDb(sig, f0) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const t = 2 * Math.PI * i / (N - 1);
    const w = 0.35875 - 0.48829 * Math.cos(t) + 0.14128 * Math.cos(2 * t) - 0.01168 * Math.cos(3 * t);
    re[i] = sig[WARM + i] * w;
  }
  fft(re, im);
  const binHz = SR / N, keep = 6;
  let total = 0, between = 0;
  for (let b = 1; b < N / 2; b++) {
    const p = re[b] * re[b] + im[b] * im[b];
    total += p;
    const k = Math.round((b * binHz) / f0);
    if (Math.abs(b - (k * f0) / binHz) > keep) between += p;
  }
  return 10 * Math.log10(between / total + 1e-30);
}

const sameBits = (a, b) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

const x = await load(wasmPath);
const base = baselinePath ? await load(baselinePath) : null;

const drivers = [
  ["naive square -1..1", (f) => ({ type: POLYBLEP, freq: f, wave: SQUARE, aa: false })],
  ["PolyBLEP square -1..1", (f) => ({ type: POLYBLEP, freq: f, wave: SQUARE, aa: true })],
  ["naive square 0..1", (f) => ({ type: POLYBLEP, freq: f, wave: SQUARE, aa: false, unipolar: true })],
  ["PolyBLEP square 0..1", (f) => ({ type: POLYBLEP, freq: f, wave: SQUARE, aa: true, unipolar: true })],
  ["DSF (defaults)", (f) => ({ type: DSF, freq: f })],
];
const pitches = [
  ["4410 Hz (10 samples)", 4410],
  ["4411 Hz (9.998 samples)", 4411],
  ["10.3-sample period", SR / 10.3],
  ["1234.5 Hz (35.72 samples)", 1234.5],
];
const followers = [["saw", SAW, 2.37], ["sine", SINE, 2.37]];

console.log("Energy between driver harmonics, dB re total (lower = cleaner sync)");
const rows = [];
for (const [fname, fwave, ratio] of followers) {
  for (const [pname, f0] of pitches) {
    const cells = [];
    for (const [dname, mk] of drivers) {
      const now = betweenHarmonicsDb(render(x, { driver: mk(f0), follower: { freq: f0 * ratio, wave: fwave } }), f0);
      let cell = `${dname}: ${now.toFixed(1)}`;
      if (base) {
        const was = betweenHarmonicsDb(render(base, { driver: mk(f0), follower: { freq: f0 * ratio, wave: fwave } }), f0);
        cell += ` (was ${was.toFixed(1)})`;
        rows.push({ fname, pname, dname, now, was });
      }
      cells.push(cell);
    }
    console.log(`  follower ${fname} x${ratio}, driver ${pname}:\n    ${cells.join("\n    ")}`);
  }
}

if (base) {
  // Unchanged: no Reset cable (block path), and a Reset cable that never fires.
  let same = 0, cases = 0;
  for (const [f, w] of [[100, SAW], [440, SQUARE], [1234.5, 0], [5000, SINE], [7000, 7]]) {
    for (const aa of [true, false]) {
      cases += 1;
      const p = { follower: { freq: f, wave: w, aa } };
      if (sameBits(render(x, p), render(base, p))) same += 1;
      cases += 1;
      const q = { driver: { type: BIAS, freq: 0 }, follower: { freq: f, wave: w, aa } };
      if (sameBits(render(x, q), render(base, q))) same += 1;
    }
  }
  check(same === cases, `PolyBLEP with no Reset hits is bit-identical to baseline (${same}/${cases})`);
  // A non-integer-period antialiased 0..1 driver must sync cleaner than before.
  const aaRows = rows.filter((r) => r.dname === "PolyBLEP square 0..1" && r.fname === "sine" && r.pname !== "4410 Hz (10 samples)");
  check(aaRows.every((r) => r.now < r.was - 3), "antialiased 0..1 driver, sine follower: between-harmonic energy drops by > 3 dB at every non-integer period");
  // Nothing else gets dirtier.
  const worse = rows.filter((r) => r.now > r.was + 1.5);
  check(worse.length === 0, `no driver gets > 1.5 dB dirtier${worse.length ? ": " + worse.map((r) => `${r.fname}/${r.pname}/${r.dname}`).join(", ") : ""}`);
}
process.exit(failures ? 1 : 0);