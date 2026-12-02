// Spectral Reverb (native_modules/spectral_reverb): calibration, decay vs setting, damping tilt, hold, pre-delay, build, width,
// size handoff, recovery, CPU and memory. Offline, standalone wasm. Prints the measurements it checks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
const wasm = process.argv[2] || new URL('../native_modules/spectral_reverb/spectral_reverb.wasm', import.meta.url);
const x = (await WebAssembly.instantiate(fs.readFileSync(wasm), {})).instance.exports;
const call = (k, ...a) => x['soemdsp_spectral_reverb_' + k](...a);
const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer, call('metadata_json'), call('metadata_json_size'))));
assert.deepEqual(meta.parameters.map(p => p.key), ['fftSize', 'hopMode', 'hold', 'decaySeconds', 'damping', 'dampingHz', 'preDelayMs', 'buildMs', 'width', 'spread', 'blur', 'split', 'shimmer', 'interval', 'mix']);
assert.ok(meta.parameters.every(p => p.tooltip && p.tooltip.length > 40), 'every parameter has a tips-panel description');
assert.equal(meta.parameters.find(p => p.key === 'preDelayMs').defaultValue, '0');
assert.equal(call('version'), 13);
assert.equal(meta.parameters.find(p => p.key === 'blur').defaultValue, '0');
assert.equal(meta.parameters.find(p => p.key === 'blur').unit, 'ms');
assert.equal(meta.parameters.find(p => p.key === 'blur').min, '0');
assert.equal(meta.parameters.find(p => p.key === 'blur').max, '1000');
assert.equal(meta.parameters.find(p => p.key === 'blur').mid, '100');
assert.equal(meta.parameters.find(p => p.key === 'shimmer').defaultValue, '0');
assert.equal(meta.parameters.find(p => p.key === 'interval').defaultValue, '12');
assert.equal(meta.parameters.find(p => p.key === 'interval').min, '-24');
assert.equal(meta.parameters.find(p => p.key === 'interval').mid, '0');
assert.equal(meta.parameters.find(p => p.key === 'interval').max, '24');
assert.equal(meta.parameters.find(p => p.key === 'interval').bipolar, true);
assert.equal(meta.parameters.find(p => p.key === 'interval').unit, 'st');
assert.ok(!meta.parameters.some(p => p.key === 'diffusion'));
assert.equal(meta.parameters.find(p => p.key === 'decaySeconds').min, '0');
assert.equal(meta.parameters.find(p => p.key === 'split').defaultValue, '0');
assert.equal(meta.parameters.find(p => p.key === 'spread').defaultValue, '1');
assert.equal(meta.parameters.find(p => p.key === 'spread').unit, 'ERB');
assert.ok(!meta.parameters.some(p => p.key === 'motionHz'));
const sr = 48000;
const defaults = {size: 2048, decay: 4, damping: .6, dampHz: 2500, pre: 0, build: 60, width: 1, spread: 1, blur: 0, split: 0, shimmer: 0, interval: 12, hold: 0};
function setup(h, o) {
  const p = {...defaults, ...o};
  assert.equal(call('configure', h, p.size, p.decay, p.damping, p.dampHz, p.pre, p.build, p.width, p.spread, p.blur, p.split, p.shimmer, p.interval, p.hold, sr), 0);
  if (p.overlap) assert.equal(call('set_overlap', h, p.overlap), 0);
  return p;
}
function settle(h) { for (let i = 0; i < sr * 2; ++i) { call('sample', h, 0, 0, 1); if (!call('busy', h)) return; } throw Error('handoff'); }
let seed = 12345;
const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
function render(h, count, input, mix = 1) {
  const l = new Float64Array(count), r = new Float64Array(count);
  for (let i = 0; i < count; ++i) { const v = input(i); l[i] = call('sample', h, v[0], v[1], mix); r[i] = call('right', h); }
  return [l, r];
}
const rms = (a, from, to) => { let s = 0; for (let i = from; i < to; ++i) s += a[i] * a[i]; return Math.sqrt(s / (to - from)); };
const db = v => 20 * Math.log10(v);
// Radix-2 FFT for band power.
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; ++k) {
      const c = Math.cos(a * k), s = Math.sin(a * k), xr = re[i + k + len / 2], xi = im[i + k + len / 2];
      const tr = xr * c - xi * s, ti = xr * s + xi * c;
      re[i + k + len / 2] = re[i + k] - tr; im[i + k + len / 2] = im[i + k] - ti; re[i + k] += tr; im[i + k] += ti;
    }
  }
}
// Band power (dB) per 4096-sample window, hop 2048, Hann.
function bandTrack(sig, start, lo, hi) {
  const n = 4096, out = [];
  for (let s = start; s + n <= sig.length; s += 2048) {
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; ++i) re[i] = sig[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
    fft(re, im);
    let p = 0; const a = Math.round(lo * n / sr), b = Math.round(hi * n / sr);
    for (let k = a; k <= b; ++k) p += re[k] * re[k] + im[k] * im[k];
    out.push({t: (s + n / 2 - start) / sr, db: 10 * Math.log10(p / (b - a + 1) + 1e-300)});
  }
  return out;
}
// Least-squares slope (dB/s) over the part of the track between from and to dB below its first point.
function slope(track, fromDb = 3, toDb = 33) {
  const top = track[0].db, pts = track.filter(p => p.db <= top - fromDb && p.db >= top - toDb);
  assert.ok(pts.length >= 4, 'enough points for a slope');
  const n = pts.length, mt = pts.reduce((s, p) => s + p.t, 0) / n, md = pts.reduce((s, p) => s + p.db, 0) / n;
  let num = 0, den = 0; for (const p of pts) { num += (p.t - mt) * (p.db - md); den += (p.t - mt) ** 2; }
  return num / den;
}
const h = call('create'); assert.ok(h);
const report = {};
process.on('exit', code => { if (code) console.log(JSON.stringify(report, null, 1)); });

// 1. Mix 0: the dry signal delayed by FFT Size, exactly.
for (const size of [512, 2048, 16384]) {
  setup(h, {size}); settle(h); call('reset', h);
  const input = i => [Math.sin(i * .05) * .3, Math.cos(i * .031) * .2];
  const [l, r] = render(h, size * 3, input, 0);
  let e = 0; for (let i = size; i < l.length; ++i) { const v = input(i - size); e = Math.max(e, Math.abs(l[i] - v[0]), Math.abs(r[i] - v[1])); }
  assert.ok(e < 1e-6, `dry alignment ${size}: ${e}`);
  assert.equal(call('latency_for_handle', h), size);
}

