import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const context = vm.createContext({ Math, Number });
vm.runInContext(fs.readFileSync("public/modules/combPluck/pluck-hit-display.js", "utf8"), context);
const native = (await WebAssembly.instantiate(fs.readFileSync(process.argv[2]), {})).instance.exports;
let worst = 0;
for (const hz of [110, 440, 7040, 14000]) for (const cutoffHz of [0, 2000, 100000])
  for (const minus of [0, 1]) for (const locked of [0, 1]) {
    const js = context.nodeGraphCombLockModel(hz, 48000, cutoffHz, 1, 0, minus, 0, locked);
    const values = [js.dRead, js.pole, js.g, js.tauLp, ...js.coefficients];
    values.forEach((value, field) => {
      const expected = native.comb_lock_probe(field, hz, cutoffHz, 1, 0, minus, 0, locked);
      const error = Math.abs(value - expected);
      worst = Math.max(worst, error);
      assert.ok(error < 1e-9, `${hz}/${cutoffHz}/${minus}/${locked}: field ${field}, delta ${error}`);
    });
  }
console.log(`PASS native/display solver agreement: 48 settings, 384 values; max error ${worst}`);
