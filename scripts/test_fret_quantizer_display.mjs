import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const face = fs.readFileSync(path.join(root, "public/modules/fretQuantizer/fret-quantizer-ui.js"), "utf8");
const slots = fs.readFileSync(path.join(root, "public/node-graph-module-scope-slots.js"), "utf8");
assert.match(face, /\(pc\s*\/\s*12\)\s*\*\s*w/, "fret positions use the full face width");
assert.doesNotMatch(face, /graphW\s*=|curveX\s*=|history\s*=|w\s*\*\s*0\.78/, "the face has no split graph or history strip");
assert.match(face, /read\("Fret Offset"\)/, "the bipolar meter reads the Fret Offset outlet");
assert.match(face, /read\("Fret Distance"\)/, "the unipolar meter reads the Fret Distance outlet");
assert.match(slots, /port: "Fret Offset"[\s\S]*port: "Fret Distance"/, "scope captures both displayed meter outputs");
assert.match(slots, /io: "input", node: node\.id, port: "Pitch"/, "scope captures the live input pitch dot");
console.log("Fret Quantizer display: full-width fretboard and live meter/input scope routes verified.");
