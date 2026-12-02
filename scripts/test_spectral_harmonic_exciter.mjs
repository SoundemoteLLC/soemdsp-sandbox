// Spectral Harmonic Exciter (docs/handoffs/ready/SPECTRAL-EXCITER-1.md): 48-peak cap, Nyquist drop, Count fade
// (integer + fractional), F patched = k·f0 with no peak search (and the Inharmonic law), per-peak when F is free,
// Locked and Free phase, latency = FFT Size and Mix alignment, a chain member adds no delay, graph routing / param
// ids and the Harmonics L/R ports. Runs the real combined wasm headless.   node scripts/test_spectral_harmonic_exciter.mjs
import fs from "node:fs";
const x = (await WebAssembly.instantiate(fs.readFileSync(new URL("../native_modules/combined/soemdsp_combined.wasm", import.meta.url)),
  { env: { emo_process_block() {} } })).instance.exports;
const SR = 48000, SIZE = 2048, BIN = SR / SIZE;
let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) failures += 1; };
const P = "soemdsp_spectral_harmonic_exciter_";
const D = { drive: 1, tilt: 0, oddEven: 0, count: 4, spacing: 0, stretch: 0.2, phase: 0, lo: 0, hi: 20000, thr: -60, size: 2048, overlap: 4, stereo: 0 };
function make(o = {}) {
  const s = { ...D, ...o }, h = x[P + "create"]();
  const apply = (q = {}) => {
    Object.assign(s, q);
    x[P + "set_fft_size"](h, s.size); x[P + "set_overlap"](h, s.overlap);
    x[P + "set_harmonics"](h, s.drive, s.tilt, s.oddEven, s.count, s.stereo);
    x[P + "set_source"](h, s.spacing, s.stretch, s.phase, s.lo, s.hi, s.thr);
  };
  apply();
  const view = (fn, n) => Float64Array.from(new Float64Array(x.memory.buffer, x[P + fn](h), n));
  return { h, s, apply,
    tick: (l, r = l, mix = 1, fHz = 0, flags = 0) => x[P + "sample"](h, l, r, mix, SR, fHz, flags),
    right: () => x[P + "right"](h), harm: () => x[P + "harmonics"](h), harmR: () => x[P + "harmonics_right"](h),
    partials: () => { const n = x[P + "partial_count"](h); const hz = view("partial_hz", n), db = view("partial_db", n); return [...hz].map((f, i) => ({ hz: f, db: db[i] })); },
    sources: () => [...view("source_hz", x[P + "source_count"](h))],
    done: () => x[P + "destroy"](h) };
}
const sine = (f, a = 0.3) => (i) => a * Math.sin(2 * Math.PI * f * i / SR);
const run = (m, sig, n, fHz = 0, flags = 0, mix = 1) => { const y = [], hh = []; for (let i = 0; i < n; i++) { y.push(m.tick(sig(i), sig(i), mix, fHz, flags)); hh.push(m.harm()); } return { y, h: hh }; };
const amp = (buf, f, from) => { let re = 0, im = 0, n = 0; for (let i = from; i < buf.length; i++, n++) { re += buf[i] * Math.cos(2 * Math.PI * f * i / SR); im += buf[i] * Math.sin(2 * Math.PI * f * i / SR); } return 2 * Math.hypot(re, im) / n; };
const rms = (buf, from) => { let e = 0; for (let i = from; i < buf.length; i++) e += buf[i] * buf[i]; return Math.sqrt(e / (buf.length - from)); };

// 1. Peak cap: 60 bin-centred sines, louder with index; the 48 loudest are kept.
{
  const freqs = Array.from({ length: 60 }, (_, i) => (13 + 6 * i) * BIN), amps = freqs.map((_, i) => 0.01 + 0.001 * i);
  const m = make({ thr: -55, count: 1 });
  run(m, (i) => freqs.reduce((a, f, j) => a + amps[j] * Math.sin(2 * Math.PI * f * i / SR), 0), 4 * SIZE);
  const src = m.sources().sort((a, b) => a - b);
  check(src.length === 48, `peak finder keeps at most 48 peaks (${src.length} from 60)`);
  check(src.length && Math.abs(src[0] - freqs[12]) < 1 && Math.abs(src[47] - freqs[59]) < 1, `the 48 kept are the loudest (lowest kept ${src[0]?.toFixed(1)} Hz = sine #13 ${freqs[12].toFixed(1)} Hz)`);
  m.done();
}

