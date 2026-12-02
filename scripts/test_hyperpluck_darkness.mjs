// Darkness 1 is bit-identical to the pre-Darkness Hyperpluck bank,
// regardless of Stages or Shape. Also reports spectral centroid and a
// comb/sidelobe indicator for Darkness 16: Boxcar Stages 1 and 3 vs Window
// (32-voice exponential, detune 5 Hz for centroids).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wasmPath = path.join(root, "native_modules", "hyperpluck", "hyperpluck.wasm");
const goldenPath = path.join(root, "scripts", "fixtures", "hyperpluck-darkness1-golden.f64");

const mod = await WebAssembly.compile(fs.readFileSync(wasmPath));
const x = (await WebAssembly.instantiate(mod, {})).exports;
if (typeof x.soemdsp_hyperpluck_version === "function") {
  const ver = x.soemdsp_hyperpluck_version();
  if (ver < 8) {
    throw new Error(`expected hyperpluck version >= 8, got ${ver}`);
  }
}

const SR = 48000;

function heapF64() {
  return new Float64Array(x.memory.buffer);
}

function render(opts) {
  const h = x.soemdsp_hyperpluck_create();
  x.soemdsp_hyperpluck_set_seed(h, opts.seed ?? 0);
  const frames = opts.frames;
  x.soemdsp_hyperpluck_process_block(
    h,
    opts.frequencyHz ?? 100,
    SR,
    opts.detuneHz ?? 5,
    opts.voices ?? 7,
    opts.level ?? 1,
    opts.stereoMode ?? 0,
    opts.detuneAlgorithm ?? 6,
    opts.waveform ?? 1,
    opts.maxVoiceHz ?? 20000,
    opts.resetGate ?? 0,
    opts.phaseAlgorithm ?? 0,
    opts.phaseMultiply ?? 0,
    opts.morph ?? 0.5,
    opts.darkness ?? 1,
    opts.darknessStages ?? 3,
    opts.darknessShape ?? 0,
    frames
  );
  const ptrL = x.soemdsp_hyperpluck_block_output_left_ptr(h) >> 3;
  const ptrR = x.soemdsp_hyperpluck_block_output_right_ptr(h) >> 3;
  const ptrM = x.soemdsp_hyperpluck_block_output_mono_ptr(h) >> 3;
  const heap = heapF64();
  const L = heap.slice(ptrL, ptrL + frames);
  const R = heap.slice(ptrR, ptrR + frames);
  const M = heap.slice(ptrM, ptrM + frames);
  x.soemdsp_hyperpluck_destroy(h);
  return { L, R, M };
}

// --- bit-identity at Darkness 1, for every stage count and both shapes ---
const FRAMES = 2048;
const golden = fs.readFileSync(goldenPath);
const expect = new Float64Array(golden.buffer, golden.byteOffset, golden.byteLength / 8);
for (const stages of [1, 3, 6]) {
  for (const shape of [0, 1]) {
  const got = render({ frames: FRAMES, darkness: 1, darknessStages: stages, darknessShape: shape });
  const gotAll = new Float64Array(FRAMES * 3);
  gotAll.set(got.L, 0);
  gotAll.set(got.R, FRAMES);
  gotAll.set(got.M, FRAMES * 2);
  if (expect.length !== gotAll.length) {
    throw new Error(`golden length ${expect.length} != got ${gotAll.length}`);
  }
  let mismatches = 0;
  let first = -1;
  for (let i = 0; i < expect.length; i++) {
    if (expect[i] !== gotAll[i]) {
      if (first < 0) first = i;
      mismatches += 1;
    }
  }
  if (mismatches) {
    throw new Error(`Darkness 1 / Stages ${stages} / shape ${shape} is not bit-identical: ${mismatches} samples differ, first at ${first} expect=${expect[first]} got=${gotAll[first]}`);
  }
  const shapeName = shape === 0 ? "Boxcar" : "Window";
  console.log(`PASS Darkness 1 / Stages ${stages} / ${shapeName} is bit-identical to the pre-Darkness golden (2048 frames, L/R/Mono).`);
  }
}

// --- centroid over 4 s, 32 voices, exponential ---
function hann(n) {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
  return w;
}

function fftMagR(real) {
  const n = real.length;
  const n2 = n / 2;
  // Naive DFT is too slow; use iterative radix-2 FFT.
  const re = new Float64Array(real);
  const im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let j = 0; j < len / 2; j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + len / 2] * wr - im[i + j + len / 2] * wi;
        const vIm = re[i + j + len / 2] * wi + im[i + j + len / 2] * wr;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + len / 2] = uRe - vRe;
        im[i + j + len / 2] = uIm - vIm;
        const nwr = wr * wlenRe - wi * wlenIm;
        wi = wr * wlenIm + wi * wlenRe;
        wr = nwr;
      }
    }
  }
  const mag = new Float64Array(n2 + 1);
  for (let k = 0; k <= n2; k++) mag[k] = Math.hypot(re[k], im[k]);
  return mag;
}

