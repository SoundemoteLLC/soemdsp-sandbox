import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

async function load(file) {
  const module = await WebAssembly.compile(fs.readFileSync(file));
  const imports = {};
  for (const i of WebAssembly.Module.imports(module)) {
    imports[i.module] ??= {};
    imports[i.module][i.name] = () => 0;
  }
  return (await WebAssembly.instantiate(module, imports)).exports;
}
const native = await load(process.argv[2]);
const baseline = await load(process.argv[3]);
const context = vm.createContext({ Math, Number });
vm.runInContext(fs.readFileSync("public/modules/combPluck/pluck-hit-display.js", "utf8"), context);
const model = context.nodeGraphCombLockModel;
assert.equal(native.soemdsp_comb_resonator_version(), 4);
const ptr = native.soemdsp_comb_resonator_metadata_json();
const metadata = JSON.parse(new TextDecoder().decode(new Uint8Array(native.memory.buffer,
  ptr, native.soemdsp_comb_resonator_metadata_json_size())));
assert.ok(metadata.inputs.includes("Pitch"));
assert.deepEqual(metadata.parameters.find(p => p.key === "tuning").choices, ["Free", "Locked"]);

function render(x, { hz = 440, damping = 0.35, minus = 0, locked = 1, moving = false, amp = 1, hold = 0 } = {}) {
  const handle = x.soemdsp_comb_resonator_create();
  assert.ok(handle > 0);
  const out = new Float64Array(48000);
  for (let i = 0; i < out.length; i++) {
    const f = moving ? (i < 12000 ? hz : hz * (1 + 0.5 * Math.sin(i / 5000))) : hz;
    out[i] = x.soemdsp_comb_resonator_sample(handle, Number(i === 0), f, 1,
      hold, damping, 0, 0, minus, 1, amp, 48000, locked);
  }
  x.soemdsp_comb_resonator_destroy(handle);
  assert.ok(out.every(Number.isFinite), "finite audio");
  return out;
}
for (const minus of [0, 1]) {
  for (const locked of [0, 1]) {
    const out = render(native, { minus, locked });
    assert.ok(out.some(v => Math.abs(v) > 0.01), "audible impulse response");
    const m = model(440, 48000, 0.35, 1, false, minus, false, locked);
    assert.ok(m.g > 0 && m.g < 1, "passive feedback");
    if (locked) assert.ok(Math.abs(1200 * Math.log2(m.actual / 440)) < 0.5, "locked fundamental");
    const crossings = [];
    for (let i = 4000; i < 12000; i++) {
      if (out[i - 1] < 0 && out[i] >= 0)
        crossings.push(i - out[i] / (out[i] - out[i - 1]));
    }
    if (crossings.length > 2) {
      const hz = 48000 * (crossings.length - 1) / (crossings.at(-1) - crossings[0]);
      assert.ok(Math.abs(1200 * Math.log2(hz / m.actual)) < 4, `rendered pitch ${hz} vs ${m.actual}`);
      console.log(`polarity ${minus ? "-" : "+"}, ${locked ? "Locked" : "Free"}: ${hz.toFixed(3)} Hz`);
    }
  }
}
assert.ok(render(native, { amp: 0 }).every(v => v === 0), "amp zero stays silent");
assert.deepEqual(render(native, { hz: 0 }), render(native, { hz: 10 }), "explicit frequency floor");
assert.deepEqual(render(native, { hz: NaN }), render(native, { hz: 10 }), "nonfinite frequency floor");
render(native, { moving: true, damping: 1, hold: 1 });
for (const hz of [110, 7040, 14000]) {
  const bright = model(hz, 48000, 0, 1, false, 0, false, 1);
  const dark = model(hz, 48000, 1, 1, false, 0, false, 1);
  assert.ok(dark.tauAt(dark.actual) <= bright.tauAt(bright.actual), "damping absorbs energy");
  render(native, { hz, damping: 1 });
}
for (const type of ["comb_pluck", "mode_resonator"]) {
  function control(x) {
    const h = x[`soemdsp_${type}_create`]();
    const out = new Float64Array(8192);
    for (let i = 0; i < out.length; i++) out[i] = type === "comb_pluck"
      ? x.soemdsp_comb_pluck_sample(h, Number(i === 0), 440, 1, 0.35, 1, 7, 0, 0, 0, 0, 0.5, 0, 0, 1, 48000)
      : x.soemdsp_mode_resonator_sample(h, Number(i === 0), 440, 1, 0, 1, 0, 0, 0.5, 0, 7, 0, 0, 48000);
    x[`soemdsp_${type}_destroy`](h);
    return out;
  }
  assert.deepEqual(control(native), control(baseline), `${type} unchanged`);
}
console.log("PASS: metadata, passive decay, polarity/pitch, moving frequency, edge inputs, unchanged sibling DSP");
