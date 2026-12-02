import assert from 'node:assert/strict';
import fs from 'node:fs';
const wasm = process.argv[2] || new URL('../native_modules/delay_effect/delay_effect.wasm', import.meta.url);
const x = (await WebAssembly.instantiate(fs.readFileSync(wasm), {})).instance.exports;
const call = (k, ...a) => x['soemdsp_delay_effect_' + k](...a);
const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer, call('metadata_json'), call('metadata_json_size'))));
assert.equal(call('version'), 8);
assert.ok(meta.parameters.some(p => p.key === 'shimmer'));
assert.ok(meta.parameters.some(p => p.key === 'interval'));
assert.equal(meta.parameters.find(p => p.key === 'shimmer').defaultValue, 0);
assert.equal(meta.parameters.find(p => p.key === 'interval').defaultValue, 12);
const sr = 48000;

function fresh() {
  const h = call('create');
  assert.ok(h > 0);
  return h;
}

function run(h, shimmer, interval, feedback = 0.8, time = 0.15) {
  const warm = Math.floor((time + 0.05) * sr) + 8;
  for (let i = 0; i < warm; i++) call('sample', h, 0, time, feedback, 1, 1, 0, 0, 0, 0, shimmer, interval, 1, sr);
  // 40 ms tone burst at 220 Hz
  const burst = Math.floor(0.04 * sr);
  for (let i = 0; i < burst; i++) {
    const x = 0.5 * Math.sin(2 * Math.PI * 220 * i / sr);
    call('sample', h, x, time, feedback, 1, 1, 0, 0, 0, 0, shimmer, interval, 1, sr);
  }
  const wet = new Float64Array(Math.floor(0.85 * sr));
  for (let i = 0; i < wet.length; i++) {
    call('sample', h, 0, time, feedback, 1, 1, 0, 0, 0, 0, shimmer, interval, 1, sr);
    wet[i] = call('wet', h);
  }
  return wet;
}

function zcr(buf, start, end) {
  let c = 0;
  for (let i = start + 1; i < end; i++) if ((buf[i - 1] >= 0) !== (buf[i] >= 0)) c++;
  return c / ((end - start) / sr);
}
function peakAbs(buf) {
  let p = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > p) p = a;
  }
  return p;
}

const d = Math.floor(0.15 * sr);
const win = Math.floor(0.035 * sr);
const hOff = fresh();
const off = run(hOff, 0, 12);
call('destroy', hOff);
const hUp = fresh();
const up = run(hUp, 0.95, 12);
call('destroy', hUp);
const hDown = fresh();
const down = run(hDown, 0.95, -12);
call('destroy', hDown);

const off1 = zcr(off, d, d + win), off3 = zcr(off, 3 * d, 3 * d + win);
const up1 = zcr(up, d, d + win), up3 = zcr(up, 3 * d, 3 * d + win);
const down1 = zcr(down, d, d + win), down3 = zcr(down, 3 * d, 3 * d + win);
const peak = Math.max(peakAbs(up), peakAbs(down), peakAbs(off));

const hA = fresh();
const a = run(hA, 0, 12);
call('destroy', hA);
const hB = fresh();
const b = run(hB, 0, -24);
call('destroy', hB);
let maxDiff = 0;
for (let i = 0; i < a.length; i++) {
  const dlt = Math.abs(a[i] - b[i]);
  if (dlt > maxDiff) maxDiff = dlt;
}

const report = { zcr: {off1, off3, up1, up3, down1, down3}, peak, shimmer0Identity: maxDiff };
console.log(JSON.stringify(report, null, 2));
assert.ok(up3 > off3 * 2, `delay shimmer +12 should raise late-echo ZCR vs off (${up3} vs ${off3})`);
assert.ok(up3 > up1 * 1.2, `delay shimmer +12 should raise ZCR by echo 3 (${up3} vs ${up1})`);
// Pitch-down grains add some grain hash; require late echo ZCR still well below the +12 case and peak sane.
assert.ok(down3 < up3 * 0.6, `delay shimmer -12 late ZCR should stay below +12 (${down3} vs ${up3})`);
assert.ok(maxDiff < 1e-6, `shimmer 0 must be interval-invariant (${maxDiff})`);
assert.ok(peak < 8, `delay shimmer must not blow up (peak ${peak})`);
assert.ok(Math.abs(off3 - off1) / (off1 + 1e-9) < 0.4, `no-shimmer ZCR should stay similar (${off1} vs ${off3})`);
console.log('delay shimmer: ok');
