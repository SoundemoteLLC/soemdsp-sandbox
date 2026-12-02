#!/usr/bin/env node
// Hyperpluck Reset inlet is a trigger (definition.resetTrigger) and hidden
// Phase is Free (default, current) or Reset (all voices back in phase on a hit).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defs = fs.readFileSync(path.join(root, "public/node-graph-module-definitions.js"), "utf8");
const start = defs.indexOf("\n  hyperpluck: {");
const end = defs.indexOf("\n  hypersaw2: {", start);
assert.ok(start >= 0 && end > start, "hyperpluck definition block");
const block = defs.slice(start, end);
assert.match(block, /resetTrigger:\s*true/, "Reset inlet uses the trigger symbol (resetTrigger)");
assert.match(
  block,
  /key:\s*"phaseMode"[\s\S]*?label:\s*"Phase"/,
  "hidden Phase param is named Phase",
);
assert.match(block, /choices:\s*\[\s*"Free",\s*"Reset"\s*\]/, "choices are Free | Reset");
assert.match(
  block,
  /hidden:\s*true,\s*\n\s*key:\s*"phaseMode"/,
  "phaseMode is hidden on spawn",
);
assert.match(
  block,
  /key:\s*"phaseMode"[\s\S]*?defaultValue:\s*"0"/,
  "old patches load as Free (0)",
);
assert.doesNotMatch(block, /title\s*=/, "no title= on the new control");
const phaseBlock = block.slice(block.indexOf('key: "phaseMode"'));
const phaseObj = phaseBlock.slice(0, phaseBlock.indexOf("},") + 2);
assert.doesNotMatch(phaseObj, /tooltip:/, "no tooltip on phaseMode");
assert.doesNotMatch(phaseObj, /title/, "no title= on phaseMode");

const wasmPath = path.join(root, "native_modules", "hyperpluck", "hyperpluck.wasm");
const x = (await WebAssembly.instantiate(await WebAssembly.compile(fs.readFileSync(wasmPath)), {})).exports;
assert.equal(x.soemdsp_hyperpluck_version(), 9, "hyperpluck version 9");

const SR = 48000;

function heapF64() {
  return new Float64Array(x.memory.buffer);
}

function process(h, opts) {
  const n = opts.frames ?? 64;
  const args = [
    h,
    opts.frequencyHz ?? 100,
    SR,
    opts.detuneHz ?? 5,
    opts.voices ?? 32,
    1,
    0,
    6,
    1,
    20000,
    opts.resetGate ?? 0,
    opts.phaseAlgorithm ?? 0,
    opts.phaseMultiply ?? 1,
    0.5,
    opts.darkness ?? 1,
    3,
    0,
    n,
  ];
  if (opts.phaseMode !== undefined) args.push(opts.phaseMode);
  x.soemdsp_hyperpluck_process_block(...args);
  const ptrL = x.soemdsp_hyperpluck_block_output_left_ptr(h) >> 3;
  const L = heapF64().slice(ptrL, ptrL + n);
  const count = x.soemdsp_hyperpluck_voice_count(h);
  const xs = [];
  for (let i = 0; i < count; i++) xs.push(x.soemdsp_hyperpluck_voice_x(h, i));
  return { L, count, xs };
}

function faceSpread(xs) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of xs) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return max - min;
}

// After the hit the block still advances one sample, so detune (5 Hz / 48 kHz)
// spreads the face by ~1e-4. Treat that as still "in phase".
function allInPhase(xs) {
  return faceSpread(xs) < 0.001 && xs.every((v) => Math.abs(v - 0.5) < 0.001);
}

function run(phaseMode, multiply, resetAfter = 256) {
  const h = x.soemdsp_hyperpluck_create();
  x.soemdsp_hyperpluck_set_seed(h, 0);
  process(h, { frames: resetAfter, resetGate: 0, phaseMode, phaseMultiply: multiply });
  const afterDrift = process(h, { frames: 1, resetGate: 0, phaseMode, phaseMultiply: multiply });
  const afterHit = process(h, { frames: 1, resetGate: 1, phaseMode, phaseMultiply: multiply });
  x.soemdsp_hyperpluck_destroy(h);
  return { afterDrift, afterHit };
}

// Omit phaseMode (old ABI / missing patch param) must match Free = 0, and
// Darkness 1 must stay bit-identical between the two call shapes.
{
  const h0 = x.soemdsp_hyperpluck_create();
  const h1 = x.soemdsp_hyperpluck_create();
  x.soemdsp_hyperpluck_set_seed(h0, 0);
  x.soemdsp_hyperpluck_set_seed(h1, 0);
  const a = process(h0, { frames: 128, resetGate: 0, darkness: 1, phaseMultiply: 0 });
  const b = process(h1, { frames: 128, resetGate: 0, darkness: 1, phaseMultiply: 0, phaseMode: 0 });
  assert.equal(a.L.length, b.L.length);
  for (let i = 0; i < a.L.length; i++) {
    assert.equal(a.L[i], b.L[i], `Free default vs omitted phaseMode differ at ${i}`);
  }
  x.soemdsp_hyperpluck_destroy(h0);
  x.soemdsp_hyperpluck_destroy(h1);
}

// Phase Multiply 0: Reset mode is bit-identical to Free on a trigger (layout is already unison).
{
  const free = run(0, 0);
  const reset = run(1, 0);
  assert.equal(free.afterHit.count, 32);
  assert.equal(reset.afterHit.count, 32);
  for (let i = 0; i < free.afterHit.L.length; i++) {
    assert.equal(free.afterHit.L[i], reset.afterHit.L[i], `multiply 0 Free/Reset audio differ at ${i}`);
  }
  assert.ok(allInPhase(free.afterHit.xs), "Free + multiply 0: all voices in phase after reset");
  assert.ok(allInPhase(reset.afterHit.xs), "Reset + multiply 0: all voices in phase after reset");
}

// 32 detuned voices, linear layout, Phase Multiply 1: one trigger resets every
// voice together. Free restores the layout offsets (spread face). Reset puts
// every voice at the same playback phase (face X = 0.5).
{
  const free = run(0, 1);
  const reset = run(1, 1);
  assert.equal(free.afterHit.count, 32, "32 voices after Free reset");
  assert.equal(reset.afterHit.count, 32, "32 voices after Reset-mode reset");
  assert.ok(faceSpread(free.afterDrift.xs) > 0.2, "voices had drifted/spread before the hit");
  assert.ok(faceSpread(free.afterHit.xs) > 0.5, "Free keeps the phase layout after a hit");
  assert.ok(!allInPhase(free.afterHit.xs), "Free is not unison-phase when Multiply is 1");
  assert.ok(allInPhase(reset.afterHit.xs), "Reset mode: all 32 voices back in phase together");
  assert.ok(faceSpread(reset.afterHit.xs) < 0.001, "Reset mode face spread is only the one-sample detune step");
}

console.log(JSON.stringify({
  ok: true,
  resetTrigger: true,
  phaseMode: { label: "Phase", choices: ["Free", "Reset"], default: 0, hidden: true },
  voices: 32,
  allVoicesResetTogether: true,
}));