// 2. Level calibration: sustained white noise at Decay 1 s (no damping, no build) comes out at its own power, at every overlap.
report.calibrationDb = {};
for (const [size, overlap] of [[1024, 4], [2048, 4], [2048, 8], [4096, 4], [2048, 2], [8192, 16]]) {
  setup(h, {size, overlap, decay: 1, damping: 0, pre: 0, build: 0}); settle(h); call('reset', h);
  const n = sr * 6, [l] = render(h, n, () => { const v = noise() * .2; return [v, v]; });
  const g = db(rms(l, sr * 4, n) / (.2 / Math.sqrt(3)));
  report.calibrationDb[`${size}/${overlap}x`] = +g.toFixed(2);
  assert.ok(Math.abs(g) < 1.5, `steady level ${size}/${overlap}: ${g} dB`);
}

// 3. Decay vs setting (no damping): slope of the tail after a noise burst, low and high band.
report.decay = {};
for (const decay of [1, 4, 12]) {
  setup(h, {decay, damping: 0, pre: 0, build: 0}); settle(h); call('reset', h);
  const burst = sr / 2, n = burst + Math.round(sr * Math.min(decay * 0.7, 9)) + 8192;
  const [l] = render(h, n, i => { const v = i < burst ? noise() * .3 : 0; return [v, v]; });
  const start = burst + 2048 + 2048;
  const lo = slope(bandTrack(l, start, 200, 800)), hi = slope(bandTrack(l, start, 8000, 12000));
  const expect = -60 / decay;
  report.decay[`${decay}s`] = {expectDbPerS: +expect.toFixed(2), lowDbPerS: +lo.toFixed(2), highDbPerS: +hi.toFixed(2),
    lowT60: +(-60 / lo).toFixed(2), highT60: +(-60 / hi).toFixed(2)};
  assert.ok(Math.abs(lo / expect - 1) < .1 && Math.abs(hi / expect - 1) < .1, `decay ${decay}: ${lo} / ${hi} vs ${expect}`);
}

// 4. Damping: high bands decay faster inside the decay (tilt grows with time), per the bin decay times. At Spread 0 so the measured high band is the bin decay, not energy smeared in from lower bins.
report.damping = {};
for (const damping of [0, .3, .6, 1]) {
  setup(h, {decay: 4, damping, dampHz: 2500, pre: 0, build: 0, spread: 0}); settle(h); call('reset', h);
  const burst = sr / 2, n = burst + sr * 3 + 8192;
  const [l] = render(h, n, i => { const v = i < burst ? noise() * .3 : 0; return [v, v]; });
  const start = burst + 4096;
  const low = bandTrack(l, start, 200, 800), high = bandTrack(l, start, 8000, 12000);
  const lo = slope(low), hi = slope(high, 3, Math.min(40, high[0].db - high[high.length - 1].db - 3));
  const at = t => { const i = low.findIndex(p => p.t >= t); return (high[i].db - low[i].db) - (high[0].db - low[0].db); };
  const binHi = call('bin_decay_seconds', h, Math.round(10000 * 2048 / sr)), binLo = call('bin_decay_seconds', h, Math.round(500 * 2048 / sr));
  report.damping[`${damping * 100}%`] = {lowT60: +(-60 / lo).toFixed(2), highT60: +(-60 / hi).toFixed(2), binT60At500Hz: +binLo.toFixed(2),
    binT60At10kHz: +binHi.toFixed(2), tiltChangeAfter1sDb: +at(1).toFixed(1), tiltChangeAfter2sDb: +at(2).toFixed(1)};
  // Below about half a second the 4096-point measuring window itself smears the slope; there only check it is that short.
  if (binHi > .5) assert.ok(Math.abs(-60 / hi / binHi - 1) < .15, `high band follows the bin decay: ${-60 / hi} vs ${binHi}`);
  else assert.ok(-60 / hi < .5, `high band dies within half a second: ${-60 / hi}`);
  // The tilt after 1 s is read from the power of a noise band in 4096-sample windows: it scatters by a couple of dB, so only half of the ideal tilt is required.
  if (damping > 0 && damping < 1) assert.ok(at(1) < -60 * (1 / binHi - 1 / binLo) * .5, `tilt grows: ${at(1)}`);
  if (damping === 1) assert.ok(at(1) < -60, 'full damping: the highs are gone within a second');
}

// 5. Hold: the tail stays; more input raises it only up to the 60 s ceiling.
{
  setup(h, {decay: 4, damping: .6, pre: 0, build: 0, hold: 0}); settle(h); call('reset', h);
  const burst = sr / 2;
  render(h, burst, () => { const v = noise() * .3; return [v, v]; });
  setup(h, {decay: 4, damping: .6, pre: 0, build: 0, hold: 1});
  assert.equal(call('bin_decay_seconds', h, 10), -1);
  const [a] = render(h, sr * 6, () => [0, 0]);
  const early = rms(a, sr * .5, sr * 1.5), late = rms(a, sr * 5, sr * 6);
  report.holdDriftDbOver5s = +db(late / early).toFixed(2);
  assert.ok(Math.abs(db(late / early)) < .5, 'hold keeps the tail');
  const [b] = render(h, sr * 20, () => { const v = noise() * .3; return [v, v]; });
  const g1 = rms(b, sr * 10, sr * 15), g2 = rms(b, sr * 15, sr * 20);
  report.holdFedGrowthDbLast5s = +db(g2 / g1).toFixed(2);
  report.holdFedLevelDb = +db(g2 / (.3 / Math.sqrt(3))).toFixed(1);
  assert.ok(db(g2 / g1) < .3, 'held input does not grow without bound');
}

// 6. Pre-delay: wet onset of an impulse moves by Pre-Delay in whole hops.
report.preDelay = {};
for (const pre of [0, 50, 200]) {
  setup(h, {size: 2048, decay: 1, damping: 0, pre, build: 0}); settle(h); call('reset', h);
  const [l] = render(h, sr, i => i === 0 ? [1, 1] : [0, 0]);
  const peak = Math.max(...l.map(Math.abs)), onset = l.findIndex(v => Math.abs(v) > peak * .05);
  const used = call('pre_delay_ms', h);
  report.preDelay[`${pre}ms`] = {usedMs: +used.toFixed(2), onsetMs: +(onset * 1000 / sr).toFixed(1)};
  assert.ok(Math.abs(used - pre) <= 512 * 1000 / sr / 2 + 1e-9, 'pre-delay rounds to a hop');
}
assert.ok(report.preDelay['200ms'].onsetMs - report.preDelay['0ms'].onsetMs > 190, 'pre-delay moves the onset');
assert.ok(report.preDelay['0ms'].onsetMs > 2048 * 1000 / sr - 512 * 1000 / sr, 'Pre-Delay 0: the tail does not start before the dry');