// 2. Per peak when F is free: two sines, partials only at k·f of each (no intermodulation), Threshold and Focus gate.
{
  const m = make({ count: 3 });
  run(m, (i) => sine(440)(i) + sine(650, 0.2)(i), 4 * SIZE);
  const src = m.sources().sort((a, b) => a - b), ps = m.partials();
  check(src.length === 2 && Math.abs(src[0] - 440) < 0.05 && Math.abs(src[1] - 650) < 0.05, `F free: one source per peak (${src.map((v) => v.toFixed(2)).join(", ")} Hz)`);
  const want = [440, 650].flatMap((f) => [2, 3, 4].map((k) => k * f)).sort((a, b) => a - b), got = ps.map((p) => p.hz).sort((a, b) => a - b);
  check(got.length === 6 && want.every((w, i) => Math.abs(got[i] - w) < 0.005 * w), `partials at 2,3,4 x each peak only (${got.map((v) => v.toFixed(0)).join(" ")})`);
  m.apply({ thr: -15 }); run(m, (i) => sine(440)(i) + sine(650, 0.2)(i), 2 * SIZE);
  check(m.sources().length === 1, `Threshold -15 dB drops the -17 dB peak, keeps the -13.5 dB one (${m.sources().length} source)`);
  m.apply({ thr: -60, lo: 500, hi: 20000 }); run(m, (i) => sine(440)(i) + sine(650, 0.2)(i), 2 * SIZE);
  const s2 = m.sources();
  check(s2.length === 1 && Math.abs(s2[0] - 650) < 2, `Focus Lo 500 Hz keeps only the 650 Hz peak`);
  m.done();
}

// 3. F patched: one source at exactly f0, no peak search, Threshold ignored; 0 Hz adds nothing; Inharmonic law.
{
  const m = make({ count: 4, thr: 0 });
  run(m, (i) => sine(300)(i) + sine(1000)(i), 3 * SIZE, 300, 1);
  const src = m.sources(), ps = m.partials();
  check(src.length === 1 && src[0] === 300, `F patched: the one source is f0 (${src.join(", ")} Hz, peak search skipped, Threshold 0 dB ignored)`);
  check(ps.length === 4 && ps.every((p, j) => Math.abs(p.hz - (j + 2) * 300) < 1e-9), `F patched Harmonic: partials = k x f0 exactly (${ps.map((p) => p.hz).join(" ")})`);
  m.apply({ spacing: 1, stretch: 0.4 }); run(m, (i) => sine(300)(i), SIZE, 300, 1);
  const rel = (ps, e) => Math.max(...ps.map((p, j) => Math.abs(p.hz / (300 * Math.pow(j + 2, 1 + e)) - 1)));
  const inh = m.partials();
  check(inh.length === 4 && rel(inh, 0.4) < 1e-6, `Inharmonic +0.4: f0·k^(1+0.4) (${inh.map((p) => p.hz.toFixed(1)).join(" ")}, rel err ${rel(inh, 0.4).toExponential(1)})`);
  m.apply({ stretch: -0.4 }); run(m, (i) => sine(300)(i), SIZE, 300, 1);
  check(m.partials().length === 4 && rel(m.partials(), -0.4) < 1e-6, `Inharmonic -0.4: f0·k^(1-0.4) (rel err ${rel(m.partials(), -0.4).toExponential(1)}; never equals Harmonic)`);
  m.apply({ stretch: 0 }); run(m, (i) => sine(300)(i), SIZE, 300, 1);
  check(m.partials().length === 4 && rel(m.partials(), 0) < 1e-6, "Inharmonic Stretch 0 is exactly harmonic (k·f0)");
  m.apply({ stretch: 2 }); run(m, (i) => sine(300)(i), SIZE, 300, 1);
  const wide = m.partials();
  check(wide.length === 3 && rel(wide, 2) < 1e-6 && wide.every((p, i) => i === 0 || p.hz > wide[i - 1].hz),
    `Inharmonic +2: f0·k^3, ordered, Nyquist-dropped (${wide.map((p) => p.hz.toFixed(1)).join(" ")})`);
  m.apply({ stretch: -1, count: 4, drive: 1 }); const rInh = run(m, sine(300), 8 * SIZE, 300, 1);
  const pInh = m.partials();
  check(pInh.length === 4 && pInh.every((p) => Math.abs(p.hz - 300) < 1e-6), `Inharmonic Stretch -1: all ${pInh.length} partials land on the source (${pInh.map((p) => p.hz.toFixed(2)).join(" ")} Hz)`);
  const aInh = amp(rInh.h, 300, 4 * SIZE);
  check(Number.isFinite(aInh) && aInh > 0.05, `Inharmonic Stretch -1 adds energy at the source frequency (${(20 * Math.log10(aInh / 0.3)).toFixed(2)} dB re source on Harmonics L)`);
  m.apply({ spacing: 0 }); run(m, (i) => sine(300)(i), SIZE, 0, 1);
  check(m.sources().length === 0 && m.partials().length === 0, "F patched at 0 Hz adds nothing");
  m.done();
}

