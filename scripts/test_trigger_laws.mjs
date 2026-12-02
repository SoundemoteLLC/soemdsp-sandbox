// The trigger laws (library/include/soemdsp/trigger/trigger.h, docs/GATES_TRIGGERS.md, TRIGGER-LAW-SWITCH-1):
// one detector, dynamic_trigger_hit, running the patch's law from the Command Center Trigger switch:
// 1 Unipolar (default), 2 Rising only, 3 Bipolar, 4 Absolute (Unipolar's hits, always a positive height). Checks, in order:
//   1. the helper itself (a throwaway wasm of scripts/test_trigger_laws.cpp): the worked examples for all three laws,
//      velocity >= 0, 0..1 gates identical under every law, the -1..1 antialiased square;
//   2. the JS twin nodeGraphDynamicTriggerHit (node-graph-shared-dsp-helpers.js) on the same table;
//   3. standalone module wasms (Trigger Counter, Delayed Trigger, Sample & Hold Clock, Surge Sync) via soemdsp_trigger_set_law;
//   4. the combined wasm (live audio): soemdsp_graph_set_trigger_law reaches a module in another translation unit.
//   node scripts/test_trigger_laws.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const UNI = 1, RISE = 2, BI = 3, ABS = 4;
const LAWS = [UNI, RISE, BI, ABS];
const NAME = { [UNI]: "Unipolar", [RISE]: "Rising only", [BI]: "Bipolar", [ABS]: "Absolute" };

// 1. The helper.
const clang = [process.env.CLANG, "C:\\Program Files\\LLVM\\bin\\clang++.exe", "clang++"].filter(Boolean).find((c) => !path.isAbsolute(c) || fs.existsSync(c));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "triglaw-"));
const wasmPath = path.join(dir, "t.wasm");
const build = spawnSync(clang, ["--target=wasm32", "-O2", "-nostdlib", "-fno-exceptions", "-fno-rtti", "-I", path.join(root, "library", "include"),
  "-Wl,--no-entry", "-Wl,--allow-undefined", "-o", wasmPath, path.join(here, "test_trigger_laws.cpp")], { stdio: "inherit" });
if (build.status !== 0) { console.error("compile failed"); process.exit(1); }
const t = (await WebAssembly.instantiate(fs.readFileSync(wasmPath), {})).instance.exports;
fs.rmSync(dir, { recursive: true, force: true });

assert.equal(t.soemdsp_trigger_law(), UNI, "the law starts Unipolar");
for (const [mode, want] of [[2, RISE], [3, BI], [4, ABS], [1, UNI], [0, UNI], [7, UNI], [-3, UNI], [5, 5], [6, UNI]]) {
  t.soemdsp_trigger_set_law(mode);
  assert.equal(t.soemdsp_trigger_law(), want, `soemdsp_trigger_set_law(${mode}) -> ${want}`);
}

// One step prev -> now: null = no hit, else { h: height, v: velocity }.
const step = (law, p, x) => {
  t.soemdsp_trigger_set_law(law);
  t.set_prev(p);
  return t.hit(x) ? { h: t.height(x), v: t.velocity() } : null;
};
const near = (got, want, label) => {
  if (want === null) return assert.equal(got, null, `${label}: no hit (got ${JSON.stringify(got)})`);
  assert.notEqual(got, null, `${label}: hit`);
  assert.ok(Math.abs(got.h - want) < 1e-12, `${label}: height ${got.h}, want ${want}`);
  assert.ok(got.v >= 0, `${label}: velocity ${got.v} >= 0`);
};

