#!/usr/bin/env node
// DISPLAY-IO-2 lane registry, pure logic (no GL): chain order, DAG, cycle / unsupported refusal, bypass pass-through,
// dirty rule, once-per-frame stage options, lane freeing, preview-lane choice.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(root, "public/node-graph-display-lanes.js"), "utf8");
const sandbox = { module: { exports: {} }, console, JSON, Map, Set, Error };
vm.createContext(sandbox);
vm.runInContext(src, sandbox, { filename: "node-graph-display-lanes.js" });
const L = sandbox.module.exports;

const adapters = new Map([
  ["subpixel", { options: () => ({}) }],
  ["screenBend", { options: () => ({}) }],
  ["brightnessContrast", { options: () => ({}) }],
]);
const label = (t) => ({ videoDelay: "Video Delay" }[t] || t);
function graph(edges, types, bypassed = []) {
  const inlets = new Map();
  for (const [from, to] of edges) {
    const k = `${to}\u0000rgba`;
    if (!inlets.has(k)) inlets.set(k, []);
    inlets.get(k).push(from);
  }
  const typeOf = new Map(Object.entries(types));
  const by = new Set(bypassed);
  return { inlets, typeOf, bypassed: (id) => by.has(id) };
}
const resolve = (g) => L.nodeGraphDisplayLaneResolveChain("in", "out", g.inlets, g.typeOf, g.bypassed, adapters, label);
const ids = (r) => r.stages.map((s) => s.id).join(">");

// Order: upstream first.
{
  const g = graph([["in", "sp"], ["sp", "sg"], ["sg", "out"]], { in: "displayIn", sp: "subpixel", sg: "screenBend", out: "displayOut" });
  const r = resolve(g);
  assert.equal(r.ok, true);
  assert.equal(ids(r), "sp>sg");
  assert.equal(r.status, "");
}
// Straight In -> Out: identity chain (zero stages).
{
  const r = resolve(graph([["in", "out"]], { in: "displayIn", out: "displayOut" }));
  assert.equal(r.ok, true);
  assert.equal(r.stages.length, 0);
}
// DAG: Display Out has two feeds; only the one reaching Display In counts.
{
  const g = graph([["gen", "out"], ["in", "bc"], ["bc", "out"]], { gen: "fbmField", in: "displayIn", bc: "brightnessContrast", out: "displayOut" });
  const r = resolve(g);
  assert.equal(r.ok, true);
  assert.equal(ids(r), "bc");
}
// Cycle refused loudly.
{
  const g = graph([["a", "b"], ["b", "a"], ["b", "out"]], { a: "subpixel", b: "screenBend", out: "displayOut" });
  const r = resolve(g);
  assert.equal(r.ok, false);
  assert.equal(r.status, "cycle in Display chain");
}
// A module without a lane adapter: not run, loud.
{
  const g = graph([["in", "vd"], ["vd", "out"]], { in: "displayIn", vd: "videoDelay", out: "displayOut" });
  const r = resolve(g);
  assert.equal(r.ok, false);
  assert.equal(r.status, "not per-display yet: Video Delay");
}
// Unfed Display Out, or fed by another picture source: raw displays, nothing to report.
{
  assert.deepEqual({ ...resolve(graph([], { out: "displayOut" })), stages: [] }, { ok: false, stages: [], status: "" });
  const r = resolve(graph([["gen", "out"]], { gen: "fbmField", out: "displayOut" }));
  assert.equal(r.ok, false);
  assert.equal(r.status, "");
}
// Bypassed effect passes through (also an unregistered one); bypassed Display In switches the chain off.
{
  const types = { in: "displayIn", vd: "videoDelay", sp: "subpixel", out: "displayOut" };
  const r = resolve(graph([["in", "vd"], ["vd", "sp"], ["sp", "out"]], types, ["vd"]));
  assert.equal(r.ok, true);
  assert.equal(ids(r), "sp");
  const off = resolve(graph([["in", "sp"], ["sp", "out"]], types, ["in"]));
  assert.equal(off.ok, false);
}

// Dirty rule.
{
  const tex = {};
  const entry = { texture: tex, gen: 4 };
  const lane = { out: {}, src: tex, seenGen: 4, epoch: 2 };
  assert.equal(L.nodeGraphDisplayLaneNeedsRun(lane, entry, 2), false, "static display, static chain: no run");
  assert.equal(L.nodeGraphDisplayLaneNeedsRun(lane, { texture: tex, gen: 5 }, 2), true, "display repainted");
  assert.equal(L.nodeGraphDisplayLaneNeedsRun(lane, entry, 3), true, "chain changed");
  assert.equal(L.nodeGraphDisplayLaneNeedsRun(lane, { texture: {}, gen: 4 }, 2), true, "face texture replaced (resize)");
  assert.equal(L.nodeGraphDisplayLaneNeedsRun({ ...lane, out: null }, entry, 2), true, "no output yet");
}

