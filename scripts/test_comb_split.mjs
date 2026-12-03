import fs from "node:fs";
import assert from "node:assert/strict";
async function load(path) {
  const module = await WebAssembly.compile(fs.readFileSync(path));
  const imports = {};
  for (const i of WebAssembly.Module.imports(module)) { imports[i.module] ??= {}; imports[i.module][i.name] = () => 0; }
  return (await WebAssembly.instantiate(module, imports)).exports;
}
const now = await load(process.argv[2]), before = await load(process.argv[3]);
function render(x, { hz = 440, damping = 0.35, decay = 1, minus = 0, lock = 1,
  filter = false, ff = 0, hold = 0, mode = 0, cycles = 220, frames = 48000 } = {}) {
  const prefix = filter && x.soemdsp_comb_filter_sample ? "comb_filter" : "comb_resonator";
  const h = x[`soemdsp_${prefix}_create`]();
  assert.ok(h > 0);
  const out = new Float64Array(frames);
  for (let i = 0; i < frames; i++) {
    const input = Number(i === 0);
    out[i] = prefix === "comb_filter" || x.soemdsp_comb_resonator_version() === 4
      ? x[`soemdsp_${prefix}_sample`](h, input, hz, decay, hold, damping, 0, ff, minus, 1, 1, 48000, lock)
      : x.soemdsp_comb_resonator_sample(h, input, hz, decay, damping, 0, minus, 1, 48000, lock, mode, cycles);
  }
  x[`soemdsp_${prefix}_destroy`](h);
  assert.ok(out.every(Number.isFinite));
  return out;
}
for (const hz of [110, 440, 7040]) for (const minus of [0, 1]) {
  const settings = { hz, minus, damping: hz === 7040 ? 1 : 0.35 };
  assert.deepEqual(render(now, settings), render(before, settings), "Locked Seconds bit-identical");
  assert.deepEqual(render(now, { ...settings, decay: 220 / hz }), render(now, { ...settings, mode: 1 }), "Cycles equals explicit seconds");
}
for (const ff of [0, 1]) for (const hold of [0, 1])
  assert.deepEqual(render(now, { filter: true, ff, hold }), render(before, { filter: true, ff, hold }), "Filter preserves old Locked topology/Hold sound");
const free = render(now, { lock: 0, decay: 5, frames: 240000 });
let peak = 0;
for (let i = 192000; i < free.length; i++) peak = Math.max(peak, Math.abs(free[i]));
assert.ok(peak < 0.2, `Free tail no longer grows: late peak ${peak}`);
function metadata(prefix) {
  return JSON.parse(new TextDecoder().decode(new Uint8Array(now.memory.buffer,
    now[`soemdsp_${prefix}_metadata_json`](), now[`soemdsp_${prefix}_metadata_json_size`]())));
}
const resonator = metadata("comb_resonator"), filter = metadata("comb_filter");
assert.ok(!resonator.parameters.some(p => ["hold", "topology", "depth"].includes(p.key)));
assert.ok(resonator.parameters.some(p => p.key === "ringCycles" && p.unit === "cy"));
assert.ok(filter.parameters.some(p => p.key === "hold"));
assert.ok(filter.parameters.some(p => p.key === "topology"));
console.log(`PASS split: 6 bit-identical Locked renders; cycle/seconds equivalence; 4 preserved Filter topology/Hold cases; Free late peak ${peak}`);