// 3b. Octave spacing: f*(2^(1+e))^n for n=1,2,... ; Stretch 0 = exact octaves; Odd/Even ignored; Count fade; Nyquist drop.
{
  const m = make({ count: 4, spacing: 2, stretch: 0, thr: 0 });
  const orel = (ps, e) => Math.max(...ps.map((p, j) => Math.abs(p.hz / (300 * Math.pow(2, (1 + e) * (j + 1))) - 1)));
  run(m, sine(300), 3 * SIZE, 300, 1);
  const oct = m.partials();
  check(oct.length === 4 && orel(oct, 0) < 1e-9 && oct.every((p, j) => Math.abs(p.hz - 300 * (2 ** (j + 1))) < 1e-6),
    `Octave Stretch 0: f0 x 2,4,8,16 (${oct.map((p) => p.hz.toFixed(0)).join(" ")})`);
  m.apply({ stretch: 0.2 }); run(m, sine(300), SIZE, 300, 1);
  check(m.partials().length === 4 && orel(m.partials(), 0.2) < 1e-5, `Octave +0.2: f0 x (2^1.2)^n (rel err ${orel(m.partials(), 0.2).toExponential(1)})`);
  m.apply({ stretch: -1, count: 4, drive: 1 }); const rOct = run(m, sine(300), 8 * SIZE, 300, 1);
  const pOct = m.partials();
  check(pOct.length === 4 && pOct.every((p) => Math.abs(p.hz - 300) < 1e-6), `Octave Stretch -1: all ${pOct.length} partials land on the source (${pOct.map((p) => p.hz.toFixed(2)).join(" ")} Hz)`);
  const aOct = amp(rOct.h, 300, 4 * SIZE);
  check(Number.isFinite(aOct) && aOct > 0.05, `Octave Stretch -1 adds energy at the source frequency (${(20 * Math.log10(aOct / 0.3)).toFixed(2)} dB re source on Harmonics L)`);
  const at = (q) => { m.apply(q); run(m, sine(300), 2 * SIZE, 300, 1); return m.partials(); };
  const c3 = at({ spacing: 2, stretch: 0, count: 3, oddEven: 0, tilt: 0, drive: 1 });
  const c25 = at({ count: 2.5 });
  check(c25.length === 3 && Math.abs(c25[2].db - (c3[2].db + 20 * Math.log10(0.5))) < 1e-6 && Math.abs(c25[1].db - c3[1].db) < 1e-9,
    `Octave Count 2.5: newest octave partial at -6.02 dB, the others unchanged`);
  const ev = at({ count: 3, oddEven: 1 }), od = at({ oddEven: -1 }), fl = at({ oddEven: 0 });
  check(ev.length === 3 && od.length === 3 && ev.every((p, i) => Math.abs(p.hz - fl[i].hz) < 1e-9 && Math.abs(p.db - fl[i].db) < 1e-9)
    && od.every((p, i) => Math.abs(p.db - fl[i].db) < 1e-9), "Octave ignores Odd/Even (even-only and odd-only match the centre)");
  m.apply({ count: 8, stretch: 0, oddEven: 0 }); run(m, sine(2000), 3 * SIZE, 2000, 1);
  const ny = m.partials().map((p) => p.hz);
  check(ny.length === 3 && ny[0] === 4000 && ny[2] === 16000, `Octave F 2 kHz: 4, 8, 16 kHz below Nyquist (${ny.join(" ")})`);
  m.apply({ spacing: 1, stretch: 0, count: 3 }); run(m, sine(300), SIZE, 300, 1);
  check(m.partials().every((p, j) => Math.abs(p.hz / ((j + 2) * 300) - 1) < 1e-6), "stored Spacing 1 is still Inharmonic (k x f0)");
  m.apply({ spacing: 0 }); run(m, sine(300), SIZE, 300, 1);
  check(m.partials().every((p, j) => Math.abs(p.hz - (j + 2) * 300) < 1e-9), "stored Spacing 0 is still Harmonic (k x f0)");
  m.done();
}
{ // Locked Octave, stretched: one continuous sine at f*(2^(1+e))
  const e = 0.2, m = make({ count: 1, spacing: 2, stretch: e });
  const r = run(m, sine(447.3), 12 * SIZE), fk = 447.3 * Math.pow(2, 1 + e), from = 4 * SIZE;
  check(amp(r.h, fk, from) / (rms(r.h, from) * Math.SQRT2) > 0.97, `Locked Octave Stretch +0.2: partial at ${fk.toFixed(1)} Hz is one continuous sine (purity ${(amp(r.h, fk, from) / (rms(r.h, from) * Math.SQRT2)).toFixed(3)})`);
  m.done();
}

