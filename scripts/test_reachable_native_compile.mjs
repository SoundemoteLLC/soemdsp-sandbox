#!/usr/bin/env node
// Unwired modules stay out of the DSP plan; wiring them in later includes them.
// An unwired visualSink / planFreeRun Spectral Reverb must not seed reachability.
//   node scripts/test_reachable_native_compile.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const defs = {
  output: { inputs: ["Mono", "Left", "Right"], outputs: ["Mono", "Left", "Right"] },
  hyperpluck: { inputs: ["f", "Reset"], outputs: ["Left", "Right"] },
  keyboard: { inputs: [], outputs: ["f", "Trigger"] },
  spectralReverb: {
    visualSink: true,
    planFreeRun: true,
    inputs: ["In", "Left", "Right"],
    outputs: ["Mono", "Left", "Right"],
  },
  plot1d: { visualSink: true, inputs: ["In", "Trig"], outputs: ["Thru"] },
  polyBlep: { inputs: [], outputs: ["Out"] },
  hyperbolicDecay: { inputs: ["Trigger"], outputs: ["Out"] },
  range: { inputs: ["In"], outputs: ["Out"] },
  numberReadout: { visualSink: true, inputs: ["In"], outputs: [] },
};

const context = vm.createContext({
  nodeGraphModuleDefinitions: defs,
  nodeGraphOutputInputPorts: Object.freeze(["Mono", "Left", "Right"]),
  nodeGraphRuntimeBypassedNodeIds: () => new Set(),
  nodeGraphPatchNodeValidInputPorts: (node) => defs[node?.type]?.inputs || [],
  nodeGraphPatchNodeValidOutputPorts: (node) => defs[node?.type]?.outputs || [],
  nodeGraphCanonicalInputPort: (_type, port) => port,
  nodeGraphCanonicalOutputPort: (_type, port) => port,
  nodeGraphModuleIsLiveControllerAlwaysReachable: (type) => type === "keyboard",
  nodeGraphMvp: { moduleOscilloscopesVisible: true, patch: {} },
  nodeGraphPatchNodeBufferedInputs: (node) => defs[node?.type]?.inputs || [],
  nodeGraphPatchNodeVisualInputs: () => [],
  nodeGraphFiniteNumber: (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback),
  nodeGraphBufferedInputSampleLimit: 262144,
  normalizeNodeGraphPatchTiming: (timing) => timing || {},
  nodeGraphModuleProducesOutputWithoutSignalInput: (type) => !(defs[type]?.inputs || []).length,
  nodeGraphNodeDisplayName: (id) => id,
  nodeGraphModuleIsPlanSourceType: (type) => type === "hyperpluck" || type === "polyBlep" || type === "keyboard",
  nodeGraphModuleIsGraphType: () => false,
  nodeGraphModuleDisplayRendererForNode: () => "",
  nodeGraphSignalWireIdentity: (c) => [c.sourceNode, c.sourcePort, c.destinationNode, c.destinationPort].join("."),
  nodeGraphModulationWireIdentity: (m) => [m.sourceNode, m.sourcePort, m.destinationNode, m.destinationParam].join("."),
  nodeGraphGraphWireIdentity: (c) => [c.sourceNode, c.sourcePort, c.destinationNode, c.destinationGraphInput].join("."),
  console,
});
vm.runInContext(
  fs.readFileSync(path.join(root, "public/node-graph-execution-plan.js"), "utf8"),
  context,
);

function compile(patch) {
  return context.compileNodeGraphExecutionPlan(patch);
}

function ids(list) {
  return new Set((list || []).map(String));
}

const baseNodes = [
  { id: "output", type: "output" },
  { id: "hyperpluck-1", type: "hyperpluck" },
  { id: "keyboard-1", type: "keyboard" },
  { id: "plot1d-1", type: "plot1d" },
  { id: "hyperbolicDecay-1", type: "hyperbolicDecay" },
  { id: "range-1", type: "range" },
  { id: "hyperbolicDecay-2", type: "hyperbolicDecay" },
  { id: "spectralReverb-1", type: "spectralReverb" },
  { id: "polyBlep-1", type: "polyBlep" },
  { id: "numberReadout-1", type: "numberReadout" },
];
const baseConnections = [
  { sourceNode: "keyboard-1", sourcePort: "f", destinationNode: "hyperpluck-1", destinationPort: "f" },
  { sourceNode: "keyboard-1", sourcePort: "Trigger", destinationNode: "hyperpluck-1", destinationPort: "Reset" },
  { sourceNode: "keyboard-1", sourcePort: "Trigger", destinationNode: "hyperbolicDecay-1", destinationPort: "Trigger" },
  { sourceNode: "keyboard-1", sourcePort: "Trigger", destinationNode: "hyperbolicDecay-2", destinationPort: "Trigger" },
  { sourceNode: "hyperbolicDecay-1", sourcePort: "Out", destinationNode: "range-1", destinationPort: "In" },
  { sourceNode: "hyperpluck-1", sourcePort: "Left", destinationNode: "output", destinationPort: "Left" },
  { sourceNode: "hyperpluck-1", sourcePort: "Right", destinationNode: "output", destinationPort: "Right" },
  { sourceNode: "hyperpluck-1", sourcePort: "Left", destinationNode: "plot1d-1", destinationPort: "In" },
];