// TRIGGER-LAW-SWITCH-1 §2.4 plus Absolute: [prev, now, Unipolar, Rising only, Bipolar, Absolute] heights (null = no hit).
// Half (5, docs/SURGE_SYNC_COMPARISON.md): an upward crossing of 0.5, always a full reset, with the crossing's sub-sample
// fraction (0 = at the previous sample). Not in the table below: it answers a threshold, not a rise.
for (const [p, x, want, frac] of [[0, 1, 1, 0.5], [0.4, 0.6, 1, 0.5], [-1, 1, 1, 0.75], [0.2, 0.5, 1, 1], [0.6, 0.9, null], [0.5, 0.7, null], [1, -1, null], [0.4, 0.45, null]]) {
  const got = step(5, p, x);
  near(got, want, `Half ${p} -> ${x}`);
  if (want !== null) assert.ok(Math.abs(t.fraction() - frac) < 1e-12, `Half ${p} -> ${x}: fraction ${t.fraction()}, want ${frac}`);
}
t.soemdsp_trigger_set_law(1);

const table = [
  [0.1, 0.2, 0.1, 0.1, 0.1, 0.1],
  [-0.1, -0.2, -0.1, null, -0.1, 0.1],
  [-0.2, 0.5, 0.5, 0.5, 0.5, 0.5],
  [0.5, -0.5, null, null, -0.5, null],
  [-1, 1, 1, 1, 1, 1],
  [1, -1, null, null, -1, null],
  [0, 1, 1, 1, 1, 1],
  [0, -1, -1, null, -1, 1],
  [0.5, 0.2, null, null, null, null],
  [-0.2, -0.1, null, null, null, null],
  [-1, -0.5, null, null, null, null],
  [0.3, -0.9, -0.6, null, -0.9, 0.6],
  [-0.9, -1, -0.1, null, -0.1, 0.1],
  [0, 3, 1, 1, 1, 1],
  [0, -3, -1, null, -1, 1],
  [0, 0, null, null, null, null],
];
for (const [p, x, ...want] of table) {
  LAWS.forEach((law, i) => near(step(law, p, x), want[i], `${NAME[law]} ${p} -> ${x}`));
  const u = step(UNI, p, x);
  const rec = step(ABS, p, x);
  if (u === null) assert.equal(rec, null, `Absolute hits equal Unipolar ${p} -> ${x}`);
  else {
    assert.ok(rec && rec.h >= 0, `Absolute height >= 0 at ${p} -> ${x} (got ${JSON.stringify(rec)})`);
    assert.ok(Math.abs(rec.h - Math.abs(u.h)) < 1e-12, `Absolute height is |Unipolar| at ${p} -> ${x} (got ${rec.h}, |U|=${Math.abs(u.h)})`);
    assert.ok(Math.abs(rec.v - u.v) < 1e-12, `Absolute velocity equals Unipolar at ${p} -> ${x}`);
  }
}

// Velocity on a hit is the size of the move (Unipolar |x| - |p|, Rising only x - p, Bipolar |x - p|; x or |x| on a crossing).
assert.ok(Math.abs(step(UNI, -0.1, -0.4).v - 0.3) < 1e-12, "Unipolar velocity of -0.1 -> -0.4 is 0.3");
assert.ok(Math.abs(step(BI, -0.1, -0.4).v - 0.3) < 1e-12, "Bipolar velocity of -0.1 -> -0.4 is 0.3");
assert.ok(Math.abs(step(BI, 0.2, -0.7).v - 0.7) < 1e-12, "Bipolar velocity of the downward crossing 0.2 -> -0.7 is 0.7");
assert.ok(Math.abs(step(RISE, 0.2, 0.9).v - 0.7) < 1e-12, "Rising only velocity of 0.2 -> 0.9 is 0.7");

// 0..1 gates, clocks and triggers: the same hits, velocities and heights under every law (bit-identical).
for (let i = 0, p = 0; i < 4000; i += 1) {
  const x = (i % 7 === 0) ? 0 : Math.abs(Math.sin(i * 1.37) * Math.cos(i * 0.21));
  const [u, r, b] = LAWS.map((law) => step(law, p, x));
  assert.deepEqual(r, u, `0..1 ${p} -> ${x}: Rising only matches Unipolar`);
  assert.deepEqual(b, u, `0..1 ${p} -> ${x}: Bipolar matches Unipolar`);
  p = x;
}

