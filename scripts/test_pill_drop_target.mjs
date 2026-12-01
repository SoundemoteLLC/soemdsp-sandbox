#!/usr/bin/env node
// Regression: a cable dropped on the OUTER half of a collapsed IO (View A pill)
// circle, the half past the module wall, must hit like the inner half. The pill
// is one target across its whole disk, wins over the empty workspace, and the
// hover verdict mid cable is not cleared by row chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ctx = { console, Math, Number, String, Boolean, Object, Array, Map, Set, Infinity, NaN };
ctx.window = ctx;
vm.createContext(ctx);

// The real pill hit functions from the GL graph (the file is too big to boot here).
const gl = fs.readFileSync("public/node-graph-gl-graph.js", "utf8");
const grab = (name) => {
  const m = gl.match(new RegExp(`function ${name}\\(([\\s\\S]*?)\\n}\\n`));
  assert(m, `${name} not found`);
  return m[0];
};
vm.runInContext(
  ["nodeGraphGlHitPill", "nodeGraphGlHitPillAtClient", "nodeGraphGlHitPillRow"].map(grab).join("\n"),
  ctx,
  { filename: "gl-pill.js" },
);

const row = { name: "row-in0" };
const outRow = { name: "row-out0" };
Object.assign(ctx, {
  nodeGraphGlGraphState: {
    chrome: {
      pills: [
        { id: "m1", io: "input", x: 100, y: 40, r: 7.5 },
        { id: "m1", io: "output", x: 300, y: 40, r: 7.5 },
      ],
    },
  },
  nodeGraphJackHitRadiusPx: () => 8,
  nodeGraphGlHitCovered: () => false,
  nodeGraphClientToZoomSurfacePoint: (x, y) => ({ x, y }),
  nodeGraphNodeElement: () => ({
    querySelector: (sel) => (sel.includes(".input") ? row : sel.includes(".output") ? outRow : null),
  }),
});

// Inner half and OUTER half (past the wall at x = 100) both hit the input pill.
for (const x of [101, 104, 100, 96, 93, 92.5]) {
  assert.equal(vm.runInContext(`nodeGraphGlHitPillAtClient(${x}, 40)?.io ?? null`, ctx), "input", `x=${x} hits the pill`);
}
assert.equal(vm.runInContext("nodeGraphGlHitPillAtClient(80, 40)", ctx), null, "well off the pill is a miss");
assert.equal(vm.runInContext("nodeGraphGlHitPillAtClient(100, 60)", ctx), null, "below the pill is a miss");
// A module plate in front covers it.
ctx.nodeGraphGlHitCovered = () => true;
assert.equal(vm.runInContext("nodeGraphGlHitPillAtClient(96, 40)", ctx), null, "covered pill misses");
ctx.nodeGraphGlHitCovered = () => false;

// Wire drop target: the real helpers with the DOM stubbed empty (the pill must win on its own).
const wires = fs.readFileSync("public/node-graph-wires.js", "utf8");
vm.runInContext(wires, ctx, { filename: "wires.js" });
ctx.document = {
  querySelectorAll: () => [],
  elementsFromPoint: () => [],
};
const helpers = ctx.createNodeGraphWireHelpers({});
assert.equal(helpers.patchPointTargetFromPoint(94, 40, "output"), row, "outer half drop from an output lands on the input pill's jack");
assert.equal(helpers.patchPointTargetFromPoint(104, 40, "output"), row, "inner half agrees");
assert.equal(helpers.patchPointTargetFromPoint(94, 40, ""), row, "no source known: the pill still claims");
assert.equal(helpers.patchPointTargetFromPoint(294, 40, "input"), outRow, "an input source lands on the output pill");
assert.equal(helpers.patchPointTargetFromPoint(94, 40, "input"), null, "an input source never lands on the input pill");

// Hover: row chrome under the pointer mid cable does not clear the proximity verdict.
const added = [];
const mkEl = (name) => {
  const el = {
    name,
    classList: {
      contains: (c) => c === "node-io-row",
      add: (c) => added.push(`${name}+${c}`),
      remove: (c) => added.push(`${name}-${c}`),
    },
    closest: () => el,
  };
  return el;
};
ctx.Element = function Element() {};
const chrome = mkEl("chrome");
Object.setPrototypeOf(chrome, ctx.Element.prototype);
const target = mkEl("target");
const state = { wireDragging: { endpoint: { io: "output" } }, portConnectionMode: null };
const controller = ctx.createNodeGraphWireInteractionController({
  state,
  helpers: {
    endpointFromElement: () => ({ io: "input", node: "m1", port: "in" }),
    pointInEndpointHitbox: () => false,
    patchPointTargetFromPoint: () => target,
  },
  workspace: () => ({ contains: () => true }),
});
const event = { target: chrome, clientX: 94, clientY: 40 };
chrome.closest = () => chrome;
controller.handlePatchPointHover(event);
assert(added.includes("target+patch-point-hover"), `mid cable the proximity pass still sets the target, got ${added}`);
added.length = 0;
state.wireDragging = null;
controller.handlePatchPointHover(event);
assert(!added.includes("target+patch-point-hover"), "no cable: row chrome stays a miss");
console.log("Collapsed IO pill drop target regression passed");
