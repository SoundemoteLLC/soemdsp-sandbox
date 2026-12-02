// Un-showing one display from the Canvas while arranging leaves every other display and the whole arrangement alone.
// Repro of the report: three displays pinned and arranged, all three selected (a selection carries into the Canvas),
// right-click one tile (its Display Settings opens), un-tick Show in Canvas. Before the fix every selected display was
// un-shown and the Canvas was emptied. Also: the arrangement survives a refresh, and with the Canvas off the box still
// pins a whole selection. Starts its own server.py on a free port (never 8765 / 8766 / 8080) unless SANDBOX_URL is set.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let chromium;
try { ({ chromium } = await import("playwright")); }
catch { ({ chromium } = createRequire(path.join(ROOT, "package.json"))("playwright")); }
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); });

const RECTS = [[0.05, 0.1, 0.25, 0.3], [0.35, 0.2, 0.25, 0.3], [0.65, 0.3, 0.25, 0.3]];
let server = null, browser = null, step = "";
const errors = [];
try {
  let baseUrl = process.env.SANDBOX_URL;
  if (!baseUrl) {
    const port = await freePort();
    if ([8765, 8766, 8080].includes(port)) throw new Error(`landed on reserved port ${port}`);
    server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(ROOT, "server.py"), "--port", String(port)], { cwd: ROOT, stdio: "ignore" });
    baseUrl = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 240; i += 1) { try { if ((await fetch(baseUrl)).ok) break; } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)); }
  }
  browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  const boot = async () => {
    await page.waitForFunction(() => typeof showNodeGraphModule === "function" && document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 240000 });
    // the late working-patch load can replace the graph: wait until the patch and its node count stop changing
    await page.waitForFunction(() => {
      const w = window; const patch = nodeGraphMvp.patch; const n = patch && patch.nodes ? patch.nodes.length : -1; const now = performance.now();
      if (!w.__settle || w.__settle.patch !== patch || w.__settle.n !== n) w.__settle = { patch, n, since: now };
      return now - w.__settle.since > 2000;
    }, null, { timeout: 120000, polling: 100 });
  };
  const state = () => page.evaluate(() => {
    const root = nodeGraphMvp.patch.view.canvases.root.elements;
    return {
      mode: nodeGraphLayoutCanvasMode(),
      rects: Object.fromEntries(root.filter((e) => e.enabled !== false).map((e) => [e.nodeId, [e.x, e.y, e.w, e.h].map((v) => Math.round(v * 1000) / 1000)])),
      flags: nodeGraphMvp.patch.nodes.filter((n) => n.ui && n.ui.showInCanvas).map((n) => n.id).sort(),
      tiles: [...document.querySelectorAll(".node-layout-canvas-tile")].map((t) => t.dataset.node).sort(),
    };
  });
  await page.goto(baseUrl + "?mode=circuitbuilder&v=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 180000 });
  const startBtn = page.locator("#nodeBootStartButton");
  if (await startBtn.count()) await startBtn.click().catch(() => {});
  await boot();

  step = "set up three arranged displays";
  const ids = await page.evaluate((rects) => {
    nodeGraphMvp.patch.nodes.length = 0; nodeGraphMvp.patch.connections.length = 0; nodeGraphMvp.patch.modulations.length = 0;
    commitNodeGraphPatch(nodeGraphMvp.patch, { status: "clear" });
    const o = { record: false, autosaveWorkingPatch: false, skipLivePlan: true };
    const ids = ["polyBlep", "dsfOscillator", "sinCos"].map((t, k) => showNodeGraphModule(t, { x: -700 + k * 300, y: -200 }, o));
    return { ids, rects };
  }, RECTS).then((r) => r.ids);
  for (const id of ids) assert.ok(id, "module spawned");
  const rectOf = Object.fromEntries(ids.map((id, i) => [id, RECTS[i]]));

  step = "Canvas off: the box pins a whole selection";
  await page.evaluate(() => { nodeGraphTraceDisplaySettingsElement(); bindNodeGraphLayoutCanvasSettingsControl(); });
  await page.evaluate((ids) => { setNodeGraphNodeSelection(ids); syncNodeGraphLayoutCanvasSettingsControl(); const box = document.getElementById("nodeLayoutCanvasShowInCanvas"); box.checked = true; box.dispatchEvent(new Event("change", { bubbles: true })); }, ids);
  let s = await state();
  assert.deepEqual(s.flags, [...ids].sort(), "with the Canvas off, ticking the box pins the whole selection");
  await page.evaluate((r) => { for (const [id, rect] of Object.entries(r)) nodeGraphLayoutCanvasWriteRect(id, { x: rect[0], y: rect[1], w: rect[2], h: rect[3] }, { persist: false }); }, rectOf);

  step = "open the Canvas in arrange mode";
  await page.evaluate(() => { nodeGraphLayoutCanvasOpen("edit"); });
  await page.waitForFunction((n) => document.querySelectorAll(".node-layout-canvas-tile").length === n, ids.length, { timeout: 60000, polling: "raf" });
  s = await state();
  assert.equal(s.mode, "edit", "arrange mode is on");
  assert.deepEqual(s.rects, rectOf, "the arrangement is as set");

  step = "right-click a tile with every display selected, un-tick Show in Canvas";
  const victim = ids[1];
  await page.evaluate((ids) => setNodeGraphNodeSelection(ids), ids);
  const box = await page.locator(`.node-layout-canvas-tile[data-node="${victim}"]`).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  await page.waitForFunction((id) => nodeGraphTraceDisplaySettingsTargetNodeId() === id && document.getElementById("nodeLayoutCanvasShowInCanvas")?.offsetWidth > 0, victim, { timeout: 30000, polling: "raf" });
  assert.equal(await page.evaluate(() => document.getElementById("nodeLayoutCanvasShowInCanvas").checked), true, "the box shows the display as shown");
  await page.locator("#nodeLayoutCanvasShowInCanvas").click();
  await page.waitForFunction((n) => document.querySelectorAll(".node-layout-canvas-tile").length === n, ids.length - 1, { timeout: 60000, polling: "raf" });
  s = await state();
  const kept = ids.filter((id) => id !== victim);
  assert.equal(s.mode, "edit", "the Canvas is still open in arrange mode");
  assert.deepEqual(s.tiles, [...kept].sort(), "only that display left the Canvas");
  assert.deepEqual(s.flags, [...kept].sort(), "only that module lost Show in Canvas");
  assert.deepEqual(s.rects, Object.fromEntries(kept.map((id) => [id, rectOf[id]])), "the other displays keep their position and size");

  step = "the arrangement survives a refresh";
  await page.waitForTimeout(500); // the session is written on a short debounce; the unload flush also writes it
  await page.reload({ waitUntil: "domcontentloaded" });
  await boot();
  s = await state();
  assert.deepEqual(s.flags, [...kept].sort(), "after a refresh the other displays are still shown");
  assert.deepEqual(s.rects, Object.fromEntries(kept.map((id) => [id, rectOf[id]])), "after a refresh the positions and sizes are kept");

  step = "reopen the arranged Canvas after the refresh";
  await page.evaluate(() => { nodeGraphLayoutCanvasOpen("edit"); });
  await page.waitForFunction((n) => document.querySelectorAll(".node-layout-canvas-tile").length === n, kept.length, { timeout: 60000, polling: "raf" });
  // Un-show each remaining display the same way; the Canvas closes when the last one goes.
  for (let k = 0; k < kept.length; k += 1) {
    const id = kept[k];
    step = `un-show display ${k + 1} of ${kept.length} remaining`;
    await page.evaluate((id) => { setNodeGraphNodeSelection([id]); }, id);
    const b = await page.locator(`.node-layout-canvas-tile[data-node="${id}"]`).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: "right" });
    await page.waitForFunction((id) => nodeGraphTraceDisplaySettingsTargetNodeId() === id && document.getElementById("nodeLayoutCanvasShowInCanvas")?.offsetWidth > 0, id, { timeout: 30000, polling: "raf" });
    await page.locator("#nodeLayoutCanvasShowInCanvas").click();
    await page.waitForFunction(([id, last]) => (last ? nodeGraphLayoutCanvasMode() === "off" : !document.querySelector(`.node-layout-canvas-tile[data-node="${id}"]`)), [id, k === kept.length - 1], { timeout: 60000, polling: "raf" });
    s = await state();
    if (k < kept.length - 1) {
      assert.equal(s.mode, "edit", "the Canvas stays open while a display is left");
      assert.deepEqual(s.flags, kept.slice(k + 1), "the display that is left is untouched");
    } else {
      assert.equal(s.mode, "off", "the Canvas closes when its last display is un-shown");
      assert.deepEqual(s.flags, [], "no module shows in the Canvas");
    }
  }
  assert.deepEqual(errors, [], "no page errors");
  console.log("PASS test_canvas_unshow_one_display");
} catch (e) {
  console.error(`FAIL at step "${step}":`, e && e.message ? e.message : e);
  if (errors.length) console.error("page errors:", errors.join("\n"));
  process.exitCode = 1;
} finally {
  try { if (browser) await browser.close(); } catch { /* closed */ }
  if (server) server.kill();
}