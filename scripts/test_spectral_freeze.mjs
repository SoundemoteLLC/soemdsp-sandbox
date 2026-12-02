import assert from 'node:assert/strict';
import fs from 'node:fs';
const x = (await WebAssembly.instantiate(fs.readFileSync(new URL('../native_modules/spectral_freeze/spectral_freeze.wasm', import.meta.url)), {})).instance.exports;
const latency = x.soemdsp_spectral_freeze_latency();
assert.equal(latency, 4096);
const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer,
  x.soemdsp_spectral_freeze_metadata_json(), x.soemdsp_spectral_freeze_metadata_json_size())));
assert.ok(meta.parameters.every(p => p.tooltip));
assert.equal(x.soemdsp_spectral_freeze_version(), 9);
const freezeParam = meta.parameters.find(p => p.key === 'freeze');
assert.deepEqual(freezeParam.choices, ['Live', 'Frozen', 'Decay']);
assert.equal(freezeParam.max, '2');
const decayParam = meta.parameters.find(p => p.key === 'decaySeconds');
assert.equal(decayParam.min, '0.05');
assert.equal(decayParam.defaultValue, '4');
assert.equal(decayParam.max, '60');
assert.match(decayParam.tooltip, /T60/);
function render(h, n, rate, input, control) {
  const out = [new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; ++i) {
    const [l, r] = input(i), [gate, capture, decay, diffusion, spread, mix, mode = 0] = control(i);
    out[0][i] = x.soemdsp_spectral_freeze_sample(h, l, r, gate, capture, decay, diffusion, spread, mix, rate, mode);
    out[1][i] = x.soemdsp_spectral_freeze_right(h);
    assert.ok(Number.isFinite(out[0][i]) && Number.isFinite(out[1][i]));
  }
  return out;
}
const energy = (a, lo, hi) => a.slice(lo, hi).reduce((e, v) => e + v * v, 0);
function pitch(a, sr, lo, hi) {
  let crossings = 0;
  for (let i = lo + 1; i < hi; ++i) if (a[i - 1] <= 0 && a[i] > 0) ++crossings;
  return crossings * sr / (hi - lo);
}
for (const sr of [44100, 48000, 96000]) {
  const h = x.soemdsp_spectral_freeze_create(); assert.ok(h > 0);
  const live = render(h, 20000, sr, i => [0.1 * Math.sin(i * 0.11), 0.02 * Math.cos(i * 0.07)], () => [0, 0, 0, 0, 1, 1]);
  for (let i = latency; i < live[0].length; ++i) {
    assert.ok(Math.abs(live[0][i] - 0.1 * Math.sin((i - latency) * 0.11)) < 1e-8);
    assert.ok(Math.abs(live[1][i] - 0.02 * Math.cos((i - latency) * 0.07)) < 1e-8);
  }
  x.soemdsp_spectral_freeze_reset(h);
  const held = render(h, sr * 3, sr, i => {
    const v = i < sr / 2 ? 0.1 * Math.sin(2 * Math.PI * 440.1 * i / sr) : 0;
    return [v, v * 0.5];
  }, i => [i >= sr / 4 ? 1 : 0, 0, 0, 0, 0, 1]);
  assert.equal(x.soemdsp_spectral_freeze_held(h), 1);
  const e1 = energy(held[0], sr, sr * 2), e2 = energy(held[0], sr * 2, sr * 3);
  assert.ok(e1 > 0.01 && Math.abs(e2 / e1 - 1) < 0.05, 'infinite hold sustains after input stops');
  const measured = pitch(held[0], sr, sr, sr * 3);
  assert.ok(Math.abs(measured - 440.1) < 2, `phase advance retains pitch ${measured}`);
  let stereoError = 0;
  for (let i = sr; i < sr * 3; ++i) stereoError = Math.max(stereoError, Math.abs(held[1][i] - 0.5 * held[0][i]));
  assert.ok(stereoError < 1e-5, 'linked capture preserves stereo scaling');
  const release = render(h, latency + 10000, sr, () => [0, 0], () => [0, 0, 0, 0, 0, 1]);
  assert.equal(x.soemdsp_spectral_freeze_held(h), 0);
  assert.equal(energy(release[0], latency + 8000, release[0].length), 0);
  x.soemdsp_spectral_freeze_reset(h);
  const recapture = render(h, sr * 3, sr, i => {
    const hz = i < sr ? 220 : 660, v = Math.sin(2 * Math.PI * hz * i / sr) * 0.1;
    return [v, 0];
  }, i => [i >= sr / 4 ? 1 : 0, i === Math.floor(sr * 1.5) ? 1 : 0, 0, 0, 0, 1]);
  assert.ok(Math.abs(pitch(recapture[0], sr, sr * 2, sr * 3) - 660) < 3, 'one-sample Recapture is retained until hop');
  assert.equal(energy(recapture[1], 0, recapture[1].length), 0, 'no cross-channel leakage');
  // Unipolar trigger law: a Recapture pulse of any height recaptures (0.3 was ignored below the old 0.5 level) ...
  x.soemdsp_spectral_freeze_reset(h);
  const soft = render(h, sr * 3, sr, i => {
    const hz = i < sr ? 220 : 660, v = Math.sin(2 * Math.PI * hz * i / sr) * 0.1;
    return [v, 0];
  }, i => [i >= sr / 4 ? 1 : 0, i === Math.floor(sr * 1.5) ? 0.3 : 0, 0, 0, 0, 1]);
  assert.ok(Math.abs(pitch(soft[0], sr, sr * 2, sr * 3) - 660) < 3, 'a 0.3 Recapture pulse recaptures (unipolar trigger)');
  // ... and a rise of the Freeze gate while it is held (0.3 -> 0.6) captures again, a flat gate does not.
  x.soemdsp_spectral_freeze_reset(h);
  const swell = render(h, sr * 3, sr, i => {
    const hz = i < sr ? 220 : 660, v = Math.sin(2 * Math.PI * hz * i / sr) * 0.1;
    return [v, 0];
  }, i => [i < sr / 4 ? 0 : i < sr * 1.5 ? 0.3 : 0.6, 0, 0, 0, 0, 1]);
  assert.ok(Math.abs(pitch(swell[0], sr, sr * 2, sr * 3) - 660) < 3, 'a Freeze gate that rises while held captures again');
  x.soemdsp_spectral_freeze_reset(h);
  const flat = render(h, sr * 3, sr, i => {
    const hz = i < sr ? 220 : 660, v = Math.sin(2 * Math.PI * hz * i / sr) * 0.1;
    return [v, 0];
  }, i => [i < sr / 4 ? 0 : 0.3, 0, 0, 0, 0, 1]);
  assert.ok(Math.abs(pitch(flat[0], sr, sr * 2, sr * 3) - 220) < 3, 'a flat Freeze gate above 0 stays on the first capture');
  x.soemdsp_spectral_freeze_reset(h);
  const decay = render(h, sr * 3, sr, i => [i < sr / 2 ? 0.1 * Math.sin(i * 0.13) : 0, 0],
    i => [i >= sr / 4 ? 1 : 0, 0, 2, 0, 0, 1, 2]);
  assert.ok(energy(decay[0], sr * 2, sr * 3) < energy(decay[0], sr, sr * 2) * 0.05, 'Decay mode T60 releases held magnitudes');
  assert.equal(x.soemdsp_spectral_freeze_held(h), 1, 'Held reports Decay mode');
  x.soemdsp_spectral_freeze_reset(h);
  const silence = render(h, 20000, sr, () => [0, 0], () => [1, 0, 0, 1, 1, 1]);
  assert.equal(energy(silence[0], 0, 20000) + energy(silence[1], 0, 20000), 0);
  const memory = x.memory.buffer.byteLength;
  render(h, 12000, sr, i => [Math.sin(i), 0], () => [1, 0, 5000, 0.4, 1, 1]);
  assert.equal(x.memory.buffer.byteLength, memory);
  assert.equal(x.soemdsp_spectral_freeze_sample(h, NaN, 0, 1, 0, 0, 0, 0, 1, sr), 0);
  assert.equal(x.soemdsp_spectral_freeze_held(h), 0);
  x.soemdsp_spectral_freeze_destroy(h);
  console.log(`${sr}: Live latency, infinite capture, ${measured.toFixed(2)} Hz phase continuation, stereo, release, recapture, decay, silence and recovery pass.`);
}
for (const sr of [44100, 48000, 96000]) for (const length of [512,1024,2048,4096,8192,16384]) {
  const h = x.soemdsp_spectral_freeze_create();
  assert.equal(x.soemdsp_spectral_freeze_configure(h,length,20,0,0,0),0);
  const out = render(h,length+1000,sr,i => [Math.sin(i*0.1)*0.1,0],() => [0,0,0,0,0,1]);
  for (let i = length; i < out[0].length; ++i) assert.ok(Math.abs(out[0][i]-Math.sin((i-length)*0.1)*0.1)<1e-8);
  assert.equal(x.soemdsp_spectral_freeze_latency_for_handle(h),length);
  x.soemdsp_spectral_freeze_destroy(h);
}
{
  const sr=48000,h=x.soemdsp_spectral_freeze_create(), hold=()=>[1,0,0,0,0,1];
  render(h,sr,sr,i=>[Math.sin(2*Math.PI*440.1*i/sr)*0.1,0],hold);
  const count=x.soemdsp_spectral_freeze_capture_count(h), memory=x.memory.buffer.byteLength;
  for (const length of [512,16384,1024,8192,2048,4096]) {
    x.soemdsp_spectral_freeze_configure(h,length,20,0,0,0);
    const out=render(h,sr*2,sr,()=>[0,0],hold);
    assert.equal(x.soemdsp_spectral_freeze_fft_size(h),length);
    assert.equal(x.soemdsp_spectral_freeze_capture_count(h),count,'FFT edit must not recapture silent live input');
    assert.ok(energy(out[0],sr,sr*2)>1e-5,'FFT edit preserves held energy');
    const hz=pitch(out[0],sr,sr,sr*2);
    assert.ok(Math.abs(hz-440.1)<5,`held pitch after ${length} FFT remap: ${hz}`);
  }
  assert.equal(x.memory.buffer.byteLength,memory);
  x.soemdsp_spectral_freeze_destroy(h);
}
for (const sr of [44100,48000,96000]) {
  const h=x.soemdsp_spectral_freeze_create(), hold=()=>[1,0,0,0,0,1];
  render(h,sr,sr,()=>[0.1,0],hold);
  render(h,20000,sr,()=>[0.3,0],hold);
  const before=x.soemdsp_spectral_freeze_capture_count(h);
  x.soemdsp_spectral_freeze_configure(h,4096,200,0,1,0);
  const blend=render(h,sr,sr,()=>[0.3,0],hold)[0];
  assert.equal(x.soemdsp_spectral_freeze_capture_count(h),before+1,'UI count requests capture without a down/up pulse');
  let jump=0;
  for (let i=1;i<blend.length;++i) jump=Math.max(jump,Math.abs(blend[i]-blend[i-1]));
  assert.ok(jump < 0.2*1.6/(0.2*sr)+2e-5,`200 ms capture blend ${sr}: ${jump}`);
  assert.ok(Math.abs(blend.at(-1)-0.3)<1e-4);
  x.soemdsp_spectral_freeze_configure(h,4096,0,0,2,0);
  render(h,Math.floor(sr/2),sr,()=>[0.3,0],hold);
  assert.equal(x.soemdsp_spectral_freeze_capture_count(h),before+2,'successive UI requests all work');
  const unchanged=render(h,sr,sr,()=>[0.05,0],hold)[0];
  assert.ok(Math.abs(unchanged.at(-1)-0.3)<1e-4,'Refresh 0 remains frozen');
  x.soemdsp_spectral_freeze_configure(h,4096,20,10,2,0);
  const refresh=render(h,sr,sr,()=>[0.05,0],hold)[0];
  assert.ok(Math.abs(refresh.at(-1)-0.05)<0.002,`10 Hz refresh admits current level ${refresh.at(-1)}`);
  assert.equal(x.soemdsp_spectral_freeze_configure(h,123,20,0,2,0),-1);
  x.soemdsp_spectral_freeze_destroy(h);
}