// 3c. Stretch -3..+2: no special cases. 440 Hz Inharmonic and Octave stay finite and non-silent; below -1 runs toward 0 Hz.
for (const spacing of [1, 2]) for (const stretch of [-3, -2, -1, 0, 2]) {
  const law = spacing === 1 ? "Inharmonic" : "Octave";
  const m = make({ spacing, stretch, count: 4, drive: 1, phase: 0 });
  const tone = sine(440);
  let ok = true, energy = 0;
  for (let i = 0; i < 6 * SIZE; i++) {
    const y = m.tick(tone(i), tone(i), 1, 440, 1);
    if (![y, m.right(), m.harm(), m.harmR()].every(Number.isFinite)) ok = false;
    if (i >= 3 * SIZE) energy += m.harm() * m.harm() + m.harmR() * m.harmR();
  }
  const ps = m.partials();
  const hzOk = ps.length > 0 && ps.every((p) => Number.isFinite(p.hz) && p.hz > 0 && p.hz < SR / 2);
  check(ok && energy > 0.001 && hzOk, `${law} Stretch ${stretch} at 440 Hz: finite, non-silent (${ps.length} partials, energy ${energy.toExponential(2)})`);
  m.done();
}
{ // Locked Inharmonic / Octave at Stretch -2: one continuous sine (no NaN, phase stays continuous)
  for (const [spacing, law, fk] of [[1, "Inharmonic", 440 * Math.pow(2, -1)], [2, "Octave", 440 * Math.pow(2, -1)]]) {
    const m = make({ count: 1, spacing, stretch: -2, drive: 1, phase: 0 });
    const r = run(m, sine(440), 12 * SIZE, 440, 1), from = 4 * SIZE;
    const a = amp(r.h, fk, from), tot = rms(r.h, from) * Math.SQRT2;
    check(Number.isFinite(a) && tot > 0 && a / tot > 0.97, `Locked ${law} Stretch -2: partial at ${fk.toFixed(1)} Hz is one continuous sine (purity ${(a / tot).toFixed(3)})`);
    m.done();
  }
}

// 4. Nyquist drop.
{
  const m = make({ count: 8 });
  run(m, sine(5000), 3 * SIZE, 5000, 1);
  const hz = m.partials().map((p) => p.hz);
  check(hz.length === 3 && hz[2] === 20000, `F 5 kHz, Count 8: only 10, 15, 20 kHz below Nyquist (${hz.join(" ")})`);
  let ok = true; const r = run(m, sine(5000), 2 * SIZE, 5000, 1); for (const v of r.y) if (!Number.isFinite(v)) ok = false;
  check(ok, "output stays finite with partials at the band edge");
  m.done();
}

// 5. Count fade (integer and fractional), Tilt taper, Odd/Even.
{
  const m = make({ count: 3 });
  const at = (q) => { m.apply(q); run(m, sine(440), 2 * SIZE, 440, 1); return m.partials(); };
  const c3 = at({ count: 3 }), c2 = at({ count: 2 }), c25 = at({ count: 2.5 }), c21 = at({ count: 2.01 });
  check(c3.length === 3 && c2.length === 2 && Math.abs(c2[1].db - c3[1].db) < 1e-9, `integer Count: 2 partials at Count 2, the same levels as Count 3 (${c3.length}/${c2.length})`);
  check(c25.length === 3 && Math.abs(c25[2].db - (c3[2].db + 20 * Math.log10(0.5))) < 1e-6 && Math.abs(c25[1].db - c3[1].db) < 1e-9,
    `Count 2.5: newest partial at -6.02 dB (${(c25[2].db - c3[2].db).toFixed(3)} dB), the others unchanged`);
  check(c21.length === 3 && Math.abs(c21[2].db - (c3[2].db + 20 * Math.log10(0.01))) < 1e-6, `Count 2.01: newest partial at -40 dB`);
  const t0 = at({ count: 3, tilt: 0 }); const p = 1.25;
  check(Math.abs((t0[1].db - t0[0].db) - (-20 * p * Math.log10(1.5))) < 1e-9, `Tilt 0 taper (k/2)^-1.25: k3 re k2 ${(t0[1].db - t0[0].db).toFixed(3)} dB`);
  const tp = at({ tilt: 1 }), tn = at({ tilt: -1 });
  check(tp[2].db - tp[0].db > -3 && tn[2].db - tn[0].db < -15, `Tilt +1 near flat (${(tp[2].db - tp[0].db).toFixed(1)} dB at k4), Tilt -1 steep (${(tn[2].db - tn[0].db).toFixed(1)} dB)`);
  const ev = at({ tilt: 0, oddEven: 1, count: 4 }), od = at({ oddEven: -1 }), hf = at({ oddEven: 0.5 });
  check(ev.every((q) => Math.round(q.hz / 440) % 2 === 0) && od.every((q) => Math.round(q.hz / 440) % 2 === 1), `Odd/Even +1 = even partials only (${ev.map((q) => q.hz / 440).join(",")}), -1 = odd only (${od.map((q) => q.hz / 440).join(",")})`);
  const full = at({ oddEven: 0 });
  check(Math.abs((hf[1].db - full[1].db) - 20 * Math.log10(0.5)) < 1e-9 && Math.abs(hf[0].db - full[0].db) < 1e-9, "Odd/Even +0.5: odd partials at half level, even unchanged (continuous blend)");
  m.done();
}

