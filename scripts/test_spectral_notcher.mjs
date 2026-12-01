// Spectral Notcher (docs/handoffs/ready/SPECTRAL-NOTCHER-1.md): spacing laws per
// mode while Sweep moves, Depth 1 = true zeros, endless Drift +-1 (20 s each) with
// no wrap jumps, Inharmonic never equals Harmonic, f0 (estimate, ƒ, Pitch, Frequency
// priority), Count morph, non-finite safety and graph routing / param ids.
// Runs the real combined wasm headless.   node scripts/test_spectral_notcher.mjs
import fs from "node:fs";
const x = (await WebAssembly.instantiate(fs.readFileSync(new URL("../native_modules/combined/soemdsp_combined.wasm", import.meta.url)),
  { env: { emo_process_block() {} } })).instance.exports;
const SR = 48000, HOP = 512, SIZE = 2048;
let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) failures += 1; };
const P = "soemdsp_spectral_notcher_";
const SLOTS = x[P + "notch_slots"]();
const D = { mode: 0, stretch: 0.5, base: 100, perOct: 3, offset: 100, spacing: 200, sweep: 0, count: 8, width: 4, depth: 1, shape: 0.5, invert: -1,
  spread: 0, drift: 0, glide: 0, stereo: 0, env: 0, edge: 0, sc: 0, dc: 0, wc: 0, tc: 0, drc: 0 };
function make(o = {}) {
  const s = { ...D, ...o }, h = x[P + "create"]();
  const apply = (q = {}) => {
    Object.assign(s, q);
    x[P + "set_spacing"](h, s.mode, s.stretch, s.base, s.perOct, s.offset, s.spacing);
    x[P + "set_notches"](h, s.sweep, s.count, s.width, s.depth, s.shape, s.invert);
    x[P + "set_motion"](h, s.spread, s.drift, s.glide, s.stereo, s.env, s.edge);
    x[P + "set_curves"](h, s.sc, s.dc, s.wc, s.tc, s.drc);
  };
  apply();
  const view = (fn, n) => Float64Array.from(new Float64Array(x.memory.buffer, x[P + fn](h), n));
  return { h, s, apply, hz: () => view("notch_hz", SLOTS), w: () => view("notch_weight", SLOTS), gain: () => view("display_gain", x[P + "display_bins"](h)),
    tick: (l, r = l, pitch = 0, mix = 1, fHz = 0, freqHz = 0, flags = 0) => x[P + "sample"](h, l, r, pitch, mix, SR, fHz, freqHz, flags), right: () => x[P + "right"](h),
    f0: () => x[P + "f0"](h), done: () => x[P + "destroy"](h) };
}
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function expected(s, f0) {
  const n = Math.ceil(s.count), span = n + 1, out = [];
  for (let i = 0; i <= n; i++) {
    const v = (i + s.sweep + 1) / span, q = (v - Math.floor(v)) * span - 1;
    let w = q < 0 ? smooth(q + 1) : q > n - 1 ? smooth(n - q) : 1;
    const e = (s.stretch < 0 ? -1 : 1) * (0.05 + 0.75 * Math.abs(s.stretch));
    const hz = [f0 * (1 + q), 1 + q > 0 ? f0 * Math.pow(1 + q, 1 + e) : 0, s.base * 2 ** (q / s.perOct), s.offset + q * s.spacing][s.mode];
    out.push({ hz, w: w * s.depth });
  }
  return out;
}
const hops = (nm, k, fn) => { for (let i = 0; i < k * HOP; i++) fn(i); };

// 1. Spacing law per mode while Sweep moves (Pitch input 220 Hz for the tracked modes).
for (const mode of [0, 1, 2, 3]) {
  const m = make({ mode, count: 8 });
  let worst = 0;
  for (const sweep of [0, 0.13, 0.37, 0.5, 0.71, 0.96]) {
    m.apply({ sweep });
    for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 220);
    const hz = m.hz(), w = m.w(), ex = expected(m.s, 220);
    for (let i = 0; i < ex.length; i++) {
      if (ex[i].w < 1e-6) continue;
      worst = Math.max(worst, Math.abs(hz[i] - ex[i].hz) / Math.max(1, ex[i].hz), Math.abs(w[i] - ex[i].w));
    }
  }
  check(worst < 1e-4, `mode ${["Harmonic", "Inharmonic", "Octave", "Frequency"][mode]}: notch Hz + fade weights follow the law over a Sweep (worst err ${worst.toExponential(2)})`);
  m.done();
}

