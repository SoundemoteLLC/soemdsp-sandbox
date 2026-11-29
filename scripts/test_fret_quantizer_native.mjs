import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
for (const binary of ["fret_quantizer/fret_quantizer.wasm", "combined/soemdsp_combined.wasm"]) {
  const { instance } = await WebAssembly.instantiate(fs.readFileSync(path.join(root, "native_modules", binary)), {
    env: { emo_process_block() { throw new Error("Fret test must not run the unrelated EMO module"); } },
  });
  const api = instance.exports;
  assert.equal(api.soemdsp_fret_quantizer_version(), 7, `${binary}: rebuilt finite fret-contact implementation`);
  const memory = new DataView(api.memory.buffer);
  const ptr = memory.byteLength - 16;
  function sample(h, pitch, shapes, options = {}) {
    const out = api.soemdsp_fret_quantizer_sample(h, pitch, options.mask ?? 4095,
      options.stick ?? 1, options.overshoot ?? 0, options.settle ?? 80,
      ...shapes, options.source ?? 0, options.reach ?? 0, options.rate ?? 48000, ptr, ptr + 8);
    return [memory.getFloat64(ptr, true), memory.getFloat64(ptr + 8, true), out];
  }
  function at(direction, pitch, shapes, options) {
    const h = api.soemdsp_fret_quantizer_create();
    assert(h > 0);
    sample(h, pitch + (direction === "up" ? -0.001 : 0.001), shapes, options);
    const result = sample(h, pitch, shapes, options);
    api.soemdsp_fret_quantizer_destroy(h);
    return result;
  }
  const near = (actual, expected, label, epsilon = 1e-8) => assert(Math.abs(actual - expected) < epsilon, `${binary}: ${label}: ${actual} vs ${expected}`);
  for (const [index, normalize] of [[0, v => v], [1, v => (v + 1) / 2]]) {
    for (const direction of ["up", "down"]) {
      near(normalize(at(direction, 60, [1, 1, 1, 1])[index]), 1, "smooth peak on fret");
      near(normalize(at(direction, 60.5, [1, 1, 1, 1])[index]), 0, "smooth trough between frets");
      near(normalize(at(direction, 60.25, [1, 1, 1, 1])[index]), 0.5, "full-width smooth side");
      for (const mask of [4095, 5, 0]) {
        const before = normalize(at(direction, 60 - 1e-5, [1, 1, 1, 1], { mask })[index]);
        const after = normalize(at(direction, 60 + 1e-5, [1, 1, 1, 1], { mask })[index]);
        near(before, after, "no jump across fret at full softness", 1e-6);
        assert(before > 0.9999 && after > 0.9999);
        for (const sign of [-1, 1]) {
          near(normalize(at(direction, 60 + sign * 0.005, [0, 0, 0, 0], { mask, reach: 1 })[index]), 1, "hard contact inside explicit 1-cent reach");
          near(normalize(at(direction, 60 + sign * 0.02, [0, 0, 0, 0], { mask, reach: 1 })[index]), 0, "hard contact outside explicit 1-cent reach");
        }
      }
    }
    for (const softness of [0, 0.05, 0.25, 0.5, 1]) {
      const shapes = [softness, softness, softness, softness];
      for (let i = 1; i < 100; i++) {
        const t = i / 100;
        near(at("up", 60 + t, shapes)[index], at("down", 61 - t, shapes)[index], "matching directions mirror");
        const value = normalize(at("up", -12 + t, shapes)[index]);
        assert(value >= -1e-12 && value <= 1 + 1e-12, "bounded at negative pitches");
      }
      if (softness > 0) near(normalize(at("up", 60 + softness / 2, shapes)[index]), 0, "softness grows return width");
    }
  }
  for (const direction of ["up", "down"]) {
    const a = at(direction, 60.25, [0, 1, 1, 0]);
    const b = at(direction, 60.25, [1, 0, 0, 1]);
    assert(Math.abs(a[0] - b[0]) > 0.1 && Math.abs(a[1] - b[1]) > 0.1, "independent directional/output controls");
    const noStick = at(direction, 60.25, [1, 1, 1, 1], { stick: 0 });
    const fullStick = at(direction, 60.25, [1, 1, 1, 1], { stick: 1 });
    near(noStick[0], fullStick[0], "Stick does not override 0-1 softness");
    near(noStick[1], fullStick[1], "Stick does not override bipolar softness");
    near(noStick[2], 60.25, "zero Stick retains linear pitch");
    near(fullStick[2], 60, "full Stick retains hard pitch snap");
  }
  for (let key = 0; key < 4; key++) {
    const direction = "up";
    const position = key % 2 === 0 ? 60.75 : 60.25;
    const shapes = [1, 1, 1, 1];
    shapes[key] = 0;
    const changed = at(direction, position, shapes);
    const original = at(direction, position, [1, 1, 1, 1]);
    const output = key < 2 ? 0 : 1;
    assert(Math.abs(changed[output] - original[output]) > 0.1, "selected output/direction changes");
    near(changed[1 - output], original[1 - output], "other output is independent");
    const reverse = direction === "up" ? "down" : "up";
    const mirrored = at(reverse, 121 - position, shapes);
    near(mirrored[output], changed[output], "entry/departure roles mirror with direction");
    const otherSide = key % 2 === 0 ? 60.25 : 60.75;
    near(at(direction, otherSide, shapes)[output], at(direction, otherSide, [1, 1, 1, 1])[output], "entry and departure are independent");
  }
  for (const mask of [4095, 2741, 0]) {
    const h = api.soemdsp_fret_quantizer_create();
    const shapes = [0, 1, 1, 0];
    const options = { mask };
    sample(h, 60.1, shapes, options);
    sample(h, 60.8, shapes, options);
    const reversed = sample(h, 60.6, shapes, options);
    const reference = at("up", 60.6, shapes, options);
    near(reversed[0], reference[0], "between-fret reversal retains entry/departure orientation");
    near(reversed[1], reference[1], "both outputs share the latched orientation");
    sample(h, 60, shapes, options);
    const departed = sample(h, 59.8, shapes, options);
    const down = at("down", 59.8, shapes, options);
    near(departed[0], down[0], "orientation changes on fret crossing");
    near(departed[1], down[1], "bipolar orientation changes on fret crossing");
    const retraced = sample(h, 59.9, shapes, options);
    near(retraced[0], at("down", 59.9, shapes, options)[0], "second reversal retraces the downward curve");
    api.soemdsp_fret_quantizer_destroy(h);
  }
  const h = api.soemdsp_fret_quantizer_create();
  sample(h, 60.2, [1, 1, 1, 1], { overshoot: 1 });
  assert(sample(h, 60.8, [1, 1, 1, 1], { overshoot: 1 })[2] > 61, "organic pitch overshoot remains");
  let settled;
  for (let i = 0; i < 48000; i++) settled = sample(h, 60.8, [1, 1, 1, 1], { overshoot: 1 });
  assert(Math.abs(settled[2] - 61) < 1e-5, "organic pitch settles");
  for (const rate of [44100, 96000]) {
    const actual = at("down", 60.25, [0.3, 0.7, 0.2, 0.9], { rate });
    const reference = at("down", 60.25, [0.3, 0.7, 0.2, 0.9], { rate: 48000 });
    near(actual[0], reference[0], "position-based modulation, no sample-rate dependence");
    near(actual[1], reference[1], "position-based bipolar modulation");
  }
  api.soemdsp_fret_quantizer_destroy(h);
  const sources = [0, 1, 2].map(() => api.soemdsp_fret_quantizer_create());
  const shapes = [1, 1, 1, 1];
  sources.forEach((handle, source) => sample(handle, 60.2, shapes, { source, overshoot: 1 }));
  const stages = sources.map((handle, source) => sample(handle, 60.7, shapes, { source, overshoot: 1 }));
  near(stages[0][2], stages[1][2], "source selector does not alter pitch");
  near(stages[1][2], stages[2][2], "Final observes the same pitch output");
  near(stages[0][0], at("up", 60.7, shapes)[0], "Input observes raw incoming pitch");
  near(stages[1][0], 1, "Fretted observes snapped pitch before overshoot");
  near(stages[2][0], at("up", stages[2][2], shapes)[0], "Final observes actual overshooting pitch");
  assert(stages[2][0] < 0.99, "Final shows movement away from the fret");
  for (let i = 0; i < 24000; i++) {
    const results = sources.map((handle, source) => sample(handle, 60.7, shapes, { source, overshoot: 1 }));
    near(results[0][2], results[2][2], "source switching never feeds back into pitch settling");
    if (i === 23999) assert(results[2][0] > stages[2][0], "Final follows the pitch settling back onto the fret");
  }
  sources.forEach(handle => api.soemdsp_fret_quantizer_destroy(handle));
  const switched = api.soemdsp_fret_quantizer_create();
  sample(switched, 60.25, [0, 1, 0, 1], { source: 1 });
  const changedSource = sample(switched, 60.25, [0, 1, 0, 1], { source: 0 });
  near(changedSource[0], 0.5, "changing source reanchors its latch without a false fret hit");
  api.soemdsp_fret_quantizer_destroy(switched);
  const hard = [0, 0, 0, 0];
  const rawContact = at("up", 62.8, hard, { source: 0, stick: 0.68, reach: 1, mask: 2741 });
  const frettedContact = at("up", 62.8, hard, { source: 1, stick: 0.68, reach: 1, mask: 2741 });
  assert(Math.abs(frettedContact[2] - 62) < 0.01 && frettedContact[2] !== 62, "regression uses near-fret output, not exact equality");
  near(rawContact[0], 0, "raw input is outside contact");
  near(frettedContact[0], 1, "0/0 gate follows fretted output proximity, not raw input");
  near(frettedContact[1], 1, "bipolar hard contact shares the selected source");
  near(rawContact[2], frettedContact[2], "contact reach never changes pitch");
  near(at("up", 60.02, hard, { reach: 1 })[0], 0, "narrow reach excludes two cents");
  near(at("up", 60.02, hard, { reach: 3 })[0], 1, "reach comes from the parameter");
  const held = api.soemdsp_fret_quantizer_create();
  for (let i = 0; i < 100; i++) near(sample(held, 62.8, hard, { source: 1, stick: 0.68, reach: 1, mask: 2741 })[0], 1, "hard contact holds, not a crossing pulse");
  api.soemdsp_fret_quantizer_destroy(held);
  console.log(`ok ${binary}: entry/departure curves, fret-latched orientation, independent outputs, and organic settling`);
}
