import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bytes = fs.readFileSync(path.join(root, "native_modules/fret_quantizer/fret_quantizer.wasm"));
const { instance } = await WebAssembly.instantiate(bytes, {});
const api = instance.exports;
const memory = new DataView(api.memory.buffer);
const fret01Ptr = 4096, fretBipolarPtr = 4104, mask = 4095;
function sample(handle, pitch, up01, down01, upBipolar = up01, downBipolar = down01) {
  api.soemdsp_fret_quantizer_sample(handle, pitch, mask, 1, 0, 80,
    up01, down01, upBipolar, downBipolar,
    48000, fret01Ptr, fretBipolarPtr);
  return [memory.getFloat64(fret01Ptr, true), memory.getFloat64(fretBipolarPtr, true)];
}
function atPosition(direction, position, up01, down01 = up01, upBipolar = up01, downBipolar = down01) {
  const handle = api.soemdsp_fret_quantizer_create();
  const start = direction === "up" ? 60 : 61;
  sample(handle, start, up01, down01, upBipolar, downBipolar);
  const target = 60 + position;
  for (let i = 1; i <= 300; i++) {
    const pitch = start + (target - start) * Math.min(i, 40) / 40;
    sample(handle, pitch, up01, down01, upBipolar, downBipolar);
  }
  const result = sample(handle, target, up01, down01, upBipolar, downBipolar);
  api.soemdsp_fret_quantizer_destroy(handle);
  return result;
}

for (const [name, index, bipolar] of [["Fret 0-1", 0, false], ["Fret -1+1", 1, true]]) {
  const hardLow = atPosition("up", 0.25, 0)[index];
  const hardHigh = atPosition("up", 0.75, 0)[index];
  const smoothLow = atPosition("up", 0.25, 1)[index];
  const smoothHigh = atPosition("up", 0.75, 1)[index];
  const toUnipolar = (v) => bipolar ? (v + 1) * 0.5 : v;
  assert.ok(toUnipolar(hardHigh) > toUnipolar(hardLow) + 0.5, `${name} Hard Edge is an S-shaped saw with a steep edge`);
  assert.ok(Math.abs(toUnipolar(smoothHigh) - toUnipolar(smoothLow)) < 0.02, `${name} Smooth is sine-like across the fret gap`);
  const justBefore = atPosition("up", 0.999, 1)[index];
  const justAfter = atPosition("up", 0.001, 1)[index];
  assert.ok(Math.abs(justBefore - justAfter) < 0.02, `${name} Smooth crosses the fret without a jump`);
  const upEdge = atPosition("up", 1, 0)[index];
  const downEdge = atPosition("down", 0, 1, 0)[index];
  assert.ok(Math.abs(toUnipolar(upEdge) - 1) < 1e-6, `${name} rising Hard Edge reaches its range edge at the fret`);
  assert.ok(Math.abs(toUnipolar(downEdge) - 1) < 1e-6, `${name} falling Hard Edge reaches its range edge at the fret`);

  const upHard = atPosition("up", 0.25, 0, 1)[index];
  const upSmooth = atPosition("up", 0.25, 1, 1)[index];
  const downHard = atPosition("down", 0.25, 1, 0)[index];
  const downSmooth = atPosition("down", 0.25, 1, 1)[index];
  assert.ok(Math.abs(upHard - upSmooth) > 0.1, `${name} Up Shape uses the rising control`);
  assert.ok(Math.abs(downHard - downSmooth) > 0.1, `${name} Down Shape uses the falling control`);
  const upMirror = atPosition("up", 0.25, 0.5, 0.5)[index];
  const downMirror = atPosition("down", 0.75, 0.5, 0.5)[index];
  assert.ok(Math.abs(upMirror - downMirror) < 0.02, `${name} matching Up/Down settings mirror identically`);
}
console.log("Fret Quantizer outputs: shape curves, directional controls, and mirrored settings verified.");