// Rising only: a falling move never hits. Bipolar: a rise toward zero from below, or a fall toward zero from above, never hits.
for (let i = 0; i < 2000; i += 1) {
  const p = Math.sin(i * 1.7) * 2;
  const x = p - Math.abs(Math.cos(i * 0.9)) - 1e-9;
  assert.equal(step(RISE, p, x), null, `Rising only: falling ${p} -> ${x} must not hit`);
  const q = -Math.abs(p) - 1e-9;
  assert.equal(step(BI, q, q * Math.abs(Math.cos(i))), null, `Bipolar: ${q} rising toward 0 must not hit`);
  assert.equal(step(BI, -q, -q * Math.abs(Math.cos(i))), null, `Bipolar: ${-q} falling toward 0 must not hit`);
}

// The -1..1 antialiased square (falling BLEP 1 -> 0.3 -> -0.9 -> -1, rising -1 -> -0.3 -> 0.9 -> 1), 4 cycles.
const square = [];
for (let c = 0; c < 4; c += 1) square.push(1, 1, 0.3, -0.9, -1, -1, -0.3, 0.9);
square.push(1);
const run = (law) => {
  t.soemdsp_trigger_set_law(law);
  t.set_prev(square[0]);
  const hits = [];
  for (let i = 1; i < square.length; i += 1) if (t.hit(square[i])) hits.push(t.height(square[i]));
  return hits;
};
const [uHits, rHits, bHits, absHits] = LAWS.map(run);
assert.equal(uHits.filter((h) => h < 0).length, 8, `Unipolar: the falling BLEP fires 2 negative hits per cycle (got ${uHits})`);
assert.ok(rHits.length === 8 && rHits.every((h) => h > 0), `Rising only: 2 positive hits per cycle, on the rising BLEP only (got ${rHits})`);
assert.ok(bHits.length === 16 && bHits.filter((h) => h < 0).length === 8, `Bipolar: rising and falling BLEP, 2 + 2 hits per cycle (got ${bHits})`);
assert.equal(absHits.length, uHits.length, `Absolute hits equal Unipolar on the -1..1 square (${absHits.length} vs ${uHits.length})`);
assert.ok(absHits.every((h) => h >= 0), `Absolute: no negative heights on the -1..1 square (${absHits})`);
absHits.forEach((h, i) => assert.ok(Math.abs(h - Math.abs(uHits[i])) < 1e-12, `Absolute height[${i}] is |Unipolar| (${h} vs ${uHits[i]})`));
console.log(`-1..1 square, 4 cycles: Unipolar ${uHits.length} hits (${uHits.filter((h) => h < 0).length} negative), Rising only ${rHits.length} (0 negative), Bipolar ${bHits.length} (${bHits.filter((h) => h < 0).length} negative), Absolute ${absHits.length} (0 negative)`);