// Stage options: once per frame per stage, change detection, shared clocks, animated, pruning.
{
  let pixel = 8;
  let calls = 0;
  const ad = new Map([
    ["subpixel", { options: (id, clock) => { calls += 1; clock.seen = (clock.seen || 0) + 1; return { pixelSize: pixel }; } }],
    ["videoDelay", { animated: true, options: () => ({ frames: 4 }) }],
  ]);
  const state = { sigs: new Map(), clocks: new Map() };
  const stages = [{ id: "sp", type: "subpixel" }];
  assert.equal(L.nodeGraphDisplayLaneStageOptions(state, stages, ad).changed, true, "first frame");
  assert.equal(L.nodeGraphDisplayLaneStageOptions(state, stages, ad).changed, false, "same options");
  pixel = 12;
  const third = L.nodeGraphDisplayLaneStageOptions(state, stages, ad);
  assert.equal(third.changed, true, "a knob moved");
  assert.equal(third.options.get("sp").pixelSize, 12);
  assert.equal(calls, 3, "options read once per frame, not per lane");
  assert.equal(state.clocks.get("sp").seen, 3, "one clock host per stage, kept across frames");
  const withVd = [...stages, { id: "vd", type: "videoDelay" }];
  L.nodeGraphDisplayLaneStageOptions(state, withVd, ad);
  assert.equal(L.nodeGraphDisplayLaneStageOptions(state, withVd, ad).changed, true, "animated stage: every frame");
  L.nodeGraphDisplayLaneStageOptions(state, [], ad);
  assert.equal(state.sigs.size, 0, "stages that left are forgotten");
  assert.equal(state.clocks.size, 0);
}

// Freeing: every stage host through its module's dispose, then the input surface.
{
  const disposed = [];
  const deleted = [];
  const gl = { isContextLost: () => false, deleteFramebuffer: (x) => deleted.push(x), deleteTexture: (x) => deleted.push(x) };
  const ad = { dispose: (host) => disposed.push(host.id) };
  const lane = { input: { fbo: "fbo", texture: "tex" }, out: {}, stages: new Map([["a", { adapter: ad, host: { id: "a" } }], ["b", { adapter: ad, host: { id: "b" } }]]) };
  L.nodeGraphDisplayLaneFree(gl, lane);
  assert.deepEqual(disposed, ["a", "b"]);
  assert.deepEqual(deleted, ["fbo", "tex"]);
  assert.equal(lane.stages.size, 0);
  assert.equal(lane.out, null);
  const S = L.nodeGraphDisplayLaneState;
  S.lanes.set("k", { input: null, out: {}, stages: new Map() });
  L.nodeGraphDisplayLanesReset(null);
  assert.equal(S.lanes.size, 0, "reset after context loss drops lanes without touching GL");
}

// Output accessor: the renderer's finished surface.
{
  const out = L.nodeGraphDisplayLaneOutput({ key: "_x" }, { _x: { alive: true, width: 10, height: 6, shown: { texture: "T" } } });
  assert.deepEqual({ ...out }, { texture: "T", width: 10, height: 6 });
  const read = L.nodeGraphDisplayLaneOutput({ key: "_x", surface: "read" }, { _x: { alive: true, width: 2, height: 2, read: { texture: "R" } } });
  assert.equal(read.texture, "R");
  assert.equal(L.nodeGraphDisplayLaneOutput({ key: "_x" }, { _x: { alive: false, shown: { texture: "T" } } }), null);
}

// Preview lane (Decision 1).
{
  const cands = [
    { key: "scopeB#face", nodeId: "scopeB", picture: false },
    { key: "glass#face", nodeId: "glass", picture: true },
    { key: "scopeA#face", nodeId: "scopeA", picture: false },
    { key: "scopeA#face:1", nodeId: "scopeA", picture: false },
  ];
  const order = ["knob", "glass", "scopeA", "scopeB"];
  assert.equal(L.nodeGraphDisplayLanePreviewKey("scopeB", cands, order), "scopeB#face", "last selected display");
  assert.equal(L.nodeGraphDisplayLanePreviewKey("scopeA", cands, order), "scopeA#face", "its first display slot");
  assert.equal(L.nodeGraphDisplayLanePreviewKey("glass", cands, order), "glass#face", "a picture module the user picked");
  assert.equal(L.nodeGraphDisplayLanePreviewKey("knob", cands, order), "scopeA#face", "no display: first plain display in patch order");
  assert.equal(L.nodeGraphDisplayLanePreviewKey("", cands, order), "scopeA#face", "nothing selected yet: fallback");
  assert.equal(L.nodeGraphDisplayLanePreviewKey("", [cands[1]], order), "", "only picture displays: no fallback");
}

// Registration contract.
assert.throws(() => L.nodeGraphDisplayLaneRegister("x", {}), /options/);

console.log("test_display_lanes: ok");