// 6. Locked and Free: the added partials are a clean tone at the source level (Drive 1, k = 2 has gain 1), no source in them.
for (const [phase, nm] of [[0, "Locked"], [1, "Free"]]) for (const f of [440, 447.3]) {
  const m = make({ count: 1, phase });
  const r = run(m, sine(f), 12 * SIZE);
  const from = 4 * SIZE, a2 = amp(r.h, 2 * f, from), a1 = amp(r.h, f, from), tot = rms(r.h, from) * Math.SQRT2;
  check(Math.abs(20 * Math.log10(a2 / 0.3)) < 1 && a1 < 0.003 && a2 / tot > 0.97,
    `${nm} @ ${f} Hz: added partials = ${(2 * f).toFixed(1)} Hz at ${(20 * Math.log10(a2 / 0.3)).toFixed(2)} dB re source, purity ${(a2 / tot).toFixed(3)}, source left ${a1.toExponential(1)}`);
  check(Math.abs(amp(r.y, 2 * f, from) - a2) < 0.002 && amp(r.y, f, from) < 0.01, `${nm} @ ${f} Hz: Mix 1 = harmonics only (no source)`);
  m.done();
}
{ // Locked Inharmonic: phase-continuous (no wrap clicks) — the partial stays one clean sine.
  const m = make({ count: 1, spacing: 1, stretch: 0.3 });
  const r = run(m, sine(447.3), 12 * SIZE), fk = 447.3 * Math.pow(2, 1 + 0.3), from = 4 * SIZE;
  check(amp(r.h, fk, from) / (rms(r.h, from) * Math.SQRT2) > 0.97, `Locked Inharmonic: partial at ${fk.toFixed(1)} Hz is one continuous sine (purity ${(amp(r.h, fk, from) / (rms(r.h, from) * Math.SQRT2)).toFixed(3)})`);
  m.done();
}

// 7. Latency = FFT Size; Mix 0 = delayed dry, Mix 1 = harmonics only, Mix 0.5 = equal blend; Harmonics L/R ignore Mix.
for (const size of [512, 2048, 8192]) {
  const m = make({ size, drive: 0 });
  m.tick(0, 0, 0);
  check(x[P + "latency_for_handle"](m.h) === size, `latency_for_handle = FFT Size ${size}`);
  const sig = (i) => 0.4 * Math.sin(i * 0.031) + 0.2 * Math.sin(i * 0.17 + 1);
  let e0 = 0, eh = 0;
  const hist = [0];
  for (let i = 1; i < 4 * size + 3000; i++) {
    hist.push(sig(i));
    const y0 = m.tick(sig(i), sig(i), 0);
    if (i >= 2 * size) { e0 = Math.max(e0, Math.abs(y0 - hist[i - size])); eh = Math.max(eh, Math.abs(m.harm())); }
  }
  check(e0 < 1e-5 && eh === 0, `FFT ${size}: Mix 0 = input delayed ${size} samples (max err ${e0.toExponential(1)}), Harmonics L silent at Drive 0`);
  m.done();
}
{
  const m = make({ count: 1, drive: 1 }), f = 440, from = 4 * SIZE, n = 12 * SIZE;
  const hist = [], y0 = [], y5 = [], y1 = [], h0 = [], h5 = [], h1 = [];
  for (let i = 0; i < n; i++) {
    const v = sine(f)(i); hist.push(v);
    y0.push(m.tick(v, v, 0)); h0.push(m.harm());
  }
  const m5 = make({ count: 1, drive: 1 }), m1 = make({ count: 1, drive: 1 });
  for (let i = 0; i < n; i++) {
    const v = sine(f)(i);
    y5.push(m5.tick(v, v, 0.5)); h5.push(m5.harm());
    y1.push(m1.tick(v, v, 1)); h1.push(m1.harm());
  }
  let blend = 0, dry = 0, sameH = 0;
  for (let i = from; i < n; i++) {
    const d = hist[i - SIZE];
    dry = Math.max(dry, Math.abs(y0[i] - d));
    blend = Math.max(blend, Math.abs(y5[i] - 0.5 * (d + h5[i])));
    sameH = Math.max(sameH, Math.abs(h0[i] - h1[i]), Math.abs(h5[i] - h1[i]));
  }
  check(dry < 1e-5, `Mix 0 with Drive 1 = delayed dry (max err ${dry.toExponential(1)})`);
  check(Math.abs(amp(y1, 2 * f, from) - amp(h1, 2 * f, from)) < 0.002 && amp(y1, f, from) < 0.01, "Mix 1 = harmonics only (matches Harmonics L, no source)");
  check(blend < 1e-6, `Mix 0.5 = equal blend of delayed dry and harmonics (max err ${blend.toExponential(1)})`);
  check(sameH < 1e-12, "Harmonics L ignores Mix (identical at Mix 0, 0.5 and 1)");
  m.done(); m5.done(); m1.done();
}

