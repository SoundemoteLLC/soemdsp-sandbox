import assert from "node:assert/strict";
import fs from "node:fs";

const graph = fs.readFileSync("public/node-graph-gl-graph.js", "utf8");
const renderer = fs.readFileSync("public/lib/visual/gl-line-renderer.js", "utf8");
const start = graph.indexOf("if (cursorEnds.length)");
const end = graph.indexOf("} finally {", start);
assert(start >= 0 && end > start, "wire drag endpoint present block not found");
const freeEndDraw = graph.slice(start, end);
assert(freeEndDraw.includes("nodeGraphGlLinesLayer(veilBatch)"), "free wire end must avoid max-blend contact canvas");
assert(freeEndDraw.includes('layer.quadBlend = "straight"'), "free wire end must preserve soft coverage over the transparent overlay");
assert(freeEndDraw.includes("nodeGraphGlLinesDot(layer"), "free wire end must use shared smooth dot drawing");
assert(!freeEndDraw.includes("nodeGraphGlGraphDrawWireEnd"), "free wire end must not take the hard square-jack path");

const dotStart = renderer.indexOf("function nodeGraphGlLinesDot(batch, x, y, r, feather, rgba)");
const dotEnd = renderer.indexOf("\n  }", dotStart);
assert(dotStart >= 0 && dotEnd > dotStart, "shared GL dot primitive not found");
assert(renderer.slice(dotStart, dotEnd).includes("nodeGraphGlLinesSegment(batch, x, y, x, y, r, feather, rgba)"),
  "shared dot must use the antialiased capsule shader");
assert(renderer.includes("for (int j = 0; j < 4; j += 1)"), "stroke edge retains shader supersampling");
console.log("Wire drag endpoint antialiasing regression passed");