// 7. Build: the tail's energy centre moves later, the total energy stays.
report.build = {};
for (const build of [0, 500]) {
  setup(h, {decay: 2, damping: 0, pre: 0, build}); settle(h); call('reset', h);
  const [l] = render(h, sr * 3, i => i < 480 ? [noise() * .5, 0] : [0, 0]);
  let e = 0, c = 0; for (let i = 0; i < l.length; ++i) { e += l[i] * l[i]; c += i * l[i] * l[i]; }
  report.build[`${build}ms`] = {energyCentreMs: +(c / e * 1000 / sr).toFixed(0), energyDb: +(10 * Math.log10(e)).toFixed(2)};
}
assert.ok(report.build['500ms'].energyCentreMs - report.build['0ms'].energyCentreMs > 300, 'build delays the bloom');
assert.ok(Math.abs(report.build['500ms'].energyDb - report.build['0ms'].energyDb) < 1, 'build keeps the energy');

// 8. Width: L / R correlation of the tail of a mono source.
report.widthCorrelation = {};
for (const width of [0, .5, 1]) {
  setup(h, {decay: 2, width, pre: 0, build: 0}); settle(h); call('reset', h);
  const [l, r] = render(h, sr * 2, () => { const v = noise() * .2; return [v, v]; });
  let lr = 0, ll = 0, rr = 0; for (let i = sr; i < l.length; ++i) { lr += l[i] * r[i]; ll += l[i] * l[i]; rr += r[i] * r[i]; }
  report.widthCorrelation[width] = +(lr / Math.sqrt(ll * rr)).toFixed(3);
}
assert.ok(report.widthCorrelation[0] > .95 && Math.abs(report.widthCorrelation[1]) < .1, 'width decorrelates');

// 9. FFT Size change mid-tail: the tail carries over (no drop to silence).
{
  setup(h, {size: 2048, decay: 6, damping: 0, pre: 0, build: 0}); settle(h); call('reset', h);
  render(h, sr / 2, () => { const v = noise() * .3; return [v, v]; });
  const [a] = render(h, sr / 2, () => [0, 0]);
  setup(h, {size: 8192, decay: 6, damping: 0, pre: 0, build: 0});
  const [b] = render(h, sr, () => [0, 0]);
  const before = rms(a, sr * .3, sr * .5), after = rms(b, sr * .6, sr * .8);
  report.sizeChangeLevelDb = +db(after / before).toFixed(2);
  assert.ok(Math.abs(db(after / before) + 60 / 6 * .55) < 3, `tail carried over a size change: ${db(after / before)}`);
}

// 10. Non-finite input resets this module only and it runs again.
{
  setup(h, {}); settle(h);
  assert.equal(call('sample', h, NaN, 0, 1), 0); assert.equal(call('error', h), 1);
  const [l] = render(h, 8192, () => [noise() * .1, 0]); assert.ok(l.every(Number.isFinite));
}

// 10b. Spread. Resynthesis smears energy by Spread x ERB(f) then uses a random phase each frame.
// Measured on the envelope (Hilbert magnitude) of the wet signal (of a 700 .. 1400 Hz band for noise):
// modulation index (std / mean), and the frequency below which half of the modulation power lies (0.5 .. 400 Hz).
// Noise is also checked for ringing: the largest autocorrelation of its tail over lags of 2 .. 300 ms.
function envelope(sig, lo = 0, hi = sr / 2) {
  const n = sig.length, re = Float64Array.from(sig), im = new Float64Array(n); fft(re, im);
  const a = Math.max(1, Math.round(lo * n / sr)), b = Math.min(n / 2 - 1, Math.round(hi * n / sr));
  for (let k = 0; k < n; ++k) { const keep = k >= a && k <= b; re[k] = keep ? re[k] * 2 : 0; im[k] = keep ? -im[k] * 2 : 0; } fft(re, im);
  return Float64Array.from(re, (v, i) => Math.hypot(v, im[i]) / n);
}
function modulation(env) { // 1 ms means, then the spectrum of (mean-normalised) envelope
  const D = 48; let n = 1; while (n * 2 <= Math.floor(env.length / D)) n *= 2;
  const a = new Float64Array(n); for (let i = 0; i < n; ++i) { let s = 0; for (let j = 0; j < D; ++j) s += env[i * D + j]; a[i] = s / D; }
  const mean = a.reduce((s, v) => s + v, 0) / n, index = Math.sqrt(a.reduce((s, v) => s + (v / mean - 1) ** 2, 0) / n);
  const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; ++i) re[i] = (a[i] / mean - 1) * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); fft(re, im);
  const df = sr / D / n, p = []; for (let k = Math.ceil(.5 / df); k * df <= 400; ++k) p.push([k * df, re[k] * re[k] + im[k] * im[k]]);
  const total = p.reduce((s, q) => s + q[1], 0); let acc = 0, median = 0; for (const [f, v] of p) { acc += v; if (acc >= total / 2) { median = f; break; } }
  return {index, median};
}
function peakCorrelation(sig, fromLag, toLag) { // largest |autocorrelation| / energy over a range of lags
  const n = sig.length, re = Float64Array.from(sig), im = new Float64Array(n); fft(re, im);
  const p = new Float64Array(n); for (let i = 0; i < n; ++i) p[i] = re[i] * re[i] + im[i] * im[i];
  const q = new Float64Array(n); fft(p, q);
  let best = 0; for (let lag = fromLag; lag <= toLag; ++lag) best = Math.max(best, Math.abs(p[lag] / p[0])); return best;
}
function wetTail(o) { // the tail of a steady tone (or noise) at Decay 4 s: level, envelope modulation, ringing
  setup(h, {decay: 4, damping: 0, pre: 0, build: 0, ...o}); settle(h); call('reset', h);
  const gen = o.noise ? () => noise() * .3 : i => Math.sin(2 * Math.PI * 1000.7 * i / sr) * .3, warm = sr * 6, n = 1 << 18, out = new Float64Array(n);
  let wet = 0, dry = 0;
  for (let i = 0; i < warm + n; ++i) { const v = gen(i), y = call('sample', h, v, v, 1); if (i >= warm) { out[i - warm] = y; wet += y * y; dry += v * v; } }
  const m = modulation(o.noise ? envelope(out, 700, 1400) : envelope(out));
  return {...m, levelDb: 10 * Math.log10(wet / dry), ringing: o.noise ? peakCorrelation(out, Math.round(sr * .002), Math.round(sr * .3)) : 0};
}
const round = (v, d = 3) => +v.toFixed(d);
report.spread = {};
{
  const o = {size: 2048, overlap: 4};
  for (const spread of [0, 1, 3]) {
    const tone = wetTail({...o, spread}), nz = wetTail({...o, spread, noise: true});
    report.spread[spread] = {
      tone: {index: round(tone.index), medianHz: round(tone.median, 1), levelDb: round(tone.levelDb, 1)},
      noise: {index: round(nz.index), medianHz: round(nz.median, 0), ringing: round(nz.ringing), levelDb: round(nz.levelDb, 1)},
    };
    assert.ok(tone.index > .25 && tone.index < .7, `Spread ${spread}: tone index is a random-phase / band envelope (${tone.index})`);
    assert.ok(nz.index > .3 && nz.index < .7, `Spread ${spread}: noise index ${nz.index}`);
    assert.ok(nz.ringing < .06, `Spread ${spread}: noise is not metallic (${nz.ringing})`);
    assert.ok(Math.abs(tone.levelDb - 0) < 2.5 && Math.abs(nz.levelDb - 0) < 2,
      `Spread ${spread}: tail levels keep the calibration at Decay 4 s (${tone.levelDb}, ${nz.levelDb} dB, expected 0.0)`);
  }
  const s0 = report.spread[0], s1 = report.spread[1], s3 = report.spread[3];
  assert.ok(s1.tone.medianHz > 30, `default Spread 1 is not a slow 10 Hz warble (${s1.tone.medianHz} Hz)`);
  assert.ok(s1.tone.medianHz > s0.tone.medianHz * 1.2, `Spread 1 is faster than unsmeared random phase (${s0.tone.medianHz} -> ${s1.tone.medianHz})`);
  assert.ok(s3.tone.medianHz > s1.tone.medianHz, `Spread 3 is faster still (${s1.tone.medianHz} -> ${s3.tone.medianHz})`);
}

