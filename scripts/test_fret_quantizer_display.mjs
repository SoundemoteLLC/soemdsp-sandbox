import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const face = fs.readFileSync(path.join(root, "public/modules/fretQuantizer/fret-quantizer-ui.js"), "utf8");
const slots = fs.readFileSync(path.join(root, "public/node-graph-module-scope-slots.js"), "utf8");
assert.match(face, /const pitchX = [^;]*\/ 12\) \* w \* pixelRatio/, "shared pitch mapping uses full face width and device-pixel alignment");
assert.equal((face.match(/const x = pitchX\(pc\)/g) || []).length, 2, "frets and pitch dots use the same mapping");
assert.doesNotMatch(face, /graphW\s*=|curveX\s*=|history\s*=|w\s*\*\s*0\.78/, "the face has no split graph or history strip");
assert.match(face, /read\("Fret -1\+1"\)/, "the bipolar meter reads the Fret -1+1 outlet");
assert.match(face, /read\("Fret 0-1"\)/, "the unipolar meter reads the Fret 0-1 outlet");
assert.match(slots, /port: "Fret -1\+1"[\s\S]*port: "Fret 0-1"/, "scope captures both displayed meter outputs");
assert.match(slots, /io: "input", node: node\.id, port: "Pitch"/, "scope captures the live input pitch dot");
console.log("Fret Quantizer display: full-width fretboard and live meter/input scope routes verified.");