function centroidHz(frame, window, sr) {
  const n = frame.length;
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = frame[i] * window[i];
  const mag = fftMagR(x);
  let num = 0, den = 0;
  const df = sr / n;
  for (let k = 0; k < mag.length; k++) {
    num += mag[k] * k * df;
    den += mag[k];
  }
  return den > 0 ? num / den : 0;
}

function meanIn(times, values, t0, t1) {
  let s = 0, n = 0;
  for (let i = 0; i < times.length; i++) {
    if (times[i] >= t0 && times[i] < t1) {
      s += values[i];
      n += 1;
    }
  }
  return n ? s / n : NaN;
}

function summarize(name, signal) {
  const windowN = 4096;
  const hop = 2400;
  const win = hann(windowN);
  const times = [];
  const cents = [];
  for (let a = 0; a + windowN <= signal.length; a += hop) {
    times.push((a + windowN * 0.5) / SR);
    cents.push(centroidHz(signal.subarray(a, a + windowN), win, SR));
  }
  const late = [];
  for (let i = 0; i < times.length; i++) if (times[i] >= 0.5) late.push(cents[i]);
  const mean = late.reduce((a, b) => a + b, 0) / late.length;
  const std = Math.sqrt(late.reduce((a, b) => a + (b - mean) ** 2, 0) / late.length);
  const ptp = Math.max(...late) - Math.min(...late);
  const rec = {
    name,
    early: meanIn(times, cents, 0.02, 0.15),
    mid: meanIn(times, cents, 0.8, 1.2),
    late: meanIn(times, cents, 3.4, 3.95),
    std,
    ptp,
  };
  const fmt = (v) => v.toFixed(1).padStart(7);
  console.log(
    `  ${name.padEnd(28)} early ${fmt(rec.early)}  mid ${fmt(rec.mid)}  late ${fmt(rec.late)}  std ${fmt(rec.std)}  ptp ${fmt(rec.ptp)} Hz`
  );
  return rec;
}

function renderLong(darkness, voices, detuneHz, darknessStages = 3, darknessShape = 0) {
  const maxBlock = x.soemdsp_hyperpluck_max_block_frames();
  const total = SR * 4;
  const L = new Float64Array(total);
  const h = x.soemdsp_hyperpluck_create();
  x.soemdsp_hyperpluck_set_seed(h, 0);
  let written = 0;
  while (written < total) {
    const n = Math.min(maxBlock, total - written);
    x.soemdsp_hyperpluck_process_block(
      h, 100, SR, detuneHz, voices, 1, 0, 6, 1, 20000, 0, 0, 0, 0.5, darkness, darknessStages, darknessShape, n
    );
    const ptrL = x.soemdsp_hyperpluck_block_output_left_ptr(h) >> 3;
    const heap = heapF64();
    L.set(heap.subarray(ptrL, ptrL + n), written);
    written += n;
  }
  x.soemdsp_hyperpluck_destroy(h);
  return L;
}

console.log("\nSpectral centroid, 32 voices, exponential, 100 Hz saw, detune 5 Hz, Darkness 16, 4 s, 48 kHz:");
summarize("Boxcar, Stages 1", renderLong(16, 32, 5, 1, 0));
summarize("Boxcar, Stages 3", renderLong(16, 32, 5, 3, 0));
summarize("Window", renderLong(16, 32, 5, 3, 1));

// Comb / sidelobe indicator: 1 voice, no detune, 100 Hz saw, Darkness 16.
// A boxcar of width 16 has zeros at 3 kHz, 6 kHz, ...; a smooth window should not.
function fftMag(signal) {
  let n = 1;
  while (n < signal.length) n <<= 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  re.set(signal);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let j = 0; j < len / 2; j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + len / 2] * wr - im[i + j + len / 2] * wi;
        const vIm = re[i + j + len / 2] * wi + im[i + j + len / 2] * wr;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + len / 2] = uRe - vRe;
        im[i + j + len / 2] = uIm - vIm;
        const nwr = wr * wlenRe - wi * wlenIm;
        wi = wr * wlenIm + wi * wlenRe;
        wr = nwr;
      }
    }
  }
  const mag = new Float64Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; k++) mag[k] = Math.hypot(re[k], im[k]);
  return { mag, n };
}

function bandPeakDb(mag, n, f0, f1, fund) {
  const k0 = Math.max(1, Math.floor(f0 * n / SR));
  const k1 = Math.min(mag.length - 1, Math.ceil(f1 * n / SR));
  let peak = 0;
  for (let k = k0; k <= k1; k++) if (mag[k] > peak) peak = mag[k];
  return 20 * Math.log10(Math.max(peak, 1e-18) / fund);
}

