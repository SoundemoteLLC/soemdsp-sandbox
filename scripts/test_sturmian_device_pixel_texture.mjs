#!/usr/bin/env node
// Sturmian Grid: the face texture is exactly the on-screen device-pixel size of the quad the GL graph draws.
// The compositor snaps a pixel-snap quad to round(css x zoom x device scale) whole pixels. A texture of
// round(css x zoom) (devicePixelRatio ignored) was resampled nearest-neighbour onto it, so 1 px gutters came out
// 1 or 2 px wide, unevenly. At devicePixelRatio 1 the two sizes agree, which hid it.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ui = fs.readFileSync("public/modules/sturmianGrid/sturmian-grid-ui.js", "utf8");
const start = ui.indexOf("const STURMIAN_BACKING_CAP");
const end = ui.indexOf("function sturmianLaneMetrics");
assert(start >= 0 && end > start, "sturmianScreenSize block not found");

// The compositor's snap, read from the source so this test follows it.
const renderer = fs.readFileSync("public/lib/visual/gl-line-renderer.js", "utf8");
assert(renderer.includes("const k = z * dev;") && renderer.includes("Math.round(im.w * k)") && renderer.includes("Math.round(im.h * k)"),
  "compositor pixel-snap formula changed: update this test and sturmianScreenSize together");
const snapSize = (cssW, cssH, zoom, dev) => ({ w: Math.max(1, Math.round(cssW * zoom * dev)), h: Math.max(1, Math.round(cssH * zoom * dev)) });

function screenSize(cssW, cssH, zoom, dev, inWorkspace) {
  const plate = {
    closest: (sel) => (inWorkspace && sel === "#nodeGraphWorkspace" ? {} : null),
    getBoundingClientRect: () => ({ width: cssW, height: cssH }),
  };
  const ctx = {
    Math, Number, Boolean,
    nodeGraphZoom: () => zoom,
    nodeGraphGlGraphSharpenScale: () => zoom * dev,
  };
  vm.createContext(ctx);
  vm.runInContext(ui.slice(start, end), ctx);
  ctx.__plate = plate;
  return vm.runInContext(`sturmianScreenSize(${cssW}, ${cssH}, __plate)`, ctx);
}

let cases = 0;
for (const dev of [1, 1.25, 1.5, 1.75, 2]) {
  for (const zoom of [0.5, 1, 1.37, 1.6, 2.3, 3.1]) {
    for (const [cssW, cssH] of [[436, 224], [301, 187], [512, 256]]) {
      const got = screenSize(cssW, cssH, zoom, dev, true);
      const want = snapSize(cssW, cssH, zoom, dev);
      assert.equal(got.width, want.w, `width at dpr ${dev}, zoom ${zoom}, css ${cssW}x${cssH}`);
      assert.equal(got.height, want.h, `height at dpr ${dev}, zoom ${zoom}, css ${cssW}x${cssH}`);
      cases += 1;
    }
  }
}

// A plate outside the workspace graph (tile, solo face) keeps its client-rect size.
const tile = screenSize(300, 200, 1, 1.5, false);
assert.equal(tile.width, 300, "tile width follows the client rect");
assert.equal(tile.height, 200, "tile height follows the client rect");

// The 4096 backing cap still applies.
const big = screenSize(3000, 1000, 2, 2, true);
assert(big.width <= 4096 && big.height <= 4096, "backing cap");
assert.equal(big.width, 4096);

console.log(`Sturmian texture matches the device-pixel quad (${cases} cases) passed`);