{
  const sr = 48000, fft = 512, hop = fft / 4, blend = 0, rateHz = 2, period = Math.round(sr / rateHz);
  const sine = i => [0.1 * Math.sin(2 * Math.PI * 440 * i / sr), 0];
  function captureTimes(h, n, gateAt, recaptureHz) {
    assert.equal(x.soemdsp_spectral_freeze_configure(h, fft, blend, 0, 0, recaptureHz), 0);
    const times = [];
    let prev = 0;
    for (let i = 0; i < n; ++i) {
      const [l, r] = sine(i);
      x.soemdsp_spectral_freeze_sample(h, l, r, i >= gateAt ? 1 : 0, 0, 0, 0, 0, 1, sr);
      const c = x.soemdsp_spectral_freeze_capture_count(h);
      if (c !== prev) { times.push(i); prev = c; }
    }
    return times;
  }
  const gateAt = Math.floor(sr / 4);
  const h0 = x.soemdsp_spectral_freeze_create();
  const none = captureTimes(h0, sr * 2, gateAt, 0);
  assert.equal(none.length, 1, `Capture Rate 0 only captures on Freeze engage, got ${none}`);
  assert.ok(none[0] >= gateAt && none[0] < gateAt + hop, `first capture at hop boundary after engage, got ${none[0]}`);
  x.soemdsp_spectral_freeze_destroy(h0);

  const h = x.soemdsp_spectral_freeze_create();
  const times = captureTimes(h, sr * 3, gateAt, rateHz);
  assert.ok(times.length >= 5, `2 Hz over ~2.75 s after engage should recapture several times, got ${times}`);
  for (let k = 0; k < times.length; ++k) {
    const due = gateAt + k * period;
    assert.ok(times[k] >= due && times[k] < due + hop,
      `capture ${k} should land on the next hop after ${due}, got ${times[k]} (hop ${hop})`);
  }
  x.soemdsp_spectral_freeze_destroy(h);

  // Rate faster than warm + Capture Blend: requests coalesce into one capture at a time.
  const hFast = x.soemdsp_spectral_freeze_create();
  const fftFast = 4096, blendMs = 200, minGap = fftFast + Math.floor(sr * blendMs / 1000);
  assert.equal(x.soemdsp_spectral_freeze_configure(hFast, fftFast, blendMs, 0, 0, 20), 0);
  const fast = [];
  let prevFast = 0;
  const fastGate = Math.floor(sr / 4);
  for (let i = 0; i < sr * 2; ++i) {
    const [l, r] = sine(i);
    x.soemdsp_spectral_freeze_sample(hFast, l, r, i >= fastGate ? 1 : 0, 0, 0, 0, 0, 1, sr);
    const c = x.soemdsp_spectral_freeze_capture_count(hFast);
    if (c !== prevFast) { fast.push(i); prevFast = c; }
  }
  assert.ok(fast.length >= 2 && fast.length <= 8, `20 Hz should coalesce to a handful of captures in 1.75 s, got ${fast.length} at ${fast}`);
  for (let k = 1; k < fast.length; ++k) {
    assert.ok(fast[k] - fast[k - 1] >= minGap - fftFast / 4,
      `coalesced interval ${fast[k] - fast[k - 1]} should be at least about warm+blend (${minGap})`);
  }
  x.soemdsp_spectral_freeze_destroy(hFast);

  // Timer phase resets when Freeze is re-engaged, not leftover from the previous hold.
  const hReset = x.soemdsp_spectral_freeze_create();
  assert.equal(x.soemdsp_spectral_freeze_configure(hReset, fft, blend, 0, 0, rateHz), 0);
  const releaseAt = gateAt + Math.floor(period * 0.6);
  const reengageAt = releaseAt + Math.floor(sr * 0.1);
  const resetTimes = [];
  let prevReset = 0;
  for (let i = 0; i < sr * 2; ++i) {
    const gate = (i >= gateAt && i < releaseAt) || i >= reengageAt ? 1 : 0;
    const [l, r] = sine(i);
    x.soemdsp_spectral_freeze_sample(hReset, l, r, gate, 0, 0, 0, 0, 1, sr);
    const c = x.soemdsp_spectral_freeze_capture_count(hReset);
    if (c !== prevReset) { resetTimes.push(i); prevReset = c; }
  }
  const afterReengage = resetTimes.filter(t => t >= reengageAt);
  assert.ok(afterReengage.length >= 2, `re-engage should capture immediately then one period later, got ${resetTimes}`);
  assert.ok(afterReengage[0] >= reengageAt && afterReengage[0] < reengageAt + hop, `re-engage capture ${afterReengage[0]}`);
  const due = reengageAt + period;
  assert.ok(afterReengage[1] >= due && afterReengage[1] < due + hop,
    `timer reset: next periodic capture should be one period after re-engage (${due}), got ${afterReengage[1]}`);
  const leftover = gateAt + period;
  assert.ok(afterReengage[1] > leftover + hop, `must not fire on the leftover pre-release phase at ${leftover}`);
  x.soemdsp_spectral_freeze_destroy(hReset);
  // Above the hop rate with Capture Blend 0: one capture per hop, no backlog.
  const hHop = x.soemdsp_spectral_freeze_create();
  const fftHop = 512, hopN = fftHop / 4, hopHz = sr / hopN;
  assert.equal(x.soemdsp_spectral_freeze_configure(hHop, fftHop, 0, 0, 0, 3000), 0);
  const hopTimes = captureTimes(hHop, sr, Math.floor(sr / 8), 3000);
  const first = hopTimes[0];
  const afterWarm = hopTimes.filter(t => t >= first + fftHop);
  assert.ok(afterWarm.length >= (sr - first - fftHop) / hopN - 2,
    `3000 Hz at 512/4x (hop ${hopHz} Hz) should capture every hop after warmup, got ${afterWarm.length} at ${afterWarm.slice(0, 8)}...`);
  for (let k = 1; k < afterWarm.length; ++k) {
    const gap = afterWarm[k] - afterWarm[k - 1];
    assert.ok(gap >= hopN && gap <= hopN * 2,
      `above-hop-rate gap ${gap} should be one hop (${hopN}), not a backlog`);
  }
  x.soemdsp_spectral_freeze_destroy(hHop);

  // High rate with a long Capture Blend still coalesces (no overlapping handoffs).
  const hBlend = x.soemdsp_spectral_freeze_create();
  const fftBlend = 4096, longBlend = 200, minBlendGap = fftBlend + Math.floor(sr * longBlend / 1000);
  assert.equal(x.soemdsp_spectral_freeze_configure(hBlend, fftBlend, longBlend, 0, 0, 3000), 0);
  const blendTimes = [];
  let prevBlend = 0;
  const blendGate = Math.floor(sr / 4);
  for (let i = 0; i < sr * 2; ++i) {
    const [l, r] = sine(i);
    x.soemdsp_spectral_freeze_sample(hBlend, l, r, i >= blendGate ? 1 : 0, 0, 0, 0, 0, 1, sr);
    const c = x.soemdsp_spectral_freeze_capture_count(hBlend);
    if (c !== prevBlend) { blendTimes.push(i); prevBlend = c; }
  }
  assert.ok(blendTimes.length >= 2 && blendTimes.length <= 8,
    `3000 Hz with 200 ms blend should coalesce, got ${blendTimes.length} at ${blendTimes}`);
  for (let k = 1; k < blendTimes.length; ++k) {
    assert.ok(blendTimes[k] - blendTimes[k - 1] >= minBlendGap - fftBlend / 4,
      `blended high-rate interval ${blendTimes[k] - blendTimes[k - 1]} should be at least about warm+blend (${minBlendGap})`);
  }
  x.soemdsp_spectral_freeze_destroy(hBlend);

  console.log('Capture Rate: 2 Hz lands on hop boundaries, 0 stays quiet, 20 Hz and 3000 Hz coalesce with blend, 3000 Hz captures every hop when blend is 0, Freeze re-engage resets the timer.');
}
console.log('All FFT sizes/latencies, held-spectrum remapping, UI Recapture counts, Capture Blend and real-Hz Refresh pass.');

