#!/usr/bin/env node
// Display chain with the engine stopped, and the engine start itself, in a real page (headless Chrome, SwiftShader).
//  1. Screen Glass between Display In and Display Out shows the display it processes while the transport is stopped
//     (the picture modules' live flag covers the Display chain, not only Viewport In / Out): its lane input and output are not black.
//  2. Starting the engine works with Display In / Out in the patch: status "running", no "is not a function" plan block
//     (the trigger law reader once shared its name with the globalThis slot and threw on the first plan).
//  3. The worklet's PORTAL_DEBUG report is in the bug panel log (SE entries, so its Copy button carries it) and is never
//     painted over the plan status.
import assert from "node:assert/strict";
import { openPage, loadPatch } from "./lib/display-lanes-page.mjs";

const { page, pageErrors, close } = await openPage();
const frames = async (n) => {
  const start = await page.evaluate(() => nodeGraphScreenFxState.frames);
  await page.waitForFunction((t) => nodeGraphScreenFxState.frames >= t, start + n, { timeout: 60000 });
};
const pills = () => page.evaluate(() => ({
  status: document.getElementById("nodeLiveStatus")?.textContent,
  plan: document.getElementById("nodeLivePlanStatus")?.textContent,
  planTitle: document.getElementById("nodeLivePlanStatus")?.title,
}));
try {
  await loadPatch(page, [
    { id: "din", type: "displayIn", gx: 2, gy: 2 },
    { id: "sg", type: "screenBend", gx: 12, gy: 2 },
    { id: "dout", type: "displayOut", gx: 26, gy: 2 },
    { id: "w1", type: "rgbaHsla", gx: 2, gy: 16 },
    { id: "pb", type: "polyBlep", gx: 2, gy: 30 },
    { id: "output", type: "output", gx: 26, gy: 30 },
  ], [["din", "sg"], ["sg", "dout"]]);
  await frames(8);
  await page.evaluate(() => nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w1"] .node-display-face'), [0.85, 0.55, 0.2, 1]));
  await frames(10);

  // 1. Stopped transport: Screen Glass is lit.
  assert.equal(await page.evaluate(() => nodeGraphScreenFxState.live), true, "the Display chain counts as live");
  const mid = (key, which) => page.evaluate(({ key, which }) => {
    const p = nodeGraphDisplayLanePixels(key, which);
    if (!p) return null;
    const i = ((p.h >> 1) * p.w + (p.w >> 1)) * 4;
    return [...p.data.slice(i, i + 4)];
  }, { key, which });
  const key = "sg#node-screen-bend-canvas";
  const input = await mid(key, "input");
  const out = await mid(key, "out");
  assert.ok(input && input[0] > 100, `Screen Glass input is the display, not black: ${JSON.stringify(input)}`);
  assert.ok(out && out[0] > 100, `Screen Glass output is lit: ${JSON.stringify(out)}`);
  console.log("stopped: Screen Glass lit", JSON.stringify({ input, out }));

  // 2. Engine start.
  await page.mouse.click(5, 300);
  await page.evaluate(() => toggleNodeGraphLiveOutput());
  await page.waitForFunction(() => document.getElementById("nodeLiveStatus")?.textContent === "running"
    || document.getElementById("nodeLiveStatus")?.textContent === "error", null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const p = await pills();
  assert.equal(p.status, "running", `engine started: ${JSON.stringify(p)}`);
  assert.ok(!/not a function/.test(`${p.plan} ${p.planTitle}`), `no plan block: ${JSON.stringify(p)}`);

  // 3. PORTAL_DEBUG in the bug panel log, not on the plan pill.
  assert.ok(!/PORTAL_DEBUG/.test(p.plan || ""), `plan pill is not the PORTAL_DEBUG line: ${p.plan}`);
  const logged = await page.evaluate(() => SE.entries().filter((e) => e.msg.startsWith("PORTAL_DEBUG\n")).map((e) => e.msg.length));
  assert.ok(logged.length >= 1, "PORTAL_DEBUG report is in the bug panel log");
  assert.ok(await page.evaluate(() => typeof globalThis.nodeGraphPortalDebug === "string"), "latest report kept on globalThis.nodeGraphPortalDebug");
  console.log("engine running; PORTAL_DEBUG entries in log:", logged.length, "plan pill:", p.plan);
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join(" | ")}`);
  console.log("OK");
} finally {
  await close();
}
