import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const src = fs.readFileSync("public/node-graph-gl-graph.js", "utf8");
const start = src.indexOf("function nodeGraphGlHitMusicPlayerWaveform(x, y)");
const end = src.indexOf("\nfunction nodeGraphGlHitTest", start);
assert(start >= 0 && end > start, "Music Player waveform hit-test helper not found");

const canvas = { box: { x: 10, y: 20, w: 100, h: 30 } };
const surface = { querySelector: () => canvas };
const section = {
  dataset: { node: "music-player", nodeType: "audioPlayer" },
  querySelector: () => surface,
};
let covered = false;
const context = vm.createContext({
  document: { querySelectorAll: () => [section] },
  nodeGraphGlGraphWorldBox: (element) => element.box,
  nodeGraphGlHitCovered: () => covered,
  nodeGraphGlHitInside: (x, y, box) => Boolean(box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h),
});
vm.runInContext(src.slice(start, end), context);

const inside = context.nodeGraphGlHitMusicPlayerWaveform(109, 35);
assert.equal(inside.kind, "music-player-waveform", "display rect takes precedence at its right edge");
assert.equal(inside.target, canvas, "the playhead gesture receives the waveform canvas target");
assert.equal(context.nodeGraphGlHitMusicPlayerWaveform(111, 35), null, "the adjacent jack region outside the display stays available");
covered = true;
assert.equal(context.nodeGraphGlHitMusicPlayerWaveform(109, 35), null, "a module in front retains its own hit target");

const downBranch = src.slice(src.indexOf("function nodeGraphGlHitPointerDown"), src.indexOf("function nodeGraphGlHitPointerUp"));
assert(downBranch.includes("_musicPlayerWaveSeekPointerDown"), "GL waveform hits forward into the existing seek interaction");
console.log("Music Player display hitbox regression passed");
