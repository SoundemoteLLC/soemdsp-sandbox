import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync("public/node-graph-gradient-page.js", "utf8");
const context = vm.createContext({
  console,
  NodeGraphGradients: {
    metaFor: (node, key) => node.paramMeta?.[key] || null,
    toSlider: (meta, value) => (Number(value) - meta.min) / (meta.max - meta.min),
    isDiscrete: (meta) => Array.isArray(meta.choices) || Number(meta.step) >= 1,
    curveProgress: (t, stop) => stop.curves?.n?.mode?.shape === "hold" ? (t < 1 ? 0 : 1) : t,
  },
  nodeGraphMvp: { patch: null },
});
vm.runInContext(source, context, { filename: "node-graph-gradient-page.js" });
vm.runInContext(`
  nodeGraphGradientEditSyncOutlines = () => {};
  nodeGraphGradientPageCommit = (next) => { nodeGraphMvp.patch.gradients = next; };
`, context);

const patch = {
  nodes: [],
  gradients: [{
    id: "g1", name: "Gradient 1", enabled: true, position: 0.5,
    origin: { n: { cutoff: 0.2 } }, params: [{ nodeId: "n", key: "cutoff" }],
    stops: [
      { id: "s1", pos: 0, offsets: { n: { cutoff: 0.1 } } },
      { id: "s2", pos: 1, offsets: { n: { cutoff: 0.3 } } },
    ],
  }],
};
const node = {
  id: "n", type: "filter", params: { cutoff: 0.4, frequency: 100, mode: 0 },
  paramMeta: {
    cutoff: { min: 0, max: 1, step: 0.01 },
    frequency: { min: 0, max: 200, step: 0.01 },
    mode: { min: 0, max: 1, step: 1, choices: ["Off", "On"] },
  },
};
context.nodeGraphMvp.patch = patch;
vm.runInContext(`
  nodeGraphGradientPageState.editGradientId = "g1";
  nodeGraphGradientPageState.snappedStops.delete("g1");
`, context);

assert.equal(context.nodeGraphGradientPagePasteSettings(node, { cutoff: 0.8, frequency: 160, mode: 1 }), true);
let gradient = patch.gradients[0];
assert.equal(gradient.stops.length, 3);
const inserted = gradient.stops.find((stop) => stop.pos === 0.5);
assert.ok(inserted, "creates exactly one stop at Blend");
assert.ok(Math.abs(inserted.offsets.n.cutoff - 0.6) < 1e-12);
assert.ok(Math.abs(inserted.offsets.n.frequency - 0.3) < 1e-12);
assert.equal(inserted.offsets.n.mode, 1);
assert.equal(gradient.origin.n.frequency, 0.5);
assert.equal(gradient.stops.find((stop) => stop.id === "s1").offsets.n.frequency, 0);
assert.equal(inserted.curves.n.mode.shape, "hold");
assert.equal(node.params.frequency, 100, "does not overwrite the module's live/base params");

vm.runInContext(`nodeGraphGradientPageState.snappedStops.set("g1", "s2");`, context);
assert.equal(context.nodeGraphGradientPagePasteSettings(node, { frequency: 40 }), true);
gradient = patch.gradients[0];
assert.equal(gradient.stops.length, 3, "snapped paste updates the stop without adding one");
assert.ok(Math.abs(gradient.stops.find((stop) => stop.id === "s2").offsets.n.frequency + 0.3) < 1e-12);
console.log("Gradient paste-to-stop regression passed");