// 8. Chain: Notcher (flat) -> Exciter at the same FFT Size: the exciter adds no delay and matches a standalone exciter.
const N = 128;
const sig = (i) => 0.3 * Math.sin(2 * Math.PI * 440 * i / SR) + 0.15 * Math.sin(2 * Math.PI * 1234 * i / SR + 0.5);
const exIds = (drive, count, mix, stereo = 0) => [[11, 2048], [32, 4], [21, 0], [13, 0.2], [54, 0], [42, drive], [20, 0.1], [50, -0.2], [30, count], [60, 0], [59, 20000], [31, -60], [40, mix], [1, stereo]];
{
  const g = x.soemdsp_graph_create();
  x.soemdsp_graph_set_sample_rate(g, SR);
  for (const [id, kind] of [[1, 132], [2, 297], [3, 299], [4, 6]]) x.soemdsp_graph_add_node(g, id, kind);
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 1, p, 2, p); x.soemdsp_graph_connect(g, 2, p, 3, p); x.soemdsp_graph_connect(g, 3, p, 4, p); }
  x.soemdsp_graph_set_param(g, 2, 50, 0); // Notcher Invert 0 = flat
  for (const [id, v] of exIds(0.8, 3, 1)) x.soemdsp_graph_set_param(g, 3, id, v);
  x.soemdsp_graph_snap_controls(g);
  check(x.soemdsp_graph_compile(g) === 0, "graph compiles: Notcher -> Exciter chain");
  const ref = make({ drive: 0.8, count: 3, tilt: 0.1, oddEven: -0.2 });
  const buf = (id, p) => new Float64Array(x.memory.buffer, x.soemdsp_graph_node_port_ptr(g, id, p), N);
  let worst = 0, energy = 0;
  for (let b = 0; b < 160; b++) {
    const L = buf(1, 1), R = buf(1, 2);
    for (let i = 0; i < N; i++) { L[i] = sig(b * N + i); R[i] = sig(b * N + i); }
    x.soemdsp_graph_process_block(g, N);
    const ol = buf(3, 1).slice();
    for (let i = 0; i < N; i++) { const e = ref.tick(sig(b * N + i), sig(b * N + i), 1); if (b * N + i > 3 * SIZE) { worst = Math.max(worst, Math.abs(ol[i] - e)); energy += ol[i] * ol[i]; } }
  }
  check(worst < 1e-4 && energy > 1, `chain member Mix 1 = standalone, same ${SIZE}-sample latency, no second FFT delay (max diff ${worst.toExponential(2)})`);
  ref.done(); x.soemdsp_graph_destroy(g);
}
{
  const g = x.soemdsp_graph_create();
  x.soemdsp_graph_set_sample_rate(g, SR);
  for (const [id, kind] of [[1, 132], [2, 297], [3, 299], [4, 6]]) x.soemdsp_graph_add_node(g, id, kind);
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 1, p, 2, p); x.soemdsp_graph_connect(g, 2, p, 3, p); x.soemdsp_graph_connect(g, 3, p, 4, p); }
  x.soemdsp_graph_set_param(g, 2, 50, 0);
  for (const [id, v] of exIds(0.8, 3, 0.5)) x.soemdsp_graph_set_param(g, 3, id, v);
  x.soemdsp_graph_snap_controls(g);
  x.soemdsp_graph_compile(g);
  const ref = make({ drive: 0.8, count: 3, tilt: 0.1, oddEven: -0.2 });
  const buf = (id, p) => new Float64Array(x.memory.buffer, x.soemdsp_graph_node_port_ptr(g, id, p), N);
  let worst = 0;
  for (let b = 0; b < 160; b++) {
    const L = buf(1, 1), R = buf(1, 2);
    for (let i = 0; i < N; i++) { L[i] = sig(b * N + i); R[i] = sig(b * N + i); }
    x.soemdsp_graph_process_block(g, N);
    const ol = buf(3, 1).slice();
    for (let i = 0; i < N; i++) { const e = ref.tick(sig(b * N + i), sig(b * N + i), 0.5); if (b * N + i > 3 * SIZE) worst = Math.max(worst, Math.abs(ol[i] - e)); }
  }
  check(worst < 1e-4, `chain member Mix 0.5 = standalone equal blend (max diff ${worst.toExponential(2)})`);
  ref.done(); x.soemdsp_graph_destroy(g);
}