// T60 at the slider minimum, Frozen↔Decay continuity, Live+high-gate = Frozen, and face inactive rules.
{
  // Capture first in Frozen so the hold is at full level, then switch to Decay at 0.05 s T60.
  // Engaging Decay immediately would fade during the FFT warm-up, leaving nothing to measure.
  const sr = 48000, fft = 4096, hop = fft / 4;
  const tone = (i) => {
    const v = 0.2 * Math.sin(2 * Math.PI * 440 * i / sr);
    return [v, 0];
  };
  const h = x.soemdsp_spectral_freeze_create();
  assert.equal(x.soemdsp_spectral_freeze_configure(h, fft, 0, 0, 0, 0), 0);
  const engage = fft + hop;
  let heldAt = -1;
  let i = 0;
  const warmLimit = engage + fft + hop * 8;
  for (; i < warmLimit; ++i) {
    const [l, r] = tone(i);
    x.soemdsp_spectral_freeze_sample(h, l, r, i >= engage ? 1 : 0, 0, 0.05, 0, 0, 1, sr, 1);
    if (heldAt < 0 && x.soemdsp_spectral_freeze_held(h) === 1) heldAt = i;
    if (heldAt >= 0 && i >= heldAt + hop * 2) break;
  }
  assert.ok(heldAt > 0, 'Frozen hold is ready before the min-T60 switch');
  const captures = x.soemdsp_spectral_freeze_capture_count(h);
  const switchAt = i + 1;
  // Decay is applied per analysis hop and heard through 4x OLA, so a 0.05 s T60
  // needs about one FFT window (4096 samples) to show up fully in the output.
  const hops = 8, tail = hop * hops;
  const y = new Float64Array(tail);
  for (let k = 0; k < tail; ++k, ++i) {
    const [l, r] = tone(i);
    y[k] = x.soemdsp_spectral_freeze_sample(h, l, r, 1, 0, 0.05, 0, 0, 1, sr, 2);
  }
  assert.equal(x.soemdsp_spectral_freeze_held(h), 1, 'Decay at min T60 stays Held after the fade');
  assert.equal(x.soemdsp_spectral_freeze_capture_count(h), captures, 'min T60 switch does not recapture');
  const hopEnergy = [];
  for (let w = 0; w < hops; ++w) hopEnergy.push(energy(y, w * hop, (w + 1) * hop));
  assert.ok(hopEnergy[0] > 1, `min T60 first hop has energy ${hopEnergy[0]}`);
  for (let w = 1; w < hops; ++w) {
    assert.ok(hopEnergy[w] <= hopEnergy[w - 1] + 1e-9, `min T60 not monotonic at hop ${w}: ${hopEnergy}`);
  }
  assert.ok(hopEnergy[hops - 1] < hopEnergy[0] * 0.05, `min T60 should be far down after one window: ${hopEnergy}`);
  x.soemdsp_spectral_freeze_destroy(h);
  console.log(`monotonic T60 0.05 s hop energies ${hopEnergy.map(e => e.toExponential(2)).join(', ')}`);
}
{
  const sr = 48000, fft = 4096, hop = fft / 4, t60 = 0.5;
  const tone = (i) => {
    const v = 0.15 * Math.sin(2 * Math.PI * 440 * i / sr);
    return [v, 0];
  };
  const h = x.soemdsp_spectral_freeze_create();
  assert.equal(x.soemdsp_spectral_freeze_configure(h, fft, 20, 0, 0, 0), 0);
  const engage = fft + hop;
  const switchAt = engage + Math.floor(sr * 0.4);
  const n = switchAt + Math.floor(sr * 0.6);
  const y = new Float64Array(n);
  let capturesAtSwitch = 0;
  for (let i = 0; i < n; ++i) {
    const [l, r] = tone(i);
    const gate = i >= engage ? 1 : 0;
    const mode = i >= switchAt ? 2 : 1;
    y[i] = x.soemdsp_spectral_freeze_sample(h, l, r, gate, 0, t60, 0, 0, 1, sr, mode);
    if (i === switchAt) capturesAtSwitch = x.soemdsp_spectral_freeze_capture_count(h);
  }
  assert.equal(x.soemdsp_spectral_freeze_capture_count(h), capturesAtSwitch, 'Frozen→Decay does not recapture');
  const eBefore = energy(y, switchAt - hop, switchAt);
  const eAfter = energy(y, switchAt, switchAt + hop);
  // The first hop barely moves (OLA); a jump would be a collapse or a recapture spike.
  assert.ok(eBefore > 1e-6 && eAfter / eBefore > 0.85 && eAfter / eBefore <= 1.02,
    `Frozen→Decay starts from the current level (ratio ${eAfter / eBefore}), not a jump`);
  const eLater = energy(y, switchAt + Math.floor(sr * 0.4), switchAt + Math.floor(sr * 0.5));
  assert.ok(eLater < eAfter * 0.5, 'Decay continues after the Frozen→Decay switch');
  // Mid-fade Decay→Frozen should hold the already-decayed level (after OLA flushes).
  x.soemdsp_spectral_freeze_reset(h);
  assert.equal(x.soemdsp_spectral_freeze_configure(h, fft, 0, 0, 0, 0), 0);
  let heldAt = -1;
  let i = 0;
  for (; i < engage + fft + hop * 8; ++i) {
    const [l, r] = tone(i);
    x.soemdsp_spectral_freeze_sample(h, l, r, i >= engage ? 1 : 0, 0, t60, 0, 0, 1, sr, 1);
    if (heldAt < 0 && x.soemdsp_spectral_freeze_held(h) === 1) heldAt = i;
    if (heldAt >= 0 && i >= heldAt + hop * 2) break;
  }
  assert.ok(heldAt > 0, 'Frozen hold is ready before Decay→Frozen');
  const decayFor = Math.floor(sr * 0.15);
  const decayFrom = i + 1;
  const holdFrom = decayFrom + decayFor;
  const n2 = holdFrom + fft + hop * 5;
  const y2 = new Float64Array(n2);
  let capturesAtHold = 0;
  for (i = 0; i < n2; ++i) {
    const [l, r] = tone(i);
    const gate = i >= engage ? 1 : 0;
    const mode = i < decayFrom ? 1 : i < holdFrom ? 2 : 1;
    y2[i] = x.soemdsp_spectral_freeze_sample(h, l, r, gate, 0, t60, 0, 0, 1, sr, mode);
    if (i === holdFrom) capturesAtHold = x.soemdsp_spectral_freeze_capture_count(h);
  }
  assert.equal(x.soemdsp_spectral_freeze_capture_count(h), capturesAtHold, 'Decay→Frozen does not recapture');
  const eBeforeDecay = energy(y2, decayFrom - hop, decayFrom);
  const eFade = energy(y2, holdFrom - hop, holdFrom);
  const flush = holdFrom + fft;  // one analysis window of OLA after the freeze
  const eHeld1 = energy(y2, flush, flush + hop);
  const eHeld2 = energy(y2, flush + hop * 4, flush + hop * 5);
  assert.ok(eFade > 1e-4 && eFade < eBeforeDecay * 0.9, `Decay should have started before the freeze (${eBeforeDecay} → ${eFade})`);
  assert.ok(eHeld1 > 1e-4 && Math.abs(eHeld2 / eHeld1 - 1) < 0.08, `Decay→Frozen holds the current level (${eHeld1}, ${eHeld2})`);
  assert.ok(eHeld1 < eBeforeDecay * 0.9, 'Decay→Frozen does not jump back up to the pre-decay level');
  x.soemdsp_spectral_freeze_destroy(h);
  console.log(`Frozen↔Decay continuity: drop ratio ${(eAfter / eBefore).toFixed(3)}, then hold ratio ${(eHeld2 / eHeld1).toFixed(3)}`);
}
{
  // Live + high gate is Frozen: a finite Decay slider must not fade.
  const sr = 48000, h = x.soemdsp_spectral_freeze_create();
  assert.equal(x.soemdsp_spectral_freeze_configure(h, 4096, 20, 0, 0, 0), 0);
  const out = render(h, sr * 3, sr, i => {
    const v = i < sr / 2 ? 0.1 * Math.sin(2 * Math.PI * 440.1 * i / sr) : 0;
    return [v, 0];
  }, i => [i >= sr / 4 ? 1 : 0, 0, 0.05, 0, 0, 1, 0]);
  assert.equal(x.soemdsp_spectral_freeze_held(h), 1, 'Live + high gate reports Held (Frozen)');
  const e1 = energy(out[0], sr, sr * 2), e2 = energy(out[0], sr * 2, sr * 3);
  assert.ok(e1 > 0.01 && Math.abs(e2 / e1 - 1) < 0.05, 'Live + high gate ignores Decay and holds forever');
  x.soemdsp_spectral_freeze_destroy(h);
}
{
  const src = fs.readFileSync(new URL('../public/node-graph-module-face.js', import.meta.url), 'utf8');
  const m = src.match(/const NODE_GRAPH_FACE_INACTIVE_PARAMS = Object\.freeze\(\{[\s\S]*?\n\}\);/);
  assert.ok(m, 'NODE_GRAPH_FACE_INACTIVE_PARAMS is present');
  const table = Function(`"use strict"; return ${m[0]
    .replace('const NODE_GRAPH_FACE_INACTIVE_PARAMS = ', '')
    .replace(/Object\.freeze\(/g, '(')};`)();
  const inactive = (type, param, settings) => {
    const rules = table[type]?.[param];
    if (!rules) return false;
    return rules.anyOf.some((rule) => rule.values.includes(settings[rule.when]));
  };
  assert.equal(inactive('spectralFreeze', 'decaySeconds', { freeze: 0 }), true);
  assert.equal(inactive('spectralFreeze', 'decaySeconds', { freeze: 1 }), true);
  assert.equal(inactive('spectralFreeze', 'decaySeconds', { freeze: 2 }), false);
{
  const hz = x.soemdsp_spectral_freeze_follow_to_refresh_hz;
  assert.equal(hz(0), 0, 'Follow 0% is no follow');
  assert.equal(hz(-1), 0);
  assert.ok(Math.abs(hz(0.4) - 160 * 0.4 ** 3) < 1e-9, `40% is 10.24 Hz, got ${hz(0.4)}`);
  assert.ok(Math.abs(hz(0.5) - 20) < 1e-9, `50% is 20 Hz, got ${hz(0.5)}`);
  assert.ok(Math.abs(hz(1) - 160) < 1e-9, `100% is 160 Hz, got ${hz(1)}`);
  assert.ok(Math.abs(hz(2) - 160) < 1e-9, 'Follow above 100% clamps to 160 Hz');
  const defs = fs.readFileSync(new URL('../public/node-graph-module-definitions.js', import.meta.url), 'utf8');
  const block = defs.slice(defs.indexOf('  spectralFreeze: {'), defs.indexOf('  spectralBlur: {'));
  assert.match(block, /kind: "group", label: "Capture", choices: \[\]/);
  assert.match(block, /params: \[\["captureHz", "Rate"\], \["captureBlendMs", "Blend"\], \["follow", "Follow"\]\]/);
  assert.doesNotMatch(block, /snapshotHz|Snapshot Rate/);
  const cap = block.slice(block.indexOf('"key": "captureHz"'), block.indexOf('"key": "decaySeconds"'));
  assert.match(cap, /"max": "3000"/);
  assert.match(cap, /"mid": "200"/);
  assert.match(cap, /one snapshot per hop/);

  assert.doesNotMatch(block, /refreshHz|recaptureHz|Refresh Rate|Recapture Rate/);
  assert.doesNotMatch(defs, /refreshHz|["']recaptureHz["']/);
}

  for (const param of ['recapture', 'captureHz', 'follow', 'captureBlendMs', 'diffusion', 'stereoSpread', 'mix']) {
    assert.equal(inactive('spectralFreeze', param, { freeze: 0 }), false, `${param} stays enabled in Live (wired gate can hold)`);
    assert.equal(inactive('spectralFreeze', param, { freeze: 1 }), false);
    assert.equal(inactive('spectralFreeze', param, { freeze: 2 }), false);
  }
  console.log('Face inactive: Decay is striped in Live and Frozen, enabled in Decay; other held controls stay available.');
}
