import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = vm.createContext({ console });
for (const file of ["node-graph-segment-curves.js", "node-graph-gradients.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, "public", file), "utf8"), context);
}
const api = context.NodeGraphGradients;
const saved = (value) => JSON.parse(JSON.stringify(value));
const normalize = (g) => api.normalize([saved(g)])[0];
const sample = (g, x) => {
  const stops = g.stops;
  if (x <= stops[0].pos) return stops[0].offsets.n.value;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1];
    if (x < b.pos) return a.offsets.n.value + (b.offsets.n.value - a.offsets.n.value)
      * api.curveProgress((x - a.pos) / (b.pos - a.pos), a, "n", "value");
  }
  return stops.at(-1).offsets.n.value;
};

for (const positions of [[0.1, 0.37, 0.91], [0, 0.1, 0.37, 0.78, 1]]) {
  for (const shape of ["rational", "exponential", "log", "smoothstep", "smootherstep", "hold"]) {
    const original = normalize({ id: "g", name: "Reverse", enabled: true, position: 0.3,
      origin: {}, params: [{ nodeId: "n", key: "value" }], stops: positions.map((pos, i) => ({
        id: `s${i}`, pos, color: ["#123456", "#abcdef", "#223344", "#556677", "#8899aa"][i],
        offsets: { n: { value: i / positions.length } },
        curves: { n: { value: { shape, skew: i === 0 ? 0 : (i % 2 ? -0.4 : 0.6) } } },
      })) });
    const before = saved(original);
    const reverse = normalize(api.reverse(original));
    reverse.stops.forEach((stop, i) => {
      const source = original.stops.at(-1 - i);
      assert.equal(stop.pos, 1 - source.pos);
      assert.deepEqual(saved(stop.offsets), saved(source.offsets));
      assert.equal(stop.color, source.color);
    });
    for (let i = 1; i < 100; i++) {
      const x = i / 101;
      assert.ok(Math.abs(sample(reverse, x) - sample(original, 1 - x)) < 1e-10, `${shape}: mirrored curve at ${x}`);
    }
    assert.deepEqual(saved(normalize(api.reverse(saved(reverse)))), before, "double reverse survives save/load exactly");
    assert.deepEqual(saved(original), before, "input is unchanged");
  }
}
for (const stops of [[], [{ id: "one", pos: 0.1, offsets: {} }], [
  { id: "a", pos: 0.5, offsets: {} }, { id: "b", pos: 0.5, offsets: {} },
]]) {
  const g = normalize({ id: "edge", stops, params: [], origin: {} });
  assert.deepEqual(saved(normalize(api.reverse(normalize(api.reverse(g))))), saved(g));
}
console.log("PASS Gradient Reverse: 3/5 stops, all six curves, exact saved double reverse, colors/values, empty/single/coincident stops");