// 9. Graph: type 299 alone, param ids, stereo routing, Harmonics L/R on Saw/Ramp = the native module.
{
  const g = x.soemdsp_graph_create(), ref = make({ drive: 1.3, count: 2.5, tilt: 0.1, oddEven: -0.2 });
  x.soemdsp_graph_set_sample_rate(g, SR);
  for (const [id, kind] of [[1, 132], [2, 299], [3, 6]]) x.soemdsp_graph_add_node(g, id, kind);
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 1, p, 2, p); x.soemdsp_graph_connect(g, 2, p, 3, p); }
  for (const [id, v] of exIds(1.3, 2.5, 1)) x.soemdsp_graph_set_param(g, 2, id, v);
  x.soemdsp_graph_snap_controls(g);
  check(x.soemdsp_graph_compile(g) === 0 && x.soemdsp_graph_type_uses_pool(299) === 1, "graph compiles with a pooled Spectral Harmonic Exciter (type 299)");
  const buf = (id, p) => new Float64Array(x.memory.buffer, x.soemdsp_graph_node_port_ptr(g, id, p), N);
  let worst = 0, worstHL = 0, worstHR = 0, energyLR = 0;
  for (let b = 0; b < 200; b++) {
    const L = buf(1, 1), R = buf(1, 2);
    for (let i = 0; i < N; i++) { L[i] = sig(b * N + i); R[i] = 0.7 * sig(b * N + i + 7); }
    const l = L.slice(), r = R.slice();
    x.soemdsp_graph_process_block(g, N);
    const ol = buf(2, 1).slice(), or = buf(2, 2).slice(), ohL = buf(2, 3).slice(), ohR = buf(2, 4).slice();
    for (let i = 0; i < N; i++) {
      const el = ref.tick(l[i], r[i], 1), er = ref.right(), ehl = ref.harm(), ehr = ref.harmR();
      worst = Math.max(worst, Math.abs(ol[i] - el), Math.abs(or[i] - er));
      worstHL = Math.max(worstHL, Math.abs(ohL[i] - ehl)); worstHR = Math.max(worstHR, Math.abs(ohR[i] - ehr));
      energyLR += (ohL[i] - ohR[i]) * (ohL[i] - ohR[i]);
    }
  }
  check(worst < 1e-9, `graph Left/Right = native module with the same params (max diff ${worst.toExponential(2)})`);
  check(worstHL < 1e-9 && worstHR < 1e-9 && energyLR > 0.01, `graph Harmonics L/R = native per-channel partials and differ on stereo input (max diff ${Math.max(worstHL, worstHR).toExponential(2)})`);
  const t0 = performance.now();
  for (let b = 0; b < 375; b++) x.soemdsp_graph_process_block(g, N);
  console.log(`      CPU: ${(performance.now() - t0).toFixed(1)} ms for 1 s of stereo audio (FFT 2048, 4x, 2 peaks, Count 2.5)`);
  ref.done(); x.soemdsp_graph_destroy(g);
}
// 9b. Stereo width: mid-preserving level pan. Mono in + Stereo 0 => L==R; Stereo 1 => L!=R on Mix and Harmonics.
{
  const n = 6 * SIZE, from = 3 * SIZE, tone = sine(440);
  const gather = (stereo) => {
    const m = make({ stereo, count: 4, stretch: 0, drive: 1 });
    const hL = [], hR = [], yL = [], yR = [];
    for (let i = 0; i < n; i++) {
      yL.push(m.tick(tone(i), tone(i), 1)); yR.push(m.right()); hL.push(m.harm()); hR.push(m.harmR());
    }
    m.done();
    return { hL: hL.slice(from), hR: hR.slice(from), yL: yL.slice(from), yR: yR.slice(from) };
  };
  const a = gather(0), b = gather(1);
  const maxd = (u, v) => { let d = 0; for (let i = 0; i < u.length; i++) d = Math.max(d, Math.abs(u[i] - v[i])); return d; };
  const energy = (u) => u.reduce((s, v) => s + v * v, 0);
  check(maxd(a.hL, a.hR) < 1e-15 && energy(a.hL) > 0.01, `mono in, Stereo 0: harmonics L == R (max |L-R| ${maxd(a.hL, a.hR).toExponential(2)})`);
  check(maxd(a.yL, a.yR) < 1e-15, `mono in, Stereo 0: Mix L == Mix R`);
  check(maxd(b.hL, b.hR) > 0.01 && energy(b.hL) > 0.01 && energy(b.hR) > 0.01, `mono in, Stereo 1: harmonics L != R (max |L-R| ${maxd(b.hL, b.hR).toExponential(2)})`);
  check(maxd(b.yL, b.yR) > 0.01, `mono in, Stereo 1: Mix L != Mix R`);
  const midA = a.hL.map((v, i) => 0.5 * (v + a.hR[i])), midB = b.hL.map((v, i) => 0.5 * (v + b.hR[i]));
  check(maxd(midA, midB) < 1e-6, `Stereo mid-preserving: (L+R)/2 unchanged by Stereo (max ${maxd(midA, midB).toExponential(2)})`);
  const mS = make({ stereo: 0, count: 4, stretch: 0 });
  let dLR = 0, eL = 0, eR = 0;
  for (let i = 0; i < n; i++) {
    mS.tick(sine(440)(i), sine(650, 0.25)(i), 1);
    if (i >= from) { dLR = Math.max(dLR, Math.abs(mS.harm() - mS.harmR())); eL += mS.harm() * mS.harm(); eR += mS.harmR() * mS.harmR(); }
  }
  check(dLR > 0.01 && eL > 0.01 && eR > 0.01, `stereo in (440 vs 650), Stereo 0: harmonics L != R`);
  mS.done();
  const g = x.soemdsp_graph_create(), ref = make({ drive: 1.3, count: 2.5, tilt: 0.1, oddEven: -0.2, stereo: 1 });
  x.soemdsp_graph_set_sample_rate(g, SR);
  for (const [id, kind] of [[1, 132], [2, 299], [3, 6]]) x.soemdsp_graph_add_node(g, id, kind);
  for (const p of [1, 2]) { x.soemdsp_graph_connect(g, 1, p, 2, p); x.soemdsp_graph_connect(g, 2, p, 3, p); }
  for (const [id, v] of exIds(1.3, 2.5, 1, 1)) x.soemdsp_graph_set_param(g, 2, id, v);
  x.soemdsp_graph_snap_controls(g);
  x.soemdsp_graph_compile(g);
  const buf = (id, p) => new Float64Array(x.memory.buffer, x.soemdsp_graph_node_port_ptr(g, id, p), N);
  let worst = 0, split = 0;
  for (let b = 0; b < 200; b++) {
    const L = buf(1, 1), R = buf(1, 2);
    for (let i = 0; i < N; i++) { L[i] = sig(b * N + i); R[i] = sig(b * N + i); }
    const l = L.slice();
    x.soemdsp_graph_process_block(g, N);
    const ohL = buf(2, 3).slice(), ohR = buf(2, 4).slice(), ol = buf(2, 1).slice(), or = buf(2, 2).slice();
    for (let i = 0; i < N; i++) {
      const el = ref.tick(l[i], l[i], 1), er = ref.right(), ehl = ref.harm(), ehr = ref.harmR();
      worst = Math.max(worst, Math.abs(ol[i] - el), Math.abs(or[i] - er), Math.abs(ohL[i] - ehl), Math.abs(ohR[i] - ehr));
      if (b * N + i > 3 * SIZE) split = Math.max(split, Math.abs(ohL[i] - ohR[i]));
    }
  }
  check(worst < 1e-9 && split > 0.01, `graph mono in, Stereo 1: Mix and Harmonics L/R match native and L != R (max diff ${worst.toExponential(2)}, |L-R| ${split.toExponential(2)})`);
  ref.done(); x.soemdsp_graph_destroy(g);
}

