import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";

async function instantiate(file) {
  const module = await WebAssembly.compile(fs.readFileSync(file));
  const imports = {};
  for (const entry of WebAssembly.Module.imports(module)) {
    imports[entry.module] ??= {};
    imports[entry.module][entry.name] = () => 0;
  }
  return (await WebAssembly.instantiate(module, imports)).exports;
}
const cases = [
  [110, 0, 0.2, 0, 0, 0], [7040, 0.7, 1, 0, 0, 0],
  [440, 0.95, 0.2, 0, 1, 0], [110, 0.35, 1, 1, 0, 0],
  [1760, 0.7, 1, 1, 1, 0], [440, 0.35, 1, 0, 0, 1],
];
function render(x, settings, excitation, moving = false) {
  const handle = x.soemdsp_comb_resonator_create();
  assert.ok(handle > 0);
  const output = new Float64Array(8192);
  let seed = 1234567, noise = 0;
  const start = performance.now();
  for (let i = 0; i < output.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise += 0.12269423090165432 * (seed / 2147483648 - 1 - noise);
    const input = excitation === "impulse" ? Number(i === 0) : (i < 1024 ? noise : 0);
    const [f, damp, decay, topology, invert, hold] = settings;
    const hz = moving ? f * (1 + 0.4 * Math.sin(i / 997)) : f;
    output[i] = x.soemdsp_comb_resonator_sample(handle, input, hz,
      moving && i > 4096 ? decay * 2 : decay, hold, damp,
      moving && i > 2048 ? 100 : 1, topology, invert, 1, 1, 48000);
  }
  const elapsed = performance.now() - start;
  x.soemdsp_comb_resonator_destroy(handle);
  assert.ok(output.every(Number.isFinite));
  return { bytes: Buffer.from(output.buffer), elapsed };
}
function control(x, type) {
  const handle = x[`soemdsp_${type}_create`]();
  assert.ok(handle > 0);
  const output = new Float64Array(8192);
  for (let i = 0; i < output.length; i++) {
    const trigger = Number(i === 0);
    output[i] = type === "comb_pluck"
      ? x.soemdsp_comb_pluck_sample(handle, trigger, 440, 1, 0.35, 1, 7, 0, 0, 0, 0, 0.5, 0, 0, 1, 48000)
      : x.soemdsp_mode_resonator_sample(handle, trigger, 440, 1, 0, 1, 0, 0, 0.5, 0, 7, 0, 0, 48000);
  }
  x[`soemdsp_${type}_destroy`](handle);
  return Buffer.from(output.buffer);
}
const before = await instantiate(process.argv[2]);
const after = await instantiate(process.argv[3]);
const hashes = [];
for (const [index, settings] of cases.entries()) {
  for (const excitation of ["impulse", "noise"]) {
    const a = render(before, settings, excitation), b = render(after, settings, excitation);
    assert.ok(a.bytes.equals(b.bytes), `${index} ${excitation}: bit-identical output`);
    hashes.push({ settings, excitation, hash: createHash("sha256").update(a.bytes).digest("hex") });
  }
}
for (const moving of [false, true]) {
  const a = render(before, cases[0], "noise", moving), b = render(after, cases[0], "noise", moving);
  assert.ok(a.bytes.equals(b.bytes));
  console.log(`timing ${moving ? "moving-f" : "static"}: baseline ${a.elapsed.toFixed(2)} ms, cached ${b.elapsed.toFixed(2)} ms`);
}
for (const type of ["comb_pluck", "mode_resonator"]) {
  const a = control(before, type), b = control(after, type);
  assert.ok(a.equals(b), `${type}: unchanged control`);
  hashes.push({ type, hash: createHash("sha256").update(a).digest("hex") });
}
console.log(JSON.stringify(hashes, null, 2));
console.log("PASS Comb Resonator coefficient cache: bit-identical impulse/noise cases, moving controls, Comb Pluck and Mode Ping controls");