const plan = compile({ nodes: baseNodes, connections: baseConnections, modulations: [] });
const reachable = ids(plan.reachableNodes);
const inactive = ids(plan.inactiveNodes);

assert.ok(reachable.has("output"));
assert.ok(reachable.has("hyperpluck-1"));
assert.ok(reachable.has("keyboard-1"));
assert.ok(reachable.has("plot1d-1"), "a scope fed by connected audio stays reachable");
assert.ok(reachable.has("hyperbolicDecay-1"));
assert.ok(reachable.has("range-1"));
assert.ok(reachable.has("hyperbolicDecay-2"), "cable-forward from a live keyboard keeps the destination");
assert.ok(!reachable.has("spectralReverb-1"), "unwired Spectral Reverb must not run STFT for its face");
assert.ok(inactive.has("spectralReverb-1"));
assert.ok(!reachable.has("polyBlep-1"));
assert.ok(inactive.has("polyBlep-1"));
assert.ok(!reachable.has("numberReadout-1"));
assert.ok(!plan.order.includes("spectralReverb-1"));
assert.ok(plan.order.includes("hyperpluck-1"));
assert.ok(plan.order.includes("plot1d-1"));

const wired = compile({
  nodes: baseNodes,
  connections: [
    ...baseConnections,
    { sourceNode: "hyperpluck-1", sourcePort: "Left", destinationNode: "spectralReverb-1", destinationPort: "In" },
    { sourceNode: "polyBlep-1", sourcePort: "Out", destinationNode: "output", destinationPort: "Mono" },
  ],
  modulations: [],
});
const after = ids(wired.reachableNodes);
assert.ok(after.has("spectralReverb-1"), "wiring a leftover Spectral Reverb starts processing it");
assert.ok(after.has("polyBlep-1"), "wiring a leftover oscillator into Output starts processing it");
assert.ok(after.has("hyperpluck-1"));
assert.ok(after.has("plot1d-1"));
assert.ok(after.has("output"));

// Worklet helpers: only reachable native ids are compiled; missing lists keep all.
const helperSrc = fs.readFileSync(path.join(root, "public/node-live-audio-worklet-native-graph.js"), "utf8");
const start = helperSrc.indexOf("NodeLiveAudioProcessor.prototype.storeNativeGraphReachableFromPlan");
const end = helperSrc.indexOf("NodeLiveAudioProcessor.prototype.nativeGraphKeyParts");
assert.ok(start >= 0 && end > start);
const helperCtx = vm.createContext({ NodeLiveAudioProcessor: { prototype: {} } });
vm.runInContext(helperSrc.slice(start, end), helperCtx);
const proto = helperCtx.NodeLiveAudioProcessor.prototype;
const proc = { nodes: new Map([["keep", {}], ["skip", {}]]) };
proto.storeNativeGraphReachableFromPlan.call(proc, { reachableNodes: ["keep"] });
assert.equal(proto.nativeGraphNodeIsReachable.call(proc, "keep"), true);
assert.equal(proto.nativeGraphNodeIsReachable.call(proc, "skip"), false);
const procAll = { nodes: new Map([["keep", {}], ["skip", {}]]) };
proto.storeNativeGraphReachableFromPlan.call(procAll, {});
assert.equal(proto.nativeGraphNodeIsReachable.call(procAll, "skip"), true);
const procInactive = { nodes: new Map([["keep", {}], ["skip", {}]]) };
proto.storeNativeGraphReachableFromPlan.call(procInactive, { inactiveNodes: ["skip"] });
assert.equal(proto.nativeGraphNodeIsReachable.call(procInactive, "keep"), true);
assert.equal(proto.nativeGraphNodeIsReachable.call(procInactive, "skip"), false);

console.log("Reachable-only compile: unwired visualSink/planFreeRun leftovers stay inactive; wiring them in starts processing; connected output and scope paths stay live.");
