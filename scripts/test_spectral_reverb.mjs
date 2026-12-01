// Spectral Reverb (native_modules/spectral_reverb): calibration, decay vs setting, damping tilt, hold, pre-delay, build, width,
// size handoff, recovery, CPU and memory. Offline, standalone wasm. Prints the measurements it checks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
const wasm = process.argv[2] || new URL('../native_modules/spectral_reverb/spectral_reverb.wasm', import.meta.url);
const x = (await WebAssembly.instantiate(fs.readFileSync(wasm), {})).instance.exports;
const call = (k, ...a) => x['soemdsp_spectral_reverb_' + k](...a);
const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer, call('metadata_json'), call('metadata_json_size'))));
assert.deepEqual(meta.parameters.map(p => p.key), ['fftSize', 'hopMode', 'hold', 'decaySeconds', 'damping', 'dampingHz', 'preDelayMs', 'buildMs', 'width', 'mix']);
assert.ok(meta.parameters.every(p => p.tooltip && p.tooltip.length > 40), 'every parameter has a tips-panel description');
assert.equal(call('version'), 1);
const sr = 48000;
const defaults = {size: 2048, decay: 4, damping: .6, dampHz: 2500, pre: 20, build: 60, width: 1, hold: 0};
function setup(h, o) {
  const p = {...defaults, ...o};
  assert.equal(call('configure', h, p.size, p.decay, p.damping, p.dampHz, p.pre, p.build, p.width, p.hold, sr), 0);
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

// 4. Damping: high bands decay faster inside the decay (tilt grows with time), per the bin decay times.
report.damping = {};
for (const damping of [0, .3, .6, 1]) {
  setup(h, {decay: 4, damping, dampHz: 2500, pre: 0, build: 0}); settle(h); call('reset', h);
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
  if (damping > 0 && damping < 1) assert.ok(at(1) < -60 * (1 / binHi - 1 / binLo) * .8, `tilt grows: ${at(1)}`);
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

// 11. CPU (% of one core at 48 kHz) and memory.
report.cpuPercentOneCore = {};
for (const [size, overlap] of [[2048, 4], [4096, 4], [2048, 8], [16384, 4], [512, 16]]) {
  setup(h, {size, overlap}); settle(h);
  const n = sr * 4; let s = 0; const t0 = performance.now();
  for (let i = 0; i < n; ++i) { s += call('sample', h, noise() * .1, noise() * .1, .5); call('right', h); }
  const sec = (performance.now() - t0) / 1000;
  report.cpuPercentOneCore[`${size}/${overlap}x`] = +(sec / 4 * 100).toFixed(2);
}
report.stateBytes = call('state_bytes');
report.stateMB = +(call('state_bytes') / 1048576).toFixed(2);
call('destroy', h);
console.log(JSON.stringify(report, null, 1));
console.log('spectral reverb: ok');