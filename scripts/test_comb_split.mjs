import fs from "node:fs";
import assert from "node:assert/strict";
const module = await WebAssembly.compile(fs.readFileSync(process.argv[2]));
const imports = {};
for (const i of WebAssembly.Module.imports(module)) { imports[i.module] ??= {}; imports[i.module][i.name] = () => 0; }
const x = (await WebAssembly.instantiate(module, imports)).exports;
function render({ hz = 440, multiple = 13.8, decay = 1, minus = 0, lock = 1,
  filter = false, ff = 0, hold = 0, mode = 0, cycles = 220, frames = 48000 } = {}) {
  const prefix = filter ? "comb_filter" : "comb_resonator";
  const h = x[`soemdsp_${prefix}_create`]();
  assert.ok(h > 0);
  const out = new Float64Array(frames);
  for (let i = 0; i < frames; i++) {
    out[i] = filter
      ? x.soemdsp_comb_filter_sample(h, Number(i === 0), hz, decay, hold, multiple * hz, 0, ff, minus, 1, 1, 48000, lock)
      : x.soemdsp_comb_resonator_sample(h, Number(i === 0), hz, decay, multiple, 0, minus, 1, 48000, lock, mode, cycles);
  }
  x[`soemdsp_${prefix}_destroy`](h);
  assert.ok(out.every(Number.isFinite));
  return out;
}
for (const hz of [110, 440, 7040]) for (const minus of [0, 1]) {
  assert.deepEqual(render({ hz, minus }), render({ hz, minus, filter: true }), "Resonator multiplier equals Filter Hz");
  assert.deepEqual(render({ hz, minus, decay: 220 / hz }), render({ hz, minus, mode: 1 }), "Cycles equals explicit seconds");
}
for (const multiple of [0, 0.000001, 1, 128, 1000000]) {
  render({ multiple });
  render({ multiple, filter: true, ff: 1 });
}
assert.deepEqual(render({ filter: true, ff: 1, multiple: 0 }), render({ filter: true, ff: 1, multiple: 128 }), "FF ignores loop cutoff");
const free = render({ lock: 0, decay: 5, frames: 240000 });
let peak = 0;
for (let i = 192000; i < free.length; i++) peak = Math.max(peak, Math.abs(free[i]));
assert.ok(peak < 0.2, `Free tail no longer grows: ${peak}`);
function metadata(prefix) {
  return JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer,
    x[`soemdsp_${prefix}_metadata_json`](), x[`soemdsp_${prefix}_metadata_json_size`]())));
}
const res = metadata("comb_resonator"), filter = metadata("comb_filter");
const param = (meta, key) => meta.parameters.find(p => p.key === key);
assert.equal(param(res, "ringCycles").unit, "#");
assert.equal(param(res, "decayMode").defaultValue, 1);
assert.deepEqual(param(res, "decayMode").choices, ["Seconds", "Cycles"]);
assert.equal(param(res, "cutoffMultiple").unit, "×");
assert.equal(param(filter, "cutoff").unit, "Hz");
assert.ok(!param(res, "damping") && !param(filter, "damping"));
console.log(`PASS: physical cutoff units, cycles/seconds equivalence, closed/open finite, FF independence, stable Free tail ${peak}`);