function reportComb(name, signal) {
  // Skip startup / FIR group delay; use 8192 samples (~0.17 s) from 0.2 s.
  const start = Math.floor(0.2 * SR);
  const nWin = 8192;
  const slice = signal.subarray(start, start + nWin);
  const win = hann(nWin);
  const x = new Float64Array(nWin);
  for (let i = 0; i < nWin; i++) x[i] = slice[i] * win[i];
  const { mag, n } = fftMag(x);
  const kFund = Math.round(100 * n / SR);
  const fund = mag[kFund] || 1e-18;
  const at3000 = bandPeakDb(mag, n, 2950, 3050, fund);
  const at4500 = bandPeakDb(mag, n, 4200, 4800, fund);
  const at6000 = bandPeakDb(mag, n, 5950, 6050, fund);
  const stopPeak = bandPeakDb(mag, n, 3500, 8000, fund);
  const fmt = (v) => (v >= 0 ? "+" : "") + v.toFixed(1);
  console.log(
    `  ${name.padEnd(22)} fund bin  3kHz ${fmt(at3000).padStart(7)}  4.5kHz ${fmt(at4500).padStart(7)}  6kHz ${fmt(at6000).padStart(7)}  stop 3.5-8k peak ${fmt(stopPeak).padStart(7)} dB rel fund`
  );
}

console.log("\nComb / sidelobe check, 1 voice, 0 detune, 100 Hz saw, Darkness 16 (dB vs fundamental):");
reportComb("Boxcar, Stages 1", renderLong(16, 1, 0, 1, 0));
reportComb("Boxcar, Stages 3", renderLong(16, 1, 0, 3, 0));
reportComb("Window", renderLong(16, 1, 0, 3, 1));

// HF artifact check: 2000 Hz sine (Sawmorph), Darkness ramp 2->32 over 1 s.
// Residual after removing the local 2000 Hz tone should stay close to Boxcar
// (Window used to spike to ~0.11 from kernel-length jumps + restarting fades).
function residual2000(sig, start) {
  const freq = 2000;
  const W = Math.round(SR / freq) * 2;
  const w = 2 * Math.PI * freq / SR;
  const out = new Float64Array(sig.length);
  for (let i = start; i < sig.length; i++) {
    const a0 = Math.max(0, i - W + 1);
    let sc = 0, ss = 0, cc = 0, s2 = 0, cs = 0;
    for (let k = a0; k < i + 1; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k);
      sc += sig[k] * c; ss += sig[k] * s;
      cc += c * c; s2 += s * s; cs += c * s;
    }
    const det = cc * s2 - cs * cs;
    const A = (s2 * sc - cs * ss) / det;
    const B = (cc * ss - cs * sc) / det;
    out[i] = sig[i] - (A * Math.cos(w * i) + B * Math.sin(w * i));
  }
  let sum = 0, peak = 0, n = 0;
  for (let i = start; i < out.length; i++) {
    sum += out[i] * out[i];
    n += 1;
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  return { rms: Math.sqrt(sum / n), peak };
}

function renderSineRamp(shape, block) {
  const total = SR;
  const L = new Float64Array(total);
  const h = x.soemdsp_hyperpluck_create();
  x.soemdsp_hyperpluck_set_seed(h, 0);
  let written = 0;
  while (written < total) {
    const n = Math.min(block, total - written);
    const d = 2 + 30 * (written / total);
    x.soemdsp_hyperpluck_process_block(
      h, 2000, SR, 0, 1, 1, 0, 6, 6, 20000, 0, 0, 0, 0, d, 3, shape, n
    );
    const ptrL = x.soemdsp_hyperpluck_block_output_left_ptr(h) >> 3;
    L.set(heapF64().subarray(ptrL, ptrL + n), written);
    written += n;
  }
  x.soemdsp_hyperpluck_destroy(h);
  return L;
}

console.log("\nSine residual (2000 Hz, Darkness 2->32 / 1 s) after removing the local tone:");
const startRes = Math.floor(0.08 * SR);
for (const [name, shape, block] of [
  ["Boxcar ramp/1", 0, 1],
  ["Window ramp/1", 1, 1],
  ["Boxcar ramp/64", 0, 64],
  ["Window ramp/64", 1, 64],
]) {
  const rec = residual2000(renderSineRamp(shape, block), startRes);
  console.log(`  ${name.padEnd(18)} rms ${rec.rms.toExponential(3)}  peak ${rec.peak.toExponential(3)}`);
  if (name.startsWith("Window") && rec.peak > 0.02) {
    throw new Error(`${name} residual peak ${rec.peak} is still clicky (expected << 0.02)`);
  }
}

console.log("\nAll Hyperpluck Darkness checks passed.");
