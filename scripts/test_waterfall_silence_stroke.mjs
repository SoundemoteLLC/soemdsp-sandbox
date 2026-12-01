#!/usr/bin/env node
// Regression: the Waterfall stroke must not draw the 0 line for audio at or
// below Planck (silence). Bars already skipped silent columns; the stroke
// (waveYs, added with the waveform stroke) did not.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const src = fs.readFileSync("public/node-graph-module-scope-waterfall.js", "utf8");
const strokes = [];
const ctx = {
  console, Math, Number, String, Boolean, Object, Array, Float64Array, Infinity, NaN,
  nodeGraphFiniteNumber: (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb),
};
vm.createContext(ctx);
// The real shared Planck constant, not a copy.
vm.runInContext(fs.readFileSync("public/node-graph-semath.js", "utf8"), ctx, { filename: "semath.js" });
vm.runInContext(src, ctx, { filename: "waterfall.js" });
// Stub only the GL/canvas plate (declared by the file, so replace after load).
Object.assign(ctx, {
  nodeGraphWaterfallEnsureHold: () => true,
  nodeGraphWaterfallScrollHold: () => {},
  nodeGraphWaterfallPresentHold: () => {},
  nodeGraphWaterfallGlClearColumn: () => {},
  nodeGraphWaterfallStampColumnFills: () => {},
  nodeGraphWaterfallStampGateStrip: () => {},
  nodeGraphOnsetGlStrokePolyline: (_c, pts) => { strokes.push(pts.map((p) => p.y)); },
});

function run(fill, ink = "stroke") {
  strokes.length = 0;
  const n = 4096;
  const buffer = new Float64Array(n);
  for (let i = 0; i < n; i += 1) buffer[i] = fill(i);
  const canvas = { width: 64, height: 64, _waterfall: {} };
  const spec = {
    slot: { type: "output" },
    settings: { barInk: ink },
    buffer,
    bg: "#000000",
  };
  vm.runInContext(
    "this.__r = nodeGraphWaterfallSmoothAdvance(null, __canvas, __spec, { advancePx: 32, barPx: 1, sampleStart: 0, sampleEnd: 4096, colPx: 0 });",
    Object.assign(ctx, { __canvas: canvas, __spec: spec }),
  );
  return strokes.slice();
}

for (const ink of ["stroke", "both"]) {
  const loud = run((i) => 0.5 * Math.sin(i * 0.05), ink);
  assert(loud.length > 0, `${ink}: loud signal must still draw a stroke`);
  for (const level of [0, 1e-9, -9e-8, 1e-7]) {
    const quiet = run(() => level, ink);
    assert.equal(quiet.length, 0, `${ink}: |x| <= Planck (${level}) must draw no stroke, got ${quiet.length} polylines`);
  }
  const justAbove = run(() => 2e-7, ink);
  assert(justAbove.length > 0, `${ink}: |x| just above Planck is alive and must draw`);
}
console.log("Waterfall silence (Planck) stroke regression passed");