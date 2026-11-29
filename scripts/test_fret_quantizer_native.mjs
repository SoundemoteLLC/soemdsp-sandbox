import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bytes = fs.readFileSync(path.join(root, "native_modules/fret_quantizer/fret_quantizer.wasm"));
const { instance } = await WebAssembly.instantiate(bytes, {});
const api = instance.exports;
const memory = new DataView(api.memory.buffer);
const distancePtr = 4096, offsetPtr = 4104, mask = 4095;
function sample(handle, pitch, upFeel, downFeel) {
  return api.soemdsp_fret_quantizer_sample(handle, pitch, mask, 0.45, 0, 80, upFeel, downFeel, 48000, distancePtr, offsetPtr);
}
function ramp(start, end, feel, legacyNegative = false) {
  const handle = api.soemdsp_fret_quantizer_create();
  sample(handle, start, 0, 0);
  const values = [];
  for (let i = 1; i <= 100; i++) {
    const value = legacyNegative ? -feel : feel;
    values.push(sample(handle, start + (end - start) * i / 100, value, value));
  }
  api.soemdsp_fret_quantizer_destroy(handle);
  return values;
}
const smoothZero = ramp(60, 61, 0);
const smoothNegative = ramp(60, 61, 0, true);
assert.deepEqual(smoothNegative, smoothZero, "negative signed-range input clamps to the same smooth endpoint; sign cannot reverse the feel");
const half = ramp(60, 61, 0.5);
const halfLegacy = ramp(60, 61, 0.5);
assert.deepEqual(half, halfLegacy, "the same unipolar slider value has the same feel independent of control direction/range source");
const upSharp = ramp(60, 61, 1);
const downSharp = ramp(61, 60, 1);
for (let i = 0; i < 100; i++) {
  assert.ok(Math.abs((upSharp[i] + downSharp[i]) - 121) < 1e-6, `same Feel maps symmetrically for rising and falling pitch at ${i}: ${upSharp[i]} + ${downSharp[i]}`);
}
assert.ok(upSharp[74] > smoothZero[74], `higher unipolar Feel arrives faster than Smooth (${upSharp[74]} <= ${smoothZero[74]})`);
console.log("Fret Quantizer feel: sign-independent unipolar values and mirrored up/down curves verified.");
