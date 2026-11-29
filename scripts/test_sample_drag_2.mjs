import assert from "node:assert/strict";
import fs from "node:fs";

const player = fs.readFileSync("public/node-graph-rendered-player.js", "utf8");
const bindings = fs.readFileSync("public/node-graph-render-live-event-bindings.js", "utf8");
const styles = fs.readFileSync("public/styles.css", "utf8");
const cursor = fs.readFileSync("public/cursors/sample-drag.svg", "utf8");

assert.match(player, /pointerdown[\s\S]*nodeGraphRenderedPlayerSeekFromEvent\(event\)/,
  "starting inside the waveform keeps the existing playhead seek behavior");
assert.match(player, /nodeGraphRenderedPlayerPointInsideWave\(event, els\.wave\)[\s\S]*nodeGraphRenderedPlayerSeekFromEvent\(event\)/,
  "moves inside the bounds continue to seek the playhead");
assert.match(player, /drag\.outside = true;\s*drag\.playheadAtExit = Number\(els\.audio\.currentTime\)/,
  "crossing out switches modes and records the playhead position");
assert.match(player, /dropNodeGraphRenderedSampleAt\(event\.clientX, event\.clientY\)/,
  "outside release calls the shared rendered-sample drop path");
assert.match(player, /pointercancel[\s\S]*lostpointercapture[\s\S]*event\.key !== "Escape"/,
  "pointer cancellation and Escape cancel an active sample drag");
assert.match(bindings, /function dropNodeGraphRenderedSampleAt[\s\S]*openNodeGraphRenderedSampleDropMenu\(clientX, clientY\)/,
  "empty graph space reuses the existing sample choice menu");
assert.match(styles, /\.node-rendered-player-wave\.sample-drag-out[\s\S]*cursors\/sample-drag\.svg/,
  "dragging outside changes to the dedicated sample cursor");
assert.match(cursor, /<svg[\s\S]*42d6ff/,
  "the cursor asset visibly identifies a sample waveform");
console.log("Sample drag-out: seek, boundary switch, cancellation, and shared empty-drop path verified.");
