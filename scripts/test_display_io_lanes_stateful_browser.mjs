#!/usr/bin/env node
// DISPLAY-IO-2 stateful chain modules in a real page (headless Chrome, SwiftShader): Video Delay and Image Ghost keep one
// history per display. Two displays with different pictures: each lane runs every frame at its display's own size, and its
// output carries only its own display's colour (no history shared between displays).
import assert from "node:assert/strict";
import { openPage, loadPatch, laneReport } from "./lib/display-lanes-page.mjs";

const { page, pageErrors, close } = await openPage();
const frames = async (n) => {
  const start = await page.evaluate(() => nodeGraphScreenFxState.frames);
  await page.waitForFunction((t) => nodeGraphScreenFxState.frames >= t, start + n, { timeout: 60000 });
};

try {
  for (const type of ["videoDelay", "imageBurn"]) {
    await loadPatch(page, [
      { id: "din", type: "displayIn", gx: 2, gy: 2 },
      { id: "fx", type, gx: 14, gy: 2 },
      { id: "dout", type: "displayOut", gx: 30, gy: 2 },
      { id: "w1", type: "rgbaHsla", gx: 2, gy: 24 },
      { id: "w2", type: "rgbaHsla", gx: 16, gy: 24 },
    ], [["din", "fx"], ["fx", "dout"]]);
    await page.waitForFunction(() => nodeGraphDisplayLaneState.active && nodeGraphDisplayLaneState.lanes.size >= 2, null, { timeout: 60000 });
    await page.evaluate(() => {
      nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w1"] .node-display-face'), [0.9, 0.1, 0.1, 1]);
      nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w2"] .node-display-face'), [0.1, 0.1, 0.9, 1]);
    });
    await frames(3);
    const before = await page.evaluate(() => [...nodeGraphDisplayLaneState.lanes.values()].map((l) => l.runs));
    await frames(12);
    const rep = await laneReport(page);
    assert.equal(rep.status, "", `${type}: status`);
    assert.deepEqual(rep.stages, [type]);
    const lanes = await page.evaluate(() => [...nodeGraphDisplayLaneState.lanes.values()].map((l) => {
      const px = nodeGraphDisplayLanePixels(l.key, "out");
      const [s] = [...l.stages.values()];
      const o = nodeGraphDisplayLaneOutput(s.adapter, s.host);
      let r = 0; let b = 0;
      for (let i = 0; i < px.data.length; i += 4) { r += px.data[i]; b += px.data[i + 2]; }
      const n = px.data.length / 4;
      return { key: l.key, w: l.w, h: l.h, outW: o.width, outH: o.height, runs: l.runs, r: r / n, b: b / n };
    }));
    lanes.forEach((l, i) => {
      assert.ok(l.runs - before[i] >= 10, `${type} ${l.key}: runs every frame (history): ${l.runs - before[i]}`);
      assert.equal(l.outW, l.w, `${type} ${l.key}: display's own width`);
      assert.equal(l.outH, l.h, `${type} ${l.key}: display's own height`);
    });
    const w1 = lanes.find((l) => l.key.startsWith("w1#"));
    const w2 = lanes.find((l) => l.key.startsWith("w2#"));
    if (type === "videoDelay") {
      assert.ok(w1.r > w1.b + 20, `videoDelay w1 keeps its own red: ${JSON.stringify(w1)}`);
      assert.ok(w2.b > w2.r + 20, `videoDelay w2 keeps its own blue: ${JSON.stringify(w2)}`);
    } else {
      // Image Ghost deposits only while its In is lit; any ghost must still be the display's own colour.
      assert.ok(w1.b <= w1.r + 2, `imageBurn w1 has no blue from w2: ${JSON.stringify(w1)}`);
      assert.ok(w2.r <= w2.b + 2, `imageBurn w2 has no red from w1: ${JSON.stringify(w2)}`);
    }
    console.log(`${type} per display ok`, JSON.stringify(lanes));
  }
  assert.deepEqual(pageErrors, [], `no page errors: ${pageErrors.join("\n")}`);
  console.log("test_display_io_lanes_stateful_browser: ok");
} finally {
  await close();
}