// A -1..1 square into Reset: Unipolar's falling BLEP goes the long way (h < 0);
// Absolute fires on the same samples with |h|, so the phase always takes the short way.
const applyReset = (law) => {
  t.soemdsp_trigger_set_law(law);
  t.set_prev(square[0]);
  let phase = 0.25;
  const hits = [];
  for (let i = 1; i < square.length; i += 1) {
    if (t.hit(square[i])) {
      const h = t.height(square[i]);
      hits.push(h);
      phase = t.reset_phase(phase, 0, h, 1);
    }
  }
  return { phase, hits };
};
const uReset = applyReset(UNI);
const absReset = applyReset(ABS);
assert.equal(absReset.hits.length, uReset.hits.length, "Reset: Absolute and Unipolar fire on the same samples");
assert.ok(uReset.hits.some((h) => h < 0), "Reset: Unipolar has long-way (negative) heights");
assert.ok(absReset.hits.every((h) => h >= 0), "Reset: Absolute heights are all short-way (non-negative)");
assert.ok(Math.abs(uReset.phase - absReset.phase) > 1e-12, `Reset: Unipolar long-way and Absolute short-way leave a different phase (${uReset.phase} vs ${absReset.phase})`);
// The falling BLEP 0.3 -> -0.9: Unipolar height -0.6, Absolute +0.6, from phase 0.25 toward 0.
t.soemdsp_trigger_set_law(UNI);
t.set_prev(0.3);
assert.equal(t.hit(-0.9), 1, "Unipolar hits 0.3 -> -0.9");
assert.ok(Math.abs(t.height(-0.9) + 0.6) < 1e-12, "Unipolar height of 0.3 -> -0.9 is -0.6");
const phaseLong = t.reset_phase(0.25, 0, t.height(-0.9), 1);
t.soemdsp_trigger_set_law(ABS);
t.set_prev(0.3);
assert.equal(t.hit(-0.9), 1, "Absolute hits 0.3 -> -0.9");
assert.ok(Math.abs(t.height(-0.9) - 0.6) < 1e-12, "Absolute height of 0.3 -> -0.9 is +0.6");
const phaseShort = t.reset_phase(0.25, 0, t.height(-0.9), 1);
assert.ok(Math.abs(phaseShort - 0.1) < 1e-12, `Absolute short-way 0.25 --0.6--> 0 lands at 0.1 (got ${phaseShort})`);
assert.ok(Math.abs(phaseLong - 0.7) < 1e-12, `Unipolar long-way 0.25 --(-0.6)--> 0 lands at 0.7 (got ${phaseLong})`);
t.soemdsp_trigger_set_law(UNI);

// 2. The JS twin.
const ctx = { nodeGraphSafeFilterNumber: (v) => v };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "public/node-graph-stdlib/node-graph-shared-dsp-helpers.js"), "utf8"), ctx);
const jsHit = vm.runInContext("nodeGraphDynamicTriggerHit", ctx);
for (const [p, x, ...want] of table) {
  LAWS.forEach((law, i) => {
    ctx.nodeGraphTriggerLaw = law;
    assert.equal(jsHit(x, p), want[i] !== null, `JS nodeGraphDynamicTriggerHit ${NAME[law]} ${p} -> ${x}`);
  });
}
delete ctx.nodeGraphTriggerLaw;
assert.equal(jsHit(-0.2, -0.1), true, "JS: no law set is Unipolar");

// 3. Standalone module wasms (each carries its own slot and the soemdsp_trigger_set_law export).
const load = async (name) => (await WebAssembly.instantiate(fs.readFileSync(path.join(root, `native_modules/${name}/${name}.wasm`)), {})).instance.exports;
const counter = await load("trigger_counter");
const MAX = 64;
const hitsOf = (law, trig, reset = null) => {
  counter.soemdsp_trigger_set_law(law);
  const h = counter.soemdsp_trigger_counter_create();
  assert.ok(h > 0, "Trigger Counter instance");
  for (let i = 0; i < trig.length; i += 1) counter.soemdsp_trigger_counter_sample(h, trig[i], reset ? reset[i] : 0, MAX, 1, 0.001, 1, 48000);
  const hits = Math.round(counter.soemdsp_trigger_counter_count(h) * MAX);
  counter.soemdsp_trigger_counter_destroy(h);
  return hits;
};
// [name, trigger, Unipolar, Rising only, Bipolar] hit counts.
const cases = [
  ["a step 0 -> 1 held is one hit", [0, 1, 1, 1, 0], 1, 1, 1, 1],
  ["0 -> 0.1 -> 0.2 -> 0.1 -> 0.2: the crossing and each rise", [0, 0.1, 0.2, 0.1, 0.2], 3, 3, 3, 3],
  ["0 -> -0.1 -> -0.2 -> -0.1 -> 0: negative growth", [0, -0.1, -0.2, -0.1, 0], 2, 0, 2, 2],
  ["a bipolar square, 3 cycles", [0, 1, -1, 1, -1, 1, -1], 3, 3, 6, 3],
  ["no hysteresis: 0.6 -> 0.45 -> 0.55 hits again", [0, 0.6, 0.45, 0.55], 2, 2, 2, 2],
  ["silence never hits", [0, 0, 0, 0], 0, 0, 0, 0],
  ["-0.2 -> 0.5: the upward crossing", [-0.2, 0.5], 2, 1, 2, 2],
  ["a ramp hits on every sample", [0, 0.01, 0.2, 0.8], 3, 3, 3, 3],
  ["0.5 -> -0.5: same size, other side", [0, 0.5, -0.5], 1, 1, 2, 1],
];
for (const [name, trig, ...want] of cases) {
  LAWS.forEach((law, i) => {
    const got = hitsOf(law, trig);
    assert.equal(got, want[i], `Trigger Counter ${NAME[law]}: ${name} (got ${got}, want ${want[i]})`);
  });
}
for (const law of LAWS) assert.equal(hitsOf(law, [0, 1, 0, 1, 0, 0, 0], [0, 0, 0, 0, 1, 1, 1]), 0, `${NAME[law]}: a Reset hit zeroes the Trigger Counter`);