// 11. Silence short-circuit: a zero window plus a zero energy store skips STFT
// frame(); output stays bit-identical (exact 0 after the store snaps off), and
// a later input starts a new tail.
{
  setup(h, {size: 2048, overlap: 8, decay: 0.2}); settle(h); call('reset', h);
  const quiet = render(h, 2048 * 8, () => [0, 0], 1);
  for (let i = 0; i < quiet[0].length; ++i) {
    assert.equal(quiet[0][i], 0);
    assert.equal(quiet[1][i], 0);
  }
  const burstN = 2048;
  const drive = (i) => i < burstN ? [0.4, -0.3] : [0, 0];
  call('reset', h);
  const [aL, aR] = render(h, burstN + sr, drive, 1);
  call('reset', h);
  const [bL, bR] = render(h, burstN + sr, drive, 1);
  for (let i = 0; i < aL.length; ++i) {
    assert.equal(aL[i], bL[i]);
    assert.equal(aR[i], bR[i]);
  }
  call('reset', h);
  const [l1, r1] = render(h, burstN + sr * 8, drive, 1);
  let first = -1;
  for (let i = 0; i < l1.length; ++i) if (l1[i] !== 0 || r1[i] !== 0) { first = i; break; }
  assert.ok(first >= 0, 'a burst produces a wet tail');
  for (let i = l1.length - 4096; i < l1.length; ++i) {
    assert.equal(l1[i], 0, `left sample ${i} after the store has snapped`);
    assert.equal(r1[i], 0, `right sample ${i} after the store has snapped`);
  }
  const [l2, r2] = render(h, 2048 + sr, drive, 1);
  let first2 = -1;
  for (let i = 0; i < l2.length; ++i) if (l2[i] !== 0 || r2[i] !== 0) { first2 = i; break; }
  assert.ok(first2 >= 0, 'input returning after silence starts a new tail');
}

// 10c. Warble fixes on a band-limited 110 Hz saw (Spread 1, Decay 4 s). Baseline is Blur 0 and Split 0.
// A is Blur 60 ms. B is Split 100%. A+B is both. Envelope modulation of the wet saw, plus noise ringing.
function saw110(i) {
  const f = 110; let y = 0;
  for (let n = 1; n * f < sr * 0.45; ++n) y += Math.sin(2 * Math.PI * n * f * i / sr) / n;
  return y * .3;
}
function wetCustom(o, gen) {
  setup(h, {decay: 4, damping: 0, pre: 0, build: 0, spread: 1, blur: 0, split: 0, ...o}); settle(h); call('reset', h);
  const warm = sr * 6, n = 1 << 18, out = new Float64Array(n);
  let wet = 0, dry = 0;
  for (let i = 0; i < warm + n; ++i) { const v = gen(i), y = call('sample', h, v, v, 1); if (i >= warm) { out[i - warm] = y; wet += y * y; dry += v * v; } }
  // For a saw, the full-band Hilbert envelope tracks the waveform (110 Hz), not a harmonic's warble.
  // Measure the 8th harmonic (880 Hz) in a tight band; noise stays 700-1400 Hz.
  const lo = o.noise ? 700 : 820, hi = o.noise ? 1400 : 940;
  const m = modulation(envelope(out, lo, hi));
  const ringing = o.noise ? peakCorrelation(out, Math.round(sr * .002), Math.round(sr * .3)) : 0;
  const q = [];
  for (let i = 0; i < 4; ++i) { const a = Math.floor(out.length * i / 4), b = Math.floor(out.length * (i + 1) / 4); q.push(modulation(envelope(out.subarray(a, b), lo, hi)).index); }
  return {...m, levelDb: 10 * Math.log10(wet / dry), ringing, quarterIndex: q};
}
report.saw = {};
{
  const packs = [
    ['baseline', {blur: 0, split: 0}],
    ['A', {blur: 60, split: 0}],
    ['B', {blur: 0, split: 1}],
    ['AB', {blur: 60, split: 1}],
  ];
  for (const [name, o] of packs) {
    const saw = wetCustom(o, saw110), nz = wetCustom({...o, noise: true}, () => noise() * .3);
    report.saw[name] = {
      tone: {index: round(saw.index), medianHz: round(saw.median, 1), levelDb: round(saw.levelDb, 1), quarters: saw.quarterIndex.map(v => round(v, 3))},
      noise: {index: round(nz.index), medianHz: round(nz.median, 0), ringing: round(nz.ringing), levelDb: round(nz.levelDb, 1)},
    };
    assert.ok(nz.ringing < .15, `${name}: noise is not metallic (${nz.ringing})`);
  }
  const b = report.saw.baseline, A = report.saw.A, B = report.saw.B;
  assert.ok(b.tone.index > .25, `baseline saw warbles (${b.tone.index})`);
  const q = B.tone.quarters, qMax = Math.max(...q), qMin = Math.min(...q.filter(v => v > 0), qMax);
  assert.ok(qMax < .7 && qMax / Math.max(qMin, 1e-6) < 3, `Split does not flip on a steady saw (quarters ${q})`);
}


