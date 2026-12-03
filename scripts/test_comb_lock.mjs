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
assert.equal(native.soemdsp_comb_resonator_version(), 6);
const ptr = native.soemdsp_comb_resonator_metadata_json();
const metadata = JSON.parse(new TextDecoder().decode(new Uint8Array(native.memory.buffer,
  ptr, native.soemdsp_comb_resonator_metadata_json_size())));
assert.ok(metadata.inputs.includes("Pitch"));
assert.deepEqual(metadata.parameters.find(p => p.key === "tuning").choices, ["Off", "On"]);

function render(x, { hz = 440, multiple = 13.8, minus = 0, locked = 1, moving = false, amp = 1 } = {}) {
  const handle = x.soemdsp_comb_resonator_create();
  assert.ok(handle > 0);
  const out = new Float64Array(48000);
  for (let i = 0; i < out.length; i++) {
    const f = moving ? (i < 12000 ? hz : hz * (1 + 0.5 * Math.sin(i / 5000))) : hz;
    out[i] = x.soemdsp_comb_resonator_sample(handle, Number(i === 0), f, 1,
      multiple, 0, minus, amp, 48000, locked, 0, 220);
  }
  x.soemdsp_comb_resonator_destroy(handle);
  assert.ok(out.every(Number.isFinite), "finite audio");
  return out;
}
for (const minus of [0, 1]) {
  for (const locked of [0, 1]) {
    const out = render(native, { minus, locked });
    assert.ok(out.some(v => Math.abs(v) > 0.01), "audible impulse response");
    const m = model(440, 48000, 440 * 13.8, 1, false, minus, false, locked);
    assert.ok(m.g > 0 && m.g < 1, "passive feedback");
    if (locked) assert.ok(Math.abs(1200 * Math.log2(m.actual / 440)) < 0.5, "locked fundamental");
    // Rich comb tails and a decaying DC component do not have reliable zero
    // crossings. Measure the fundamental in a narrow, Hann-windowed band.
    const windowed = out.slice(4000, 28000).map((v, i) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / 23999)));
    let hz = m.actual, best = -1;
    for (let j = -40; j <= 40; j++) {
      const probe = m.actual + j * 0.1, omega = 2 * Math.PI * probe / 48000;
      const coefficient = 2 * Math.cos(omega);
      let a = 0, b = 0;
      for (const v of windowed) { const next = v + coefficient * a - b; b = a; a = next; }
      const power = a * a + b * b - coefficient * a * b;
      if (power > best) { best = power; hz = probe; }
    }
    assert.ok(Math.abs(1200 * Math.log2(hz / m.actual)) < 4, `rendered pitch ${hz} vs ${m.actual}`);
    console.log(`polarity ${minus ? "-" : "+"}, ${locked ? "Locked" : "Free"}: ${hz.toFixed(3)} Hz`);
  }
}
assert.ok(render(native, { amp: 0 }).every(v => v === 0), "amp zero stays silent");
assert.deepEqual(render(native, { hz: 0 }), render(native, { hz: 10 }), "explicit frequency floor");
assert.deepEqual(render(native, { hz: NaN }), render(native, { hz: 10 }), "nonfinite frequency floor");
render(native, { moving: true, multiple: 1.35 });
for (const hz of [110, 7040, 14000]) {
  const bright = model(hz, 48000, hz * 48, 1, false, 0, false, 1);
  const dark = model(hz, 48000, hz * 1.35, 1, false, 0, false, 1);
  assert.ok(dark.tauAt(dark.actual) <= bright.tauAt(bright.actual), "damping absorbs energy");
  render(native, { hz, multiple: 1.35 });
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