const delayed = await load("delayed_trigger");
const pulses = (law, trig) => {
  delayed.soemdsp_trigger_set_law(law);
  const h = delayed.soemdsp_delayed_trigger_create();
  let count = 0, prev = 0;
  for (const v of trig) {
    const out = delayed.soemdsp_delayed_trigger_sample(h, v, 0, 0, 0.001, 1, 1000);
    if (out > 0 && !(prev > 0)) count += 1;
    prev = out;
  }
  delayed.soemdsp_delayed_trigger_destroy(h);
  return count;
};
for (const law of LAWS) {
  assert.equal(pulses(law, [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]), 1, `Delayed Trigger ${NAME[law]}: a held gate fires one pulse`);
  assert.equal(pulses(law, [0, 0.5, 0, 0, 0, 0.5, 0, 0, 0, 0.5, 0, 0, 0, 0, 0]), 3, `Delayed Trigger ${NAME[law]}: each rise fires a pulse`);
}
assert.equal(pulses(UNI, [0, -0.5, 0, 0, 0, -0.5, 0, 0, 0, 0, 0]), 2, "Delayed Trigger Unipolar: negative pulses fire");
assert.equal(pulses(RISE, [0, -0.5, 0, 0, 0, -0.5, 0, 0, 0, 0, 0]), 0, "Delayed Trigger Rising only: negative pulses never fire");
assert.equal(pulses(BI, [0, -0.5, 0, 0, 0, -0.5, 0, 0, 0, 0, 0]), 2, "Delayed Trigger Bipolar: negative pulses fire");
assert.equal(pulses(ABS, [0, -0.5, 0, 0, 0, -0.5, 0, 0, 0, 0, 0]), 2, "Delayed Trigger Absolute: negative pulses fire (same hits as Unipolar)");

const sh = await load("sample_hold");
const firedBy = (law, clock) => {
  sh.soemdsp_trigger_set_law(law);
  const h = sh.soemdsp_sample_hold_create();
  let fired = 0;
  for (const c of clock) {
    sh.soemdsp_sample_hold_sample(h, 0.5, c, 0, 48000, 1, 1, 1, 0, 0, 0, 0);
    if (sh.soemdsp_sample_hold_fired(h) > 0.5) fired += 1;
  }
  sh.soemdsp_sample_hold_destroy(h);
  return fired;
};
for (const law of LAWS) {
  const rises = firedBy(law, [0, 0.3, 0.3, 0.2, 0.9]) - firedBy(law, [0, 0, 0, 0, 0]);
  assert.equal(rises, 2, `Sample & Hold ${NAME[law]}: Clock hits on 0 -> 0.3 and 0.2 -> 0.9 only (got ${rises})`);
}

