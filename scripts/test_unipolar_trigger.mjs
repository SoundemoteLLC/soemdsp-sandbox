// The unipolar trigger (library/include/soemdsp/trigger/trigger.h): every Trigger / Clock / Reset input fires on any
// sample where |x| rises (velocity = the rise) or x crosses up through 0 (velocity = x). Checked through the standalone
// Trigger Counter (hits = Count x Count Max) and Delayed Trigger wasm builds, plus Sample & Hold's Clock.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = async (name) => (await WebAssembly.instantiate(fs.readFileSync(path.join(root, `native_modules/${name}/${name}.wasm`)), {})).instance.exports;

const counter = await load("trigger_counter");
const MAX = 64;
const hitsOf = (trig, reset = null) => {
  const h = counter.soemdsp_trigger_counter_create();
  assert.ok(h > 0, "Trigger Counter instance");
  for (let i = 0; i < trig.length; i += 1) {
    counter.soemdsp_trigger_counter_sample(h, trig[i], reset ? reset[i] : 0, MAX, 1, 0.001, 1, 48000);
  }
  const hits = Math.round(counter.soemdsp_trigger_counter_count(h) * MAX);
  counter.soemdsp_trigger_counter_destroy(h);
  return hits;
};

const cases = [
  ["a step 0 -> 1 held is one hit", [0, 1, 1, 1, 0], 1],
  ["0.1 -> 0.2 -> 0.1 -> 0.2: three hits (the 0 -> 0.1 crossing, and each rise)", [0, 0.1, 0.2, 0.1, 0.2], 3],
  ["negative magnitude growing hits: 0 -> -0.1 -> -0.2, falling back does not", [0, -0.1, -0.2, -0.1, 0], 2],
  ["a bipolar square fires once per cycle on its upward edge", [0, 1, -1, 1, -1, 1, -1], 3],
  ["no hysteresis: 0.6 -> 0.45 -> 0.55 hits again on the small rise", [0, 0.6, 0.45, 0.55], 2],
  ["a falling signal never hits", [0, 0, 0, 0], 0],
  ["an upward crossing from below zero hits: -0.2 -> 0.5", [-0.2, 0.5], 2],
  ["a ramp hits on every sample", [0, 0.01, 0.2, 0.8], 3],
];
for (const [name, trig, want] of cases) {
  const got = hitsOf(trig);
  assert.equal(got, want, `${name} (got ${got}, want ${want})`);
}

// Reset is the same law: a Reset that rises zeroes the count.
const reset = [0, 0, 0, 0, 1, 1, 1];
const trig = [0, 1, 0, 1, 0, 0, 0];
assert.equal(hitsOf(trig, reset), 0, "Reset hit zeroes the Trigger Counter");

// Delayed Trigger: no Threshold argument any more; a small rise on a held trigger restarts it.
const delayed = await load("delayed_trigger");
const pulses = (trig) => {
  const h = delayed.soemdsp_delayed_trigger_create();
  let count = 0;
  let prev = 0;
  for (let i = 0; i < trig.length; i += 1) {
    const out = delayed.soemdsp_delayed_trigger_sample(h, trig[i], 0, 0, 0.001, 1, 1000);
    if (out > 0 && !(prev > 0)) count += 1;
    prev = out;
  }
  delayed.soemdsp_delayed_trigger_destroy(h);
  return count;
};
assert.equal(pulses([0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]), 1, "Delayed Trigger: a held gate fires one pulse");
assert.equal(pulses([0, 0.5, 0, 0, 0, 0.5, 0, 0, 0, 0.5, 0, 0, 0, 0, 0]), 3, "Delayed Trigger: each rise of |x| fires a pulse");

// Sample & Hold Clock: no Threshold argument; a rise of |Clock| latches.
const sh = await load("sample_hold");
const firedBy = (clock) => {
  const h = sh.soemdsp_sample_hold_create();
  let fired = 0;
  for (const c of clock) {
    sh.soemdsp_sample_hold_sample(h, 0.5, c, 0, 48000, 1, 1, 1, 0, 0, 0, 0);
    if (sh.soemdsp_sample_hold_fired(h) > 0.5) fired += 1;
  }
  sh.soemdsp_sample_hold_destroy(h);
  return fired;
};
const base = firedBy([0, 0, 0, 0, 0]);
const rises = firedBy([0, 0.3, 0.3, 0.2, 0.9]) - base;
assert.equal(rises, 2, `Sample & Hold: Clock hits on 0 -> 0.3 and 0.2 -> 0.9 only (got ${rises}, want 2)`);

// Surge Oscillator Sync: fires on the unipolar trigger (a swell of |Sync| hits too); the built-in master fires once per cycle.
const surge = await load("surge_oscillator");
const SR = 48000;
const syncsOf = (sync, syncFreq = 0) => {
  const h = surge.soemdsp_surge_oscillator_create();
  let n = 0;
  for (const v of sync) {
    surge.soemdsp_surge_oscillator_sample(h, 220, SR, v == null ? 0 : v, v == null ? 0 : 1, syncFreq, 0, 1);
    if (surge.soemdsp_surge_oscillator_synced(h) > 0.5) n += 1;
  }
  surge.soemdsp_surge_oscillator_destroy(h);
  return n;
};
assert.equal(syncsOf([0, 0.5, 0.5, 1, 0.4, 0]), 2, "Surge Sync: a rise 0 -> 0.5 and a swell 0.5 -> 1 each reset (0.4 -> 0 does not)");
assert.equal(syncsOf([0, -0.5, -1, -0.2, 0]), 2, "Surge Sync: |Sync| growing through negative values resets");
assert.equal(syncsOf([0, 0, 0, 0]), 0, "Surge Sync: silence never resets");
const internal = syncsOf(new Array(320).fill(null), SR / 32);
assert.ok(internal >= 9 && internal <= 11, `Surge internal master resets once per cycle (320 samples at SR/32: ${internal} resets, want 10)`);

console.log("unipolar trigger: ok");