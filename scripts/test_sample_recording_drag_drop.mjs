import assert from "node:assert/strict";
import fs from "node:fs";

const bindings = fs.readFileSync("public/node-graph-render-live-event-bindings.js", "utf8");
const settings = fs.readFileSync("public/node-graph-sample-waveform.js", "utf8");
const modules = fs.readFileSync("public/node-graph-module-rendering.js", "utf8");

assert(bindings.includes('application/x-soemdsp-rendered-sample'), "recorded render drag payload is registered");
assert(bindings.includes('openNodeGraphRenderedSampleDropMenu(event.clientX, event.clientY)'), "empty graph drop opens the choice menu");
assert(bindings.includes('target.dataset.nodeType === "samplePlayer"'), "dropping onto Sample Player targets it directly");
assert(bindings.includes('Spectral — under construction') && bindings.includes('Additive — under construction'),
  "future resynthesis choices remain visible but disabled");
assert(bindings.includes('event.key === "Escape"') && bindings.includes('document.addEventListener("pointerdown", outside, true)'),
  "drop menu closes on Escape and outside press");
assert(settings.includes('samplePlayer ? "" : \'<button id="nodeSampleWaveformLoadPlaylist"'),
  "Sample Player settings omit Load Folder");
assert(settings.includes('nodeGraphPatchNode(id)?.type === "samplePlayer"') && settings.includes('input?.click();'),
  "Sample Player Load File opens its own file input");
assert(modules.includes('type !== "samplePlayer" && typeof createNodeGraphSampleModuleBody'),
  "Sample Player does not mount the HTML sample-loader text below its circuit controls");
console.log("Sample recording drag/drop regression passed");