// 10b. Spread 0 is the identity limit of a tiny width (no bypass that changes character).
{
  function renderSpread(spread) {
    setup(h, {decay: 4, damping: 0, pre: 0, build: 0, spread, blur: 0, split: 0, width: 0});
    settle(h); call('reset', h);
    const n = 1 << 16;
    const out = new Float64Array(n);
    for (let i = 0; i < n; ++i) {
      const v = i < sr * 0.2 ? saw110(i) : 0;
      out[i] = call('sample', h, v, v, 1);
    }
    return out;
  }
  const a = renderSpread(0), b = renderSpread(1e-5);
  let ab = 0, aa = 0, bb = 0, peak = 0;
  for (let i = 0; i < a.length; ++i) {
    ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i];
    const d = Math.abs(a[i] - b[i]); if (d > peak) peak = d;
  }
  const corr = ab / Math.sqrt(aa * bb + 1e-30);
  const rms = Math.sqrt(aa / a.length);
  report.spreadContinuity = {corr: +corr.toFixed(6), peakAbs: +peak.toFixed(8), peakOverRms: +(peak / (rms + 1e-30)).toFixed(6)};
  assert.ok(corr > 0.9999, `Spread 0 and 1e-5 are near-identical (corr ${corr})`);
  assert.ok(peak / (rms + 1e-30) < 1e-3, `Spread 0 vs 1e-5 peak/rms ${peak / (rms + 1e-30)}`);
}

// 10d. Split holds the tonal decision through the tail after the input stops.
// Feed a 110 Hz saw, then silence; measure the 8th harmonic in the late tail (after the analysis window has emptied).
{
  function splitTail(split) {
    setup(h, {decay: 4, damping: 0, pre: 0, build: 0, spread: 1, blur: 0, split, width: 0});
    settle(h); call('reset', h);
    const feed = sr * 2, gap = Math.round(sr * 0.15), tail = 1 << 16;
    const out = new Float64Array(tail);
    for (let i = 0; i < feed + gap + tail; ++i) {
      const v = i < feed ? saw110(i) : 0;
      const y = call('sample', h, v, v, 1);
      if (i >= feed + gap) out[i - feed - gap] = y;
    }
    const m = modulation(envelope(out, 820, 940));
    return {index: m.index, medianHz: m.median, ringing: peakCorrelation(out, Math.round(sr * .002), Math.round(sr * .3)), rms: Math.sqrt(out.reduce((s, v) => s + v * v, 0) / out.length)};
  }
  const off = splitTail(0), on = splitTail(1);
  report.splitTail = {
    split0: {index: round(off.index), medianHz: round(off.medianHz, 1), ringing: round(off.ringing, 3)},
    split1: {index: round(on.index), medianHz: round(on.medianHz, 1), ringing: round(on.ringing, 3)},
  };
  // A decaying tail has a high envelope index from the decay itself, so the tell is periodicity (ringing)
  // and a low envelope-modulation rate (the decay, not a 30-60 Hz warble).
  assert.ok(on.ringing > 0.45 && on.ringing > off.ringing * 1.5, `Split keeps harmonics ringing in the tail (on ${on.ringing}, off ${off.ringing})`);
  assert.ok(on.medianHz < 10 && on.medianHz < off.medianHz * 0.5, `Split tail stays tonal (on ${on.medianHz} Hz, off ${off.medianHz} Hz)`);
}

// 10e. Blur is wired through configure and changes the wet tail measurably (how much / how long).
{
  function corr(a, b) {
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; ++i) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
    return ab / Math.sqrt(aa * bb + 1e-30);
  }
  function impulseTail(blur) {
    setup(h, {decay: 2, damping: 0, pre: 0, build: 0, spread: 1, blur, split: 0, width: 1});
    settle(h); call('reset', h);
    assert.ok(Math.abs(call('blur', h) - blur) < 1e-6, `blur getter is ${call('blur', h)}, expected ${blur}`);
    const n = 1 << 15;
    const out = new Float64Array(n);
    for (let i = 0; i < n; ++i) out[i] = call('sample', h, i === 0 ? 1 : 0, i === 0 ? 1 : 0, 1);
    let e = 0, c = 0;
    for (let i = 0; i < n; ++i) { const p = out[i] * out[i]; e += p; c += i * p; }
    return {out, centroidMs: e > 0 ? c / e / sr * 1000 : 0, rms: Math.sqrt(e / n)};
  }
  const d0 = impulseTail(0), dA = impulseTail(60), d1 = impulseTail(100);
  const corr0A = corr(d0.out, dA.out), corr01 = corr(d0.out, d1.out);
  const levelDb = (a, b) => 20 * Math.log10((a + 1e-30) / (b + 1e-30));
  report.blur = {
    getterOk: true,
    corr0vs60: round(corr0A, 3),
    corr0vs100: round(corr01, 3),
    centroidMs: {0: round(d0.centroidMs, 1), 60: round(dA.centroidMs, 1), 100: round(d1.centroidMs, 1)},
    levelDbVs0: {60: round(levelDb(dA.rms, d0.rms), 2), 100: round(levelDb(d1.rms, d0.rms), 2)},
  };
  assert.ok(corr01 < 0.9, `Blur 0 and 100 ms tails differ (corr ${corr01})`);
  assert.ok(corr0A < 0.97, `Blur 0 and 60 ms tails differ (corr ${corr0A})`);
  assert.ok(d1.centroidMs > d0.centroidMs + 8, `higher Blur delays energy (0: ${d0.centroidMs} ms, 100 ms: ${d1.centroidMs} ms)`);
  assert.ok(dA.centroidMs > d0.centroidMs + 3, `Blur 60 ms delays energy (0: ${d0.centroidMs} ms, 60 ms: ${dA.centroidMs} ms)`);
  assert.ok(Math.abs(levelDb(d1.rms, d0.rms)) < 4 && Math.abs(levelDb(dA.rms, d0.rms)) < 4, `Blur level stays sane (${report.blur.levelDbVs0[60]} / ${report.blur.levelDbVs0[100]} dB)`);
}