// 2. Depth 1 = true zeros; sine on a notch is removed.
{
  const m = make({ mode: 3, offset: 1000, spacing: 1000, count: 8, width: 8, shape: 0, depth: 1 });
  let inE = 0, outE = 0;
  for (let i = 0; i < SR; i++) {
    const v = 0.5 * Math.sin(2 * Math.PI * 1000 * i / SR);
    const y = m.tick(v, v);
    if (i > SR / 2) { inE += v * v; outE += y * y; }
  }
  const att = 10 * Math.log10(outE / inE), g = m.gain(), k = Math.round(1000 * SIZE / SR);
  const zeros = g.filter((d) => d <= -400).length;
  check(g[k] <= -400 && zeros > 20, `Depth 1 makes exact-zero bins (gain at 1 kHz bin ${g[k]} dB, ${zeros} zero bins)`);
  check(att < -45, `1 kHz sine on a Depth 1, Width 8 notch: ${att.toFixed(1)} dB (bins are exact zeros; the rest is Hann leakage)`);
  m.apply({ depth: 0.5 });
  for (let i = 0; i < 4 * HOP; i++) m.tick(0, 0);
  check(Math.abs(m.gain()[k] - 20 * Math.log10(0.5)) < 1e-6, `Depth 0.5 = -6.02 dB at the notch (${m.gain()[k].toFixed(3)} dB)`);
  m.apply({ invert: 0 });
  for (let i = 0; i < 4 * HOP; i++) m.tick(0, 0);
  check(m.gain().every((d) => Math.abs(d) < 1e-9), "Invert 0 = flat");
  m.apply({ invert: 1, depth: 1 });
  for (let i = 0; i < 4 * HOP; i++) m.tick(0, 0);
  const gi = m.gain();
  check(Math.abs(gi[k]) < 1e-9 && gi[k + 60] <= -400, "Invert +1 = peaks (notch bins pass, the rest zeroed)");
  m.done();
}

// 3. Drift +1 / -1 for 20 s (with Spread 0.5): wraps only where the weight is ~0, no clicks.
const d2 = (a, b, c) => Math.abs(a - 2 * b + c);
const sig = (i) => { let v = 0; for (let h = 1; h <= 12; h++) v += Math.sin(2 * Math.PI * 110 * h * i / SR + h) / h; return 0.2 * v; };
// Click detector: max |second difference|. The input has nothing above 1.3 kHz, so a
// wrap step would show up as a second difference far above the input's own.
let staticJump = 0;
for (let i = 2; i < 4 * SR; i++) staticJump = Math.max(staticJump, d2(sig(i), sig(i - 1), sig(i - 2)));
for (const drift of [1, -1]) {
  for (const mode of [0, 1, 2, 3]) {
    const m = make({ mode, count: 8, drift, spread: 0.5, shape: 0.5 });
    let prevHz = m.hz(), prevW = m.w(), badWrap = 0, wraps = 0, maxJump = 0, p1 = 0, p2 = 0;
    const audio = mode === 0;
    for (let i = 0; i < 20 * SR; i++) {
      const v = audio ? sig(i) : 0;
      const y = m.tick(v, v, 110);
      if (audio) { if (i > SIZE * 2) maxJump = Math.max(maxJump, d2(y, p1, p2)); p2 = p1; p1 = y; }
      if (i % HOP === HOP - 1) {
        const hz = m.hz(), w = m.w();
        for (let k = 0; k < SLOTS; k++) {
          const a = prevHz[k], b = hz[k];
          const step = mode === 2 ? Math.abs(Math.log2(Math.max(b, 1e-9) / Math.max(a, 1e-9))) * 3 : Math.abs(b - a) / (mode === 3 ? 200 : 110 * (mode === 1 ? 2 : 1));
          if (a !== 0 && b !== 0 && step > 0.5) { wraps++; if (Math.max(prevW[k], w[k]) > 0.02) badWrap++; }
        }
        prevHz = hz; prevW = w;
      }
    }
    check(wraps > 10 && badWrap === 0, `Drift ${drift > 0 ? "+1" : "-1"} ${["Harmonic", "Inharmonic", "Octave", "Frequency"][mode]} 20 s: ${wraps} wraps, ${badWrap} audible (weight > 0.02)`);
    if (audio) check(maxJump < 1.5 * staticJump, `Drift ${drift > 0 ? "+1" : "-1"} output: max 2nd difference ${maxJump.toFixed(5)} vs the input's ${staticJump.toFixed(5)} (no wrap clicks)`);
    m.done();
  }
}

