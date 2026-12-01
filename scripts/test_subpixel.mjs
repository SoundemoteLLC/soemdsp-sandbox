#!/usr/bin/env node
// Subpixel: definition ranges/units, Pixel Size (no graph-zoom driver), wiring, and PixelGrid replacement.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const register = read("public/modules/subpixel/subpixel-register.js");
const glSrc = read("public/modules/subpixel/subpixel-gl.js");
const display = read("public/modules/subpixel/subpixel-display.js");
const ui = read("public/modules/subpixel/subpixel-ui.js");

function paramBlock(key) {
  const re = new RegExp(`\\{[^{}]*key: "${key}"[\\s\\S]*?\\}`, "m");
  const m = register.match(re);
  assert.ok(m, `parameter ${key} missing`);
  return m[0];
}

assert.match(register, /registerNodeGraphChromelessModule\("subpixel"/);
assert.match(register, /label: "Subpixel"/);
assert.match(register, /category: "rgba"/);
assert.doesNotMatch(register, /hover|title:/);

const space = paramBlock("space");
assert.match(space, /choices: \["Display", "Linear"\]/);
assert.match(space, /defaultValue: "0"/);
assert.match(space, /step: "1"/);
assert.match(space, /tooltip: "/);

const layout = paramBlock("layout");
assert.match(layout, /"Stripe RGB"/);
assert.match(layout, /"Stripe BGR"/);
assert.match(layout, /"Stripe RGB H"/);
assert.match(layout, /"PenTile"/);
assert.match(layout, /"Aperture Grille"/);
assert.match(layout, /"Shadow Mask"/);
assert.match(layout, /max: "5"/);
assert.match(layout, /defaultValue: "0"/);
assert.match(layout, /tooltip: "/);

const pixelSize = paramBlock("pixelSize");
assert.match(pixelSize, /unit: "px"/);
assert.match(pixelSize, /min: "1"/);
assert.match(pixelSize, /max: "64"/);
assert.match(pixelSize, /defaultValue: "8"/);
assert.match(pixelSize, /step: "1"/);
assert.match(pixelSize, /tooltip: "/);
assert.doesNotMatch(register, /key: "zoom"/);

for (const key of ["panX", "panY"]) {
  const block = paramBlock(key);
  assert.match(block, /min: "-1"/);
  assert.match(block, /max: "1"/);
  assert.match(block, /defaultValue: "0"/);
  assert.match(block, /tooltip: "/);
}

const gap = paramBlock("gap");
assert.match(gap, /defaultValue: "0.2"/);
assert.match(gap, /tooltip: "/);
const glow = paramBlock("glow");
assert.match(glow, /defaultValue: "0.25"/);
assert.match(glow, /tooltip: "/);
const scanlines = paramBlock("scanlines");
assert.match(scanlines, /defaultValue: "0"/);
assert.match(scanlines, /tooltip: "/);
const compensate = paramBlock("compensate");
assert.match(compensate, /defaultValue: "1"/);
assert.match(compensate, /tooltip: "/);

assert.match(display, /nodeGraphPictureParam/);
assert.match(display, /pixelSize/);
assert.doesNotMatch(display, /nodeGraphZoom/);
assert.doesNotMatch(display, /graphZoom/);
assert.doesNotMatch(ui, /nodeGraphZoom/);
assert.match(ui, /registerNodeGraphChromelessModuleUi\("subpixel"/);
assert.match(glSrc, /max\(uPixelSize, 1\.0\)/);
assert.doesNotMatch(glSrc, /uGraphZoom/);
assert.match(glSrc, /smoothstep\(1\.5, 4\.0, pixelSize\)/);
assert.doesNotMatch(glSrc, /clamp\s*\(\s*col/);

const grab = (name) => {
  const m = glSrc.match(new RegExp("const " + name + " = `([\\s\\S]*?)`;"));
  assert.ok(m, name + " not found");
  return m[1];
};
assert.ok(grab("VERT").length > 0);
assert.ok(grab("FRAG").includes("layoutMask"));

for (const page of ["public/index.html", "public/perform.html"]) {
  const html = read(page);
  for (const file of [
    "subpixel-register.js",
    "subpixel-ui.js",
    "subpixel-gl.js",
    "subpixel-display.js",
  ]) {
    assert.match(html, new RegExp(file.replaceAll(".", "\\.")), `${page} missing ${file}`);
  }
}

const product = read("public/node-graph-efficient-product.js");
assert.match(product, /"subpixel"/);
assert.doesNotMatch(product, /"pixelGrid"/);

const video = read("public/node-graph-video-graph.js");
assert.match(video, /"subpixel"/);

const definitions = read("public/node-graph-module-definitions.js");
assert.match(definitions, /subpixel:\s*"Subpixel"/);
assert.doesNotMatch(definitions, /pixelGrid:\s*"PixelGrid"/);
assert.doesNotMatch(definitions, /^\s*pixelGrid:\s*\{/m);

const store = read("public/node-graph-module-store.js");
assert.doesNotMatch(store, /"pixelGrid"/);
assert.doesNotMatch(store, /pixelGrid:\s*"Lo-fi/);
assert.match(register, /category:\s*"rgba"/);

for (const rel of [
  "public/node-graph-module-scope-display-mode.js",
  "public/node-graph-module-scope-draw-orchestrator.js",
  "public/node-graph-module-scope-screen-items.js",
  "public/node-graph-module-scope-slots.js",
  "public/node-graph-module-scope-trace-controls.js",
]) {
  const src = read(rel);
  assert.match(src, /subpixelFace/, `${rel} missing subpixelFace`);
  if (rel.includes("screen-items") || rel.includes("draw-orchestrator")) {
    assert.match(src, /"subpixel"/, `${rel} missing type subpixel`);
  }
}

assert.equal(fs.existsSync(path.join(root, "public/modules/pixelGrid")), false);

console.log("test_subpixel: ok (definitions, Pixel Size, no graph zoom, PixelGrid removed)");