// 10g. Blur must not add metallic ringing. A noise-burst tail's peak
// autocorrelation over 8 .. 200 ms catches a time-domain allpass comb (the
// old 11-140 ms, g up to 0.75 chain peaked at ~80-90 ms). Spectral peak-to-median
// and flatness are reported too. 60 ms and 100 ms (the old 60% / 100%) and 1000 ms are judged
// against the Blur 0 baseline of the same input.
{
  function spectrumShape(sig) {
    const n = sig.length, re = Float64Array.from(sig, (v, i) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n))), im = new Float64Array(n);
    fft(re, im);
    const mag = [];
    for (let k = 2; k < n / 2; ++k) mag.push(Math.hypot(re[k], im[k]));
    const w = 16, sm = new Float64Array(mag.length);
    for (let i = 0; i < mag.length; ++i) {
      const lo = Math.max(0, i - w), hi = Math.min(mag.length, i + w + 1);
      const slice = mag.slice(lo, hi).sort((a, b) => a - b);
      sm[i] = slice[Math.floor(slice.length / 2)];
    }
    const sorted = Array.from(sm).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    let peak = 0, sum = 0, logsum = 0, npos = 0;
    for (const v of sm) {
      if (v > peak) peak = v;
      sum += v;
      if (v > 1e-20) { logsum += Math.log(v); npos++; }
    }
    const mean = sum / sm.length;
    return {peakToMedian: peak / (median + 1e-30), flatness: npos ? Math.exp(logsum / npos) / (mean + 1e-30) : 0};
  }
  function peakCorrAt(sig, fromLag, toLag) {
    const n = sig.length, re = Float64Array.from(sig), im = new Float64Array(n);
    fft(re, im);
    const p = new Float64Array(n);
    for (let i = 0; i < n; ++i) p[i] = re[i] * re[i] + im[i] * im[i];
    const q = new Float64Array(n); fft(p, q);
    let best = 0, bestLag = fromLag;
    for (let lag = fromLag; lag <= toLag; ++lag) {
      const r = Math.abs(p[lag] / p[0]);
      if (r > best) { best = r; bestLag = lag; }
    }
    return {ringing: best, bestMs: bestLag / sr * 1000};
  }
  function noiseBurstTail(blur) {
    setup(h, {decay: 2, damping: 0, pre: 0, build: 0, spread: 1, blur, split: 0, width: 1});
    settle(h); call('reset', h);
    const burst = Math.round(sr * 0.05), n = 1 << 16;
    const out = new Float64Array(n);
    let seed = 12345;
    const nz = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
    for (let i = 0; i < burst + n; ++i) {
      const v = i < burst ? nz() * 0.3 : 0;
      const y = call('sample', h, v, v, 1);
      if (i >= burst) out[i - burst] = y;
    }
    const start = 2048, slice = out.subarray(start, start + (1 << 14));
    const ac = peakCorrAt(slice, Math.round(sr * 0.008), Math.round(sr * 0.2));
    return {...ac, ...spectrumShape(Float64Array.from(slice))};
  }
  const d0 = noiseBurstTail(0), dA = noiseBurstTail(60), d1 = noiseBurstTail(100), dMax = noiseBurstTail(1000);
  const pack = (m) => ({ringing: round(m.ringing, 4), bestMs: round(m.bestMs, 1), peakToMedian: round(m.peakToMedian, 3), flatness: round(m.flatness, 3)});
  report.blurMetal = {0: pack(d0), 60: pack(dA), 100: pack(d1), 1000: pack(dMax)};
  // The old 8-stage 11-140 ms allpass measured ~0.123 at 60% and ~0.217 at 100%
  // (baseline ~0.038), with the peak lag on the long delay set (~80-90 ms).
  const metalLimit = Math.max(0.08, d0.ringing * 2 + 0.02);
  assert.ok(dA.ringing < metalLimit, `Blur 60 ms is metallic (ringing ${dA.ringing.toFixed(4)} at ${dA.bestMs.toFixed(1)} ms, baseline ${d0.ringing.toFixed(4)}, limit ${metalLimit.toFixed(4)})`);
  assert.ok(d1.ringing < metalLimit, `Blur 100 ms is metallic (ringing ${d1.ringing.toFixed(4)} at ${d1.bestMs.toFixed(1)} ms, baseline ${d0.ringing.toFixed(4)}, limit ${metalLimit.toFixed(4)})`);
  assert.ok(dMax.ringing < metalLimit, `Blur 1000 ms is metallic (ringing ${dMax.ringing.toFixed(4)} at ${dMax.bestMs.toFixed(1)} ms, baseline ${d0.ringing.toFixed(4)}, limit ${metalLimit.toFixed(4)})`);
}

// 10h. Decay 0 is the continuous limit of a vanishing decay: finite, a near-instant
// tail, and close to a tiny Decay. No NaN, not a mute-special-case.
{
  function corr(a, b) {
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; ++i) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
    return ab / Math.sqrt(aa * bb + 1e-30);
  }
  function impulseDecay(decay) {
    setup(h, {decay, damping: 0, pre: 0, build: 0, spread: 1, blur: 0, split: 0, width: 1});
    settle(h); call('reset', h);
    const n = 1 << 15;
    const out = new Float64Array(n);
    for (let i = 0; i < n; ++i) {
      const y = call('sample', h, i === 0 ? 1 : 0, i === 0 ? 1 : 0, 1);
      assert.ok(Number.isFinite(y) && Number.isFinite(call('right', h)) && call('error', h) === 0, `Decay ${decay} produced a non-finite sample`);
      out[i] = y;
    }
    const start = 2048;
    let early = 0, late = 0, e = 0, c = 0;
    for (let i = 0; i < n; ++i) {
      const p = out[i] * out[i]; e += p; c += i * p;
      if (i >= start && i < start + 2048) early += p;
      if (i >= start + Math.round(sr * 0.2)) late += p;
    }
    return {out, centroidMs: e > 0 ? c / e / sr * 1000 : 0, early, late, rms: Math.sqrt(e / n)};
  }
  const z = impulseDecay(0), tiny = impulseDecay(1e-6), long = impulseDecay(2);
  const corrZT = corr(z.out, tiny.out);
  report.decayZero = {
    corrVsTiny: round(corrZT, 6),
    centroidMs: {0: round(z.centroidMs, 2), tiny: round(tiny.centroidMs, 2), '2s': round(long.centroidMs, 1)},
    lateVsEarlyDb: {0: round(10 * Math.log10((z.late + 1e-30) / (z.early + 1e-30)), 1), '2s': round(10 * Math.log10((long.late + 1e-30) / (long.early + 1e-30)), 1)},
  };
  assert.ok(corrZT > 0.99, `Decay 0 and 1e-6 are near-identical (corr ${corrZT})`);
  assert.ok(z.early > 0, 'Decay 0 still has a near-instant tail after the analysis latency');
  assert.ok(z.late / (z.early + 1e-30) < 0.02, `Decay 0 tail is near-instant (late/early ${z.late / (z.early + 1e-30)})`);
  assert.ok(long.late / (long.early + 1e-30) > 0.1, `Decay 2 s still has a late tail (late/early ${long.late / (long.early + 1e-30)})`);
}