// 4. Inharmonic with Stretch ~0 never equals Harmonic.
{
  const a = make({ mode: 0, count: 8, sweep: 0.25 }), b = make({ mode: 1, stretch: 0, count: 8, sweep: 0.25 }), c = make({ mode: 1, stretch: -0.0001, count: 8, sweep: 0.25 });
  for (let i = 0; i < 2 * HOP; i++) { a.tick(0, 0, 220); b.tick(0, 0, 220); c.tick(0, 0, 220); }
  const ha = a.hz(), hb = b.hz(), hc = c.hz();
  const rel = (p, q) => Math.max(...[3, 4, 5].map((k) => Math.abs(p[k] - q[k]) / p[k]));
  check(rel(ha, hb) > 0.05 && rel(ha, hc) > 0.05, `Inharmonic Stretch 0 / -0.0001 differ from Harmonic by ${(100 * rel(ha, hb)).toFixed(1)}% / ${(100 * rel(ha, hc)).toFixed(1)}% at the 4th-6th notch`);
  a.done(); b.done(); c.done();
}

// 5. f0: estimate on a 220 Hz saw-like tone, exact with the Pitch input, Glide smooths.
{
  const m = make({ mode: 0 });
  for (let i = 0; i < SR; i++) { let v = 0; for (let h = 1; h <= 20; h++) v += Math.sin(2 * Math.PI * 220 * h * i / SR) / h; m.tick(0.3 * v, 0.3 * v, 0); }
  check(Math.abs(m.f0() / 220 - 1) < 0.02, `f0 estimate on a 220 Hz saw: ${m.f0().toFixed(2)} Hz`);
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 330);
  check(Math.abs(m.f0() - 330) < 1e-9, `Pitch input: f0 = ${m.f0()} Hz`);
  m.apply({ glide: 1 });
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 660);
  check(m.f0() > 330 && m.f0() < 600, `Glide 1 moves f0 smoothly toward 660 (${m.f0().toFixed(1)} Hz after 21 ms)`);
  m.done();
}

// 5b. ƒ (Hz) wins over Pitch (MIDI note, A4=69=440 Hz); Frequency mode; Track estimates.
{
  const m = make({ mode: 0 });
  // Pitch flag: MIDI 69 -> 440 Hz, exact
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 69, 1, 0, 0, 2);
  check(Math.abs(m.f0() - 440) < 1e-9, `Pitch MIDI 69: f0 = ${m.f0()} Hz (440)`);
  // Both patched: ƒ 330 Hz wins over Pitch 69
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 69, 1, 330, 100, 3);
  check(Math.abs(m.f0() - 330) < 1e-9, `ƒ wins over Pitch: f0 = ${m.f0()} Hz`);
  // Pitch wins over Frequency mode
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 57, 1, 0, 100, 6);
  const hz57 = 440 * 2 ** ((57 - 69) / 12);
  check(Math.abs(m.f0() / hz57 - 1) < 1e-9, `Pitch wins over Frequency: f0 = ${m.f0().toFixed(4)} Hz`);
  // Frequency mode, nothing patched
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 0, 1, 0, 100, 4);
  check(Math.abs(m.f0() - 100) < 1e-9, `Frequency mode: f0 = ${m.f0()} Hz`);
  // ƒ including when Frequency and Pitch are also set
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0, 69, 1, 550, 100, 7);
  check(Math.abs(m.f0() - 550) < 1e-9, `ƒ wins when all three are set: f0 = ${m.f0()} Hz`);
  // Track, nothing patched: still estimates (bit-identical path)
  const e = make({ mode: 0 });
  for (let i = 0; i < SR; i++) { let v = 0; for (let h = 1; h <= 20; h++) v += Math.sin(2 * Math.PI * 220 * h * i / SR) / h; e.tick(0.3 * v, 0.3 * v, 0, 1, 0, 100, 0); }
  check(Math.abs(e.f0() / 220 - 1) < 0.02, `Track, unpatched: still estimates (${e.f0().toFixed(2)} Hz), Frequency knob ignored`);
  e.done();
  m.done();
}

