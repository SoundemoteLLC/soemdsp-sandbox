import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bytes = fs.readFileSync(path.join(root, "native_modules/fret_quantizer/fret_quantizer.wasm"));
const { instance } = await WebAssembly.instantiate(bytes, {});
const api = instance.exports;
assert.equal(api.soemdsp_fret_quantizer_version(), 2);
const memory = new DataView(api.memory.buffer);
const distPtr = 4096, offsetPtr = 4104, scale = 2741;
function run(handle, pitch, stick, overshoot = 0, settle = 80, upFeel = 0, downFeel = 0) {
  const out = api.soemdsp_fret_quantizer_sample(handle, pitch, scale, stick, overshoot, settle, upFeel, downFeel, 48000, distPtr, offsetPtr);
  return { out, distance: memory.getFloat64(distPtr, true), offset: memory.getFloat64(offsetPtr, true) };
}
const h = api.soemdsp_fret_quantizer_create();
assert.ok(h > 0);
assert.equal(run(h, 60.5, 0).out, 60.5, "Stick 0 is straight-through");
assert.equal(run(h, 60.4, 1).out, 60, "Stick 1 holds the lower fret before midpoint");
assert.equal(run(h, 61.6, 1).out, 62, "Stick 1 holds the upper fret after midpoint");
assert.equal(run(h, 60, 0.6).out, 60, "curve reaches the lower fret exactly");
assert.equal(run(h, 62, 0.6).out, 62, "curve reaches the upper fret exactly");
run(h, 60.1, 0, 1, 80);
assert.equal(run(h, 61.8, 0, 1, 80).out, 61.8, "no fret landing means no overshoot at Stick 0");
const middle = run(h, 61, 0);
assert.ok(Math.abs(middle.distance - 1) < 1e-12, "halfway pitch reports full fret distance");
assert.ok(Math.abs(middle.offset - 1) < 1e-12, "halfway pitch reports signed fret offset");
let previous = -Infinity;
for (let i = 0; i <= 200; i++) {
  const current = run(h, 60 + i / 100, 0.55).out;
  assert.ok(current + 1e-10 >= previous, "intermediate Stick remains monotonic");
  previous = current;
}
run(h, 60.1, 1, 0, 80);
const landed = run(h, 61.8, 1, 0.5, 80).out;
const settled = run(h, 61.8, 1, 0.5, 80).out;
assert.ok(landed > 62, "Overshoot passes the target fret");
assert.ok(settled > 62 && settled < landed, "overshoot settles smoothly toward its fret");
api.soemdsp_fret_quantizer_destroy(h);

// The added direction feels leave the existing Stick curve intact at zero.
function trace(start, end, upFeel, downFeel) {
  const handle = api.soemdsp_fret_quantizer_create();
  run(handle, start, 0.45, 0, 80, upFeel, downFeel);
  const values = [];
  for (let step = 1; step <= 100; step++) {
    const pitch = start + (end - start) * step / 100;
    values.push(run(handle, pitch, 0.45, 0, 80, upFeel, downFeel).out);
  }
  api.soemdsp_fret_quantizer_destroy(handle);
  return values;
}
const baseStick = 0.45;
const t = 0.25;
const k = 10 * baseStick / (1 - baseStick);
const oldCurveAtQuarter = 60 + 2 * (0.5 + 0.5 * Math.tanh(k * (2 * t - 1)) / Math.tanh(k));
const defaultHandle = api.soemdsp_fret_quantizer_create();
run(defaultHandle, 60, baseStick);
const defaultQuarter = run(defaultHandle, 60.5, baseStick).out;
assert.ok(Math.abs(defaultQuarter - oldCurveAtQuarter) < 1e-12, "zero Up Feel and Down Feel preserve the current Stick curve");
api.soemdsp_fret_quantizer_destroy(defaultHandle);

const upPlucky = trace(60, 62, 1, 0);
const upSmooth = trace(60, 62, -1, 0);
const downSmooth = trace(62, 60, 0, -1);
const downPlucky = trace(62, 60, 0, 1);
assert.ok(upPlucky[74] > upSmooth[74], "Up Feel = Plucky advances farther toward the upper fret");
assert.ok(downSmooth[74] > downPlucky[74], "Down Feel = Smooth eases into the lower fret");
console.log("Fret Quantizer native: zero feels preserve the existing curve, and Up/Down Feel independently swap smooth/plucky transitions.");