// 10i. Wet RMS stays roughly even across Decay and Blur (one broadband
// output gain from the Decay knob; Blur's smear is already DC-gain-1).
// With Damping 0 the math should land within ~3 dB. Default Damping keeps
// the tilt, so overall RMS can still move a few dB; it must stay a clear
// improvement over the uncompensated ~20 dB Decay span.
{
  function wetRms(gen, warmSec) {
    const warm = Math.round(sr * (warmSec || 2)), n = sr;
    let e = 0;
    for (let i = 0; i < warm + n; ++i) {
      const v = gen(i);
      const y = call('sample', h, v, v, 1);
      if (i >= warm) e += y * y;
    }
    return Math.sqrt(e / n);
  }
  function db(a, b) { return 20 * Math.log10((a + 1e-30) / (b + 1e-30)); }
  function series(kind, values, gen, extra) {
    const rows = [];
    for (const v of values) {
      call('reset', h);
      setup(h, Object.assign(kind === 'decay' ? {decay: v, blur: 0} : {decay: 4, blur: v}, extra));
      settle(h);
      const warmSec = kind === 'decay' ? Math.max(2, Math.min(v * 3, 2.5)) : 2;
      rows.push({v, rms: wetRms(gen, warmSec)});
    }
    const ref = rows.find(r => r.v === (kind === 'decay' ? 4 : 0)) || rows[0];
    for (const r of rows) r.vsRefDb = db(r.rms, ref.rms);
    const xs = rows.map(r => r.vsRefDb);
    return {rows: rows.map(r => ({v: r.v, vsRefDb: round(r.vsRefDb, 2)})), min: +Math.min(...xs).toFixed(2), max: +Math.max(...xs).toFixed(2), range: +(Math.max(...xs) - Math.min(...xs)).toFixed(2)};
  }
  const nz = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 0.6 - 0.3; };
  const saw = (i) => { const p = (i * 110 / sr) % 1; return (2 * p - 1) * 0.3; };
  const decays = [0, 0.25, 1, 4]; // 16/60 s cannot settle in a short test; the gain is the same formula
  const blurs = [0, 100, 1000];
  report.levelFlat = {
    decayNoise: series('decay', decays, nz, {damping: 0}),
    decaySaw: series('decay', decays, saw, {damping: 0}),
    blurNoise: series('blur', blurs, nz, {damping: 0}),
    blurSaw: series('blur', blurs, saw, {damping: 0}),
    decayNoiseDefaultDamping: series('decay', decays, nz, {damping: .6}),
    decaySawDefaultDamping: series('decay', decays, saw, {damping: .6}),
  };
  for (const name of ['decayNoise', 'decaySaw', 'blurNoise', 'blurSaw']) {
    const pack = report.levelFlat[name];
    assert.ok(pack.range < 3.5, `${name} wet RMS span ${pack.range.toFixed(2)} dB (target roughly within ~3 dB, Damping 0)`);
  }
  // Default Damping preserves the tilt, so total RMS still moves a little. Must stay far under the old ~21 dB span.
  for (const name of ['decayNoiseDefaultDamping', 'decaySawDefaultDamping']) {
    const pack = report.levelFlat[name];
    assert.ok(pack.range < 8, `${name} wet RMS span ${pack.range.toFixed(2)} dB (must stay a clear improvement over ~21 dB uncompensated)`);
  }
}


// 10j. Shimmer builds an octave ladder under a sustained tone; no blow-up; getters follow configure.
{
  const h = call('create');
  function bandPower(buf, loHz, hiHz) {
    const N = Math.min(2048, buf.length);
    let sum = 0;
    for (let k = 1; k < N / 2; k++) {
      const f = k * sr / N;
      if (f < loHz || f > hiHz) continue;
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) {
        const a = 2 * Math.PI * k * n / N;
        re += buf[n] * Math.cos(a);
        im -= buf[n] * Math.sin(a);
      }
      sum += re * re + im * im;
    }
    return sum;
  }
  function sustainBands(shimmer, interval) {
    setup(h, {decay: 4, damping: 0, pre: 0, build: 0, spread: 0, blur: 0, split: 0, shimmer, interval, width: 0});
    settle(h);
    const drive = Math.floor(1.2 * sr);
    for (let i = 0; i < drive; i++) {
      const x = 0.35 * Math.sin(2 * Math.PI * 220 * i / sr);
      call('sample', h, x, x, 1);
    }
    const buf = [];
    for (let i = 0; i < 2048; i++) {
      const x = 0.35 * Math.sin(2 * Math.PI * 220 * (drive + i) / sr);
      buf.push(call('sample', h, x, x, 1));
    }
    let peak = 0;
    for (const y of buf) { const a = Math.abs(y); if (a > peak) peak = a; }
    return {
      fund: bandPower(buf, 180, 260),
      oct: bandPower(buf, 400, 520),
      oct2: bandPower(buf, 820, 1000),
      peak,
    };
  }
  assert.equal(call('shimmer', h), 0);
  setup(h, {shimmer: 0.7, interval: 12});
  settle(h);
  assert.ok(Math.abs(call('shimmer', h) - 0.7) < 1e-9);
  assert.ok(Math.abs(call('interval', h) - 12) < 1e-9);
  const off = sustainBands(0, 12);
  const up = sustainBands(0.85, 12);
  const down = sustainBands(0.85, -12);
  report.shimmer = {
    off: {fund: round(off.fund, 4), oct: round(off.oct, 4), oct2: round(off.oct2, 4), peak: round(off.peak, 5)},
    up: {fund: round(up.fund, 4), oct: round(up.oct, 4), oct2: round(up.oct2, 4), peak: round(up.peak, 5)},
    down: {fund: round(down.fund, 4), oct: round(down.oct, 4), oct2: round(down.oct2, 4), peak: round(down.peak, 5)},
  };
  const offOct = off.oct / (off.fund + 1e-30);
  const upOct = up.oct / (up.fund + 1e-30);
  assert.ok(up.oct > off.oct * 10, `shimmer +12 should build absolute energy near 440 Hz (${up.oct} vs ${off.oct})`);
  assert.ok(up.oct2 > off.oct2 * 10, `shimmer +12 should also feed ~880 Hz (${up.oct2} vs ${off.oct2})`);
  assert.ok(up.fund < off.fund * 0.05, `shimmer +12 should drain the 220 Hz store into the ladder (${up.fund} vs ${off.fund})`);
  assert.ok(down.oct < up.oct * 0.05, `shimmer -12 should not build the rising ladder (${down.oct} vs up ${up.oct})`);
  assert.ok(up.peak < 8 && down.peak < 8 && off.peak < 8, `shimmer must not blow up (peaks ${off.peak} / ${up.peak} / ${down.peak})`);
  call('destroy', h);
}

