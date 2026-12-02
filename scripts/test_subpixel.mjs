#!/usr/bin/env node
// Subpixel: definition ranges/units, Pixel Size (no graph-zoom driver), wiring, and PixelGrid replacement.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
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
// Long layout names use the shared face choice switch, not a divided button row.
assert.match(register, /kind: "cells", params: \[\["layout", "Layout"\]\], horizontal: true/);
assert.doesNotMatch(register, /kind: "choices", param: "layout"/);

const pixelSize = paramBlock("pixelSize");
assert.match(pixelSize, /unit: "px"/);
assert.match(pixelSize, /min: "1"/);
assert.match(pixelSize, /max: "64"/);
assert.match(pixelSize, /defaultValue: "8"/);
assert.match(pixelSize, /step: "1"/);
assert.match(pixelSize, /tooltip: "/);
assert.doesNotMatch(register, /key: "zoom"/);

// No Pan: Subpixel pixelates in place and never moves or magnifies the picture.
assert.doesNotMatch(register, /key: "pan[XY]"/);
assert.doesNotMatch(register, /kind: "xy"/);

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
// Output is in the incoming picture's own pixel space: no graph zoom, pan, screen position, or element rects.
for (const [name, raw] of [["gl", glSrc], ["display", display], ["ui", ui]]) {
  const src = raw.replace(/^\s*\/\/.*$/gm, ""); // comments may name the things we avoid
  assert.doesNotMatch(src, /gl_FragCoord|getBoundingClientRect|devicePixelRatio|nodeGraphZoom|nodeGraphPan|nodeGraphCamera|innerWidth|innerHeight/, `${name} must not read screen position or graph camera`);
}
assert.doesNotMatch(glSrc, /uPan|uSrcSize|uGraphZoom|uZoom/);
assert.doesNotMatch(display, /pan[XY]|srcWidth|srcHeight/);
assert.match(glSrc, /vec2 destPx = vUv \* outSize;/);
assert.match(glSrc, /vec2 cellF = destPx \/ pixelSize;/);
assert.match(glSrc, /cellAverage\(\(cell \+ 0\.5\) \* pixelSize, pixelSize\)/);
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

// Behaviour: drive the real display + GL files against a recording fake GL at two graph zooms / pans and compare.
function runAtGraphView({ zoom, panX, panY }) {
  const calls = [];
  const uniforms = {};
  const constants = { FRAMEBUFFER_COMPLETE: 36053 };
  let nextId = 1;
  const gl = new Proxy({}, {
    get(_t, name) {
      if (typeof name !== "string") return undefined;
      if (name === "isContextLost") return () => false;
      if (name === "checkFramebufferStatus") return () => 36053;
      if (name === "getUniformLocation") return (_p, u) => ({ uniform: u });
      if (name === "getAttribLocation") return () => 0;
      if (name === name.toUpperCase()) return constants[name] ?? (constants[name] = 1000 + Object.keys(constants).length);
      if (name.startsWith("uniform")) {
        return (loc, ...v) => { uniforms[loc.uniform] = v.join(","); calls.push(name + ":" + loc.uniform + ":" + v.join(",")); };
      }
      return (...a) => {
        if (name === "viewport" || name === "texImage2D" && a.length > 5) calls.push(name + ":" + a.filter((x) => typeof x === "number").join(","));
        return { id: nextId++ };
      };
    },
  });
  const params = { space: 0, pixelSize: 8, layout: 0, gap: 0.2, glow: 0.25, scanlines: 0, compensate: 1 };
  const published = [];
  const canvas = {
    width: Math.round(300 * zoom), height: Math.round(200 * zoom),
    style: {}, setAttribute() {},
  };
  const face = {
    querySelectorAll: () => [],
    querySelector: () => canvas,
    appendChild() {},
  };
  const ctx = vm.createContext({
    console,
    Uint8Array,
    Math, Number,
    SoemGl: { link: () => ({ program: 1 }), quad: () => ({ quad: 1 }) },
    nodeGraphPictureDevice: () => ({ gl }),
    nodeGraphPicturePublish: (id, _tex, w, h) => published.push(id + ":" + w + "x" + h),
    nodeGraphPicturePresent: () => true,
    nodeGraphPictureParam: (_id, key) => params[key],
    nodeGraphPictureRead: () => ({ texture: { picture: true }, width: 1920, height: 1080 }),
    nodeGraphScreenFxState: { active: true },
    nodeGraphSharedGlPresentTarget: (c) => ({ canvas: c }),
    nodeGraphDisplayCanvasCreate: () => canvas,
    nodeGraphDisplayCanvasSize: () => ({ width: canvas.width, height: canvas.height, pixelRatio: 1 }),
    nodeGraphGlLinesFillBlack() {},
    nodeGraphModuleScopeMarkScreenLit() {},
    nodeGraphModuleScopeCustomRenderers: {},
    // What the graph camera would report; Subpixel must never ask.
    nodeGraphZoom: () => { throw new Error("Subpixel read the graph zoom"); },
    nodeGraphPan: () => { throw new Error("Subpixel read the graph pan"); },
    __view: { zoom, panX, panY },
  });
  vm.runInContext(glSrc, ctx, { filename: "subpixel-gl.js" });
  vm.runInContext(display, ctx, { filename: "subpixel-display.js" });
  ctx.drawNodeGraphSubpixelFaceItem(null, { slot: { nodeId: 7, scopeElement: face }, force: true });
  return { calls, uniforms, published };
}

const viewA = runAtGraphView({ zoom: 1, panX: 0, panY: 0 });
const viewB = runAtGraphView({ zoom: 3.7, panX: 812, panY: -455 });
assert.equal(viewA.uniforms.uOutSize, "1920,1080", "shader resolution is the incoming picture, not the face");
assert.equal(viewA.uniforms.uPixelSize, "8");
assert.deepEqual(viewB.uniforms, viewA.uniforms, "shader uniforms must be identical at two graph zooms and pans");
assert.deepEqual(viewB.published, viewA.published, "published picture size must be identical at two graph zooms and pans");
assert.deepEqual(viewB.published, ["7:1920x1080"]);
assert.deepEqual(
  viewB.calls.filter((c) => c.startsWith("viewport:")),
  viewA.calls.filter((c) => c.startsWith("viewport:")),
  "render viewport must not depend on graph zoom or pan",
);
assert.ok(viewA.calls.some((c) => c === "viewport:0,0,1920,1080"));

assert.match(glSrc, /float maskProfile\(float dist, float halfWidth\)/);
assert.match(glSrc, /step\(0\.20001, gap\)/);
assert.match(glSrc, /refHw = 2\.0 \/ 15\.0/);
assert.match(glSrc, /maskProfile\(abs\(f\.x - 0\.5\), halfW\)/);
assert.match(glSrc, /maskProfile\(length\(p - c\), radius\)/);
assert.match(glSrc, /scanAt\(f\.y\)/);
// Scanlines keep the unscaled profile so Gap does not change their softness.
assert.match(glSrc, /return profile\(abs\(fy - 0\.5\), halfY\);/);

function maskProfile(dist, hw, glow, gap) {
  const useRef = gap > 0.20001;
  const scale = gap / 0.2;
  const refHw = 2 / 15;
  const spreadIn = useRef ? refHw * 0.85 * glow * scale : hw * 0.85 * glow;
  const spreadOut = useRef ? (0.35 * refHw + 0.06) * glow * scale : (0.35 * hw + 0.06) * glow;
  const inner = Math.max(hw - spreadIn, 0);
  const outer = hw + spreadOut;
  if (dist <= inner) return 1;
  if (dist >= outer) return 0;
  const t = (dist - inner) / (outer - inner);
  return 1 - t * t * (3 - 2 * t);
}
function oldProfile(dist, hw, glow) { return maskProfile(dist, hw, glow, 0.2); }
const defaultHw = (1 / 3) * (1 - 0.2) * 0.5;
for (const dist of [0, 0.05, 0.1, 0.1333, 0.16, 0.2]) {
  const oldV = oldProfile(dist, defaultHw, 0.25);
  const newV = maskProfile(dist, defaultHw, 0.25, 0.2);
  assert.ok(Math.abs(oldV - newV) < 1e-12, `default gap look changed at dist=${dist}`);
}
const largeHw = (1 / 3) * (1 - 0.85) * 0.5;
const oldOuter = largeHw + (0.35 * largeHw + 0.06) * 0.25;
const refHw = 2 / 15;
const newOuter = largeHw + (0.35 * refHw + 0.06) * 0.25 * (0.85 / 0.2);
assert.ok(newOuter > oldOuter * 2, `glow outer should grow with gap (old=${oldOuter}, new=${newOuter})`);
const justPastOld = oldOuter + 0.01;
assert.equal(oldProfile(justPastOld, largeHw, 0.25), 0);
const newPast = maskProfile(justPastOld, largeHw, 0.25, 0.85);
assert.ok(newPast > 0.2, `large-gap glow should still cover past the old hard edge (new=${newPast})`);
const midMatrix = 1 / 6;
const midVal = maskProfile(midMatrix, largeHw, 0.25, 0.85);
assert.ok(midVal < 0.5, `gaps must stay visible at the mid-matrix (mid=${midVal})`);
assert.ok(maskProfile(largeHw + 0.04, largeHw, 0.25, 0.85) > 0.3, "glow should bleed into the dark gap");

console.log("test_subpixel: ok (definitions, Pixel Size, in place, same output at two graph zooms/pans, PixelGrid removed, gap-scaled glow, layout switch)");