// 10. CPU worst case: 48 peaks, Count 32, FFT 2048 4x; and FFT 16384 16x.
for (const [size, overlap] of [[2048, 4], [16384, 16]]) {
  const freqs = Array.from({ length: 60 }, (_, i) => 60 + 37.3 * i);
  const m = make({ size, overlap, count: 32, thr: -90, drive: 0.5 });
  const s2 = (i) => freqs.reduce((a, f) => a + 0.01 * Math.sin(2 * Math.PI * f * i / SR), 0);
  const pre = new Float64Array(SR); for (let i = 0; i < SR; i++) pre[i] = s2(i);
  for (let i = 0; i < 2 * size; i++) m.tick(pre[i], pre[i]);
  const t0 = performance.now(); let ok = true;
  for (let i = 0; i < SR; i++) { const v = m.tick(pre[i], pre[i]); if (!Number.isFinite(v)) ok = false; }
  console.log(`      CPU: ${(performance.now() - t0).toFixed(1)} ms for 1 s of stereo audio (FFT ${size}, ${overlap}x, ${m.sources().length} peaks, Count 32, ${m.partials().length} partials)`);
  check(ok, `FFT ${size} ${overlap}x worst case stays finite`);
  m.done();
}
// 11. Every value in the parameter definition's full range stays finite (the definition is the only source of limits).
{
  const corners = [
    { drive: 0, tilt: -1, oddEven: -1, count: 0, spacing: 0, stretch: -3, phase: 0, lo: 0, hi: 0, thr: -120, stereo: 0 },
    { drive: 2, tilt: 1, oddEven: 1, count: 32, spacing: 1, stretch: 2, phase: 1, lo: 0, hi: 20000, thr: 0, stereo: 1 },
    { drive: 0.3, tilt: 0, oddEven: 0, count: 4, spacing: 1, stretch: -3, phase: 0, lo: 0, hi: 20000, thr: -60 },
    { drive: 2, tilt: -1, oddEven: 1, count: 32, spacing: 1, stretch: 2, phase: 0, lo: 20000, hi: 20000, thr: -120 },
    { drive: 0, tilt: 1, oddEven: -1, count: 32, spacing: 1, stretch: 2, phase: 1, lo: 0, hi: 20000, thr: -120 },
    { drive: 2, tilt: 0, oddEven: 1, count: 8, spacing: 2, stretch: 0, phase: 0, lo: 0, hi: 20000, thr: -60 },
    { drive: 0.3, tilt: 1, oddEven: -1, count: 32, spacing: 2, stretch: 2, phase: 1, lo: 0, hi: 20000, thr: -120 },
  ];
  const mixes = [0, 0.5, 1];
  let ok = true, any = 0;
  for (const q of corners) for (const mix of mixes) {
    const m = make(q);
    for (let i = 0; i < 3 * SIZE; i++) {
      const v = 0.2 * Math.sin(2 * Math.PI * 220 * i / SR) + 0.1 * Math.sin(2 * Math.PI * 660 * i / SR);
      const y = m.tick(v, 0.7 * v, mix, 220, 1);
      if (![y, m.right(), m.harm(), m.harmR()].every(Number.isFinite)) ok = false;
      any += y * y + m.harm() * m.harm();
    }
    m.done();
  }
  check(ok && any > 0, "definition min, mid and max (including Stretch -3..+2, Spacing Octave and Stereo 0..1) stay finite");
}
console.log(failures ? `${failures} FAILED` : "All Spectral Harmonic Exciter tests passed.");
process.exit(failures ? 1 : 0);