// 10f. Smoothed per-sample sweeps of every knob over a sustained signal must not drop out or produce NaN.
{
  const mid = {decay: 4, damping: .6, dampHz: 2500, pre: 0, build: 60, width: 1, spread: 1, blur: 100, split: 0, shimmer: 0, interval: 12, hold: 0};
  const sweeps = [
    ['decay', 0, 60],
    ['damping', 0, 1],
    ['dampHz', 200, 16000],
    ['pre', 0, 300],
    ['build', 0, 2000],
    ['width', 0, 1],
    ['spread', 0, 4],
    ['blur', 0, 1000],
    ['split', 0, 1],
    ['shimmer', 0, 1],
    ['interval', -24, 24],
    ['hold', 0, 1],
  ];
  setup(h, mid);
  settle(h);
  const hop = 512;
  const tone = (i) => {
    const x = 0.2 * Math.sin(2 * Math.PI * 110 * i / sr);
    return [x, x];
  };
  // Establish a stable wet level, then the reference RMS of one hop.
  for (let i = 0; i < sr * 0.5; ++i) {
    const v = tone(i);
    assert.ok(Number.isFinite(call('sample', h, v[0], v[1], 1)));
  }
  let refE = 0;
  for (let i = 0; i < hop; ++i) {
    const v = tone(i);
    const y = call('sample', h, v[0], v[1], 1);
    assert.ok(Number.isFinite(y) && Number.isFinite(call('right', h)));
    refE += y * y;
  }
  const refRms = Math.sqrt(refE / hop);
  assert.ok(refRms > 1e-4, `sweep reference level is audible (${refRms})`);
  const floor = refRms * 10 ** (-30 / 20); // 30 dB below the settled wet; Decay 0 of a sustained tone is still the 1 s inject, about 23 dB down from Decay 4 s
  const per = {};
  let t = 0;
  function apply(p) {
    const hold = p.hold >= 0.5 ? 1 : 0;
    assert.equal(call('configure', h, 2048, p.decay, p.damping, p.dampHz, p.pre, p.build, p.width, p.spread, p.blur, p.split, p.shimmer, p.interval, hold, sr), 0);
  }
  function run(n, paramAt) {
    let silent = 0, worst = 0, block = 0, blockE = 0, nan = 0;
    for (let i = 0; i < n; ++i) {
      apply(paramAt(i / Math.max(n - 1, 1)));
      const v = tone(t++);
      const y = call('sample', h, v[0], v[1], 1);
      const r = call('right', h);
      if (!Number.isFinite(y) || !Number.isFinite(r) || call('error', h)) nan++;
      blockE += y * y;
      block++;
      if (block === hop) {
        const e = Math.sqrt(blockE / hop);
        const drop = e > 0 && refRms > 0 ? 20 * Math.log10(refRms / e) : 99;
        if (drop > worst) worst = drop;
        if (e < floor) silent++;
        block = 0; blockE = 0;
      }
    }
    return {silent, worstDb: +worst.toFixed(2), nan};
  }
  for (const [key, lo, hi] of sweeps) {
    const make = (x) => ({...mid, [key]: x});
    const n = Math.floor(sr * 0.35);
    run(Math.floor(sr * 0.1), () => mid); // brief settle at mid
    const down = run(n, (u) => make(mid[key] + (lo - mid[key]) * u));
    const up = run(n, (u) => make(lo + (hi - lo) * u));
    const back = run(n, (u) => make(hi + (mid[key] - hi) * u));
    const silent = down.silent + up.silent + back.silent;
    const nan = down.nan + up.nan + back.nan;
    const worstDb = Math.max(down.worstDb, up.worstDb, back.worstDb);
    per[key] = {silent, nan, worstDb};
    assert.equal(nan, 0, `sweep ${key}: NaN or error flag (${nan})`);
    assert.equal(silent, 0, `sweep ${key}: ${silent} near-silent hops (worst ${worstDb} dB below ref)`);
  }
  report.paramSweep = {refRms: +refRms.toFixed(5), floor: +floor.toFixed(5), per};
}

// 12. CPU (% of one core at 48 kHz) and memory.
report.cpuPercentOneCore = {};
for (const [size, overlap] of [[2048, 4], [4096, 4], [2048, 8], [16384, 4], [512, 16]]) {
  setup(h, {size, overlap}); settle(h);
  const n = sr * 4; let s = 0; const t0 = performance.now();
  for (let i = 0; i < n; ++i) { s += call('sample', h, noise() * .1, noise() * .1, .5); call('right', h); }
  const sec = (performance.now() - t0) / 1000;
  report.cpuPercentOneCore[`${size}/${overlap}x`] = +(sec / 4 * 100).toFixed(2);
}
report.cpuPercentWarbleFixes = {};
for (const [name, o] of [['baseline', {blur: 0, split: 0}], ['A', {blur: 60, split: 0}], ['B', {blur: 0, split: 1}], ['AB', {blur: 60, split: 1}]]) {
  setup(h, {size: 2048, overlap: 4, ...o}); settle(h);
  const n = sr * 4; let s = 0; const t0 = performance.now();
  for (let i = 0; i < n; ++i) { s += call('sample', h, noise() * .1, noise() * .1, .5); call('right', h); }
  report.cpuPercentWarbleFixes[name] = +((performance.now() - t0) / 1000 / 4 * 100).toFixed(2);
}
report.stateBytes = call('state_bytes');
report.stateMB = +(call('state_bytes') / 1048576).toFixed(2);
call('destroy', h);
console.log(JSON.stringify(report, null, 1));
console.log('spectral reverb: ok');