const surge = await load("surge_oscillator");
const SR = 48000;
const syncsOf = (law, sync, syncFreq = 0) => {
  surge.soemdsp_trigger_set_law(law);
  const h = surge.soemdsp_surge_oscillator_create();
  let n = 0;
  for (const v of sync) {
    surge.soemdsp_surge_oscillator_sample(h, 220, SR, v == null ? 0 : v, v == null ? 0 : 1, syncFreq, 0, 1);
    if (surge.soemdsp_surge_oscillator_synced(h) > 0.5) n += 1;
  }
  surge.soemdsp_surge_oscillator_destroy(h);
  return n;
};
assert.equal(syncsOf(UNI, [0, 0.5, 0.5, 1, 0.4, 0]), 2, "Surge Sync Unipolar: 0 -> 0.5 and 0.5 -> 1 reset (0.4 -> 0 does not)");
assert.equal(syncsOf(UNI, [0, -0.5, -1, -0.2, 0]), 2, "Surge Sync Unipolar: |Sync| growing through negative values resets");
assert.equal(syncsOf(RISE, [0, -0.5, -1, -0.2, 0]), 0, "Surge Sync Rising only: negative values never reset");
assert.equal(syncsOf(BI, [0, -0.5, -1, -0.2, 0]), 2, "Surge Sync Bipolar: falling below zero resets");
assert.equal(syncsOf(ABS, [0, -0.5, -1, -0.2, 0]), 2, "Surge Sync Absolute: |Sync| growing through negative values resets (same hits as Unipolar)");
for (const law of LAWS) assert.equal(syncsOf(law, [0, 0, 0, 0]), 0, `Surge Sync ${NAME[law]}: silence never resets`);
const internal = syncsOf(UNI, new Array(320).fill(null), SR / 32);
assert.ok(internal >= 9 && internal <= 11, `Surge internal master resets once per cycle (${internal}, want 10)`);

// 4. The combined wasm: one slot shared by graph_engine and every module object.
const combinedMod = await WebAssembly.compile(fs.readFileSync(path.join(root, "native_modules/combined/soemdsp_combined.wasm")));
const imports = {};
for (const i of WebAssembly.Module.imports(combinedMod)) {
  imports[i.module] ??= {};
  imports[i.module][i.name] = i.kind === "function" ? () => 0 : undefined;
}
const c = (await WebAssembly.instantiate(combinedMod, imports)).exports;
assert.equal(typeof c.soemdsp_graph_set_trigger_law, "function", "combined exports soemdsp_graph_set_trigger_law");
const g = c.soemdsp_graph_create();
assert.equal(c.soemdsp_graph_trigger_law(g), UNI, "a new graph starts Unipolar");
const combinedHits = (trig) => {
  const h = c.soemdsp_trigger_counter_create();
  for (const v of trig) c.soemdsp_trigger_counter_sample(h, v, 0, MAX, 1, 0.001, 1, 48000);
  const n = Math.round(c.soemdsp_trigger_counter_count(h) * MAX);
  c.soemdsp_trigger_counter_destroy(h);
  return n;
};
const negative = [0, -0.1, -0.2, -0.1, 0, 0.5, -0.5];
for (const [law, want] of [[RISE, 1], [BI, 4], [UNI, 3], [ABS, 3]]) {
  c.soemdsp_graph_set_trigger_law(g, law);
  assert.equal(c.soemdsp_graph_trigger_law(g), law, `graph law ${NAME[law]}`);
  assert.equal(c.soemdsp_trigger_law(), law, `combined slot follows the graph setter (${NAME[law]})`);
  const got = combinedHits(negative);
  assert.equal(got, want, `combined Trigger Counter under the graph's ${NAME[law]} (got ${got}, want ${want})`);
}
c.soemdsp_graph_set_trigger_law(g, 42);
assert.equal(c.soemdsp_graph_trigger_law(g), UNI, "an unknown mode is Unipolar");
c.soemdsp_graph_destroy?.(g);

console.log("trigger laws: ok");