// 6. Count morph, stereo offset, curves sanity.
{
  const m = make({ mode: 3, offset: 100, spacing: 200, count: 6.25, sweep: 0 });
  for (let i = 0; i < 2 * HOP; i++) m.tick(0, 0);
  const w = m.w();
  check(Math.abs(w[6] - 0.25) < 1e-9 && Math.abs(w[5] - 1) < 1e-9 && w[7] < 1e-9, `Count 6.25: six full notches, the 7th at weight ${w[6].toFixed(3)}`);
  m.apply({ stereo: 1, count: 8 });
  let dl = 0;
  let seed = 1;
  for (let i = 0; i < 8 * HOP; i++) { seed = (seed * 1103515245 + 12345) >>> 0; const v = (seed / 4294967296 - 0.5) * 0.5; const l = m.tick(v, v); dl = Math.max(dl, Math.abs(l - m.right())); }
  check(dl > 1e-3, "Stereo offset: L and R notches differ");
  m.done();
}

// 7. Non-finite input resets and recovers.
{
  const m = make();
  for (let i = 0; i < SIZE; i++) m.tick(0.1, 0.1);
  const y = m.tick(NaN, 0);
  let ok = y === 0;
  for (let i = 0; i < 3 * SIZE; i++) { const v = m.tick(Math.sin(i * 0.1) * 0.2, 0); if (!Number.isFinite(v)) ok = false; }
  check(ok, "NaN input -> 0, then finite output again");
  m.done();
}

// 8. Graph: type 297 routes stereo, maps param ids, matches the native module.
{
  const N = 128, g = x.soemdsp_graph_create(), ref = make({ mode: 1, stretch: -0.3, count: 5.5, width: 6, depth: 0.8, shape: 0.2, invert: -0.7, sweep: 0.4, spread: 0.3, drift: 0.2, edge: 0.4, sc: 0.3, dc: -0.2, wc: 0.5, tc: 0.1, drc: -0.4, stereo: 0.25, env: 0.3, glide: 0.2 });
  x.soemdsp_graph_set_sample_rate(g, SR);
  for (const [id, kind] of [[1, 132], [2, 297], [3, 6]]) x.soemdsp_graph_add_node(g, id, kind);
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 1, p, 2, p); x.soemdsp_graph_connect(g, 2, p, 3, p); }
  const ids = [[21, 1], [13, -0.3], [10, 100], [22, 3], [59, 100], [60, 200], [14, 0.4], [30, 5.5], [31, 6], [42, 0.8], [20, 0.2], [50, -0.7],
    [47, 0.3], [57, 0.2], [40, 1], [80, 0.3], [81, -0.2], [82, 0.5], [83, 0.1], [91, -0.4], [41, 0.4], [55, 0.2], [62, 0.25], [92, 0.3]];
  for (const [id, v] of ids) x.soemdsp_graph_set_param(g, 2, id, v);
  x.soemdsp_graph_snap_controls(g);
  check(x.soemdsp_graph_compile(g) === 0 && x.soemdsp_graph_type_uses_pool(297) === 1, "graph compiles with a pooled Spectral Notcher");
  const buf = (id, p) => new Float64Array(x.memory.buffer, x.soemdsp_graph_node_port_ptr(g, id, p), N);
  let worst = 0, energy = 0;
  for (let b = 0; b < 200; b++) {
    const L = buf(1, 1), R = buf(1, 2);
    for (let i = 0; i < N; i++) { L[i] = sig(b * N + i); R[i] = 0.7 * sig(b * N + i + 7); }
    const l = L.slice(), r = R.slice();
    x.soemdsp_graph_process_block(g, N);
    const ol = buf(2, 1).slice(), or = buf(2, 2).slice();
    for (let i = 0; i < N; i++) {
      const el = ref.tick(l[i], r[i], 0, 1), er = ref.right();
      worst = Math.max(worst, Math.abs(ol[i] - el), Math.abs(or[i] - er));
      energy += ol[i] * ol[i];
    }
  }
  check(worst < 1e-9 && energy > 1, `graph output = native module with the same params (max diff ${worst.toExponential(2)})`);
  const t0 = performance.now();
  for (let b = 0; b < 375; b++) x.soemdsp_graph_process_block(g, N);
  console.log(`      CPU: ${(performance.now() - t0).toFixed(1)} ms for 1 s of stereo audio (count 5.5)`);
  ref.done(); x.soemdsp_graph_destroy(g);
}
console.log(failures ? `${failures} FAILED` : "All Spectral Notcher tests passed.");
process.exit(failures ? 1 : 0);