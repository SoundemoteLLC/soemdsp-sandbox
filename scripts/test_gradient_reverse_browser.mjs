import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const patch = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const port = await new Promise((resolve) => {
  const socket = net.createServer();
  socket.listen(0, "127.0.0.1", () => { const value = socket.address().port; socket.close(() => resolve(value)); });
});
const server = spawn("python", ["server.py", "--port", String(port)], { cwd: root, stdio: "ignore" });
let browser;
try {
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* test server starting */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch({ channel: "chrome", headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url + "?mode=circuitbuilder", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 120000 });
  const before = await page.evaluate((data) => {
    commitNodeGraphPatch(loadNodeGraphPatchFromObject(data), { status: "Reverse acceptance fixture" });
    nodeGraphGradientPageState.showGraphs = true;
    openNodeGraphUnifiedWindowPage("gradients");
    renderNodeGraphGradientPage();
    const g = nodeGraphMvp.patch.gradients[0];
    const card = document.querySelector(`[data-gradient-id="${g.id}"].node-gradient-card`);
    return { id: g.id, gradient: JSON.parse(JSON.stringify(g)), history: nodeGraphMvp.historyIndex,
      graph: card.querySelector("path[data-curve-series]")?.getAttribute("d"), strip: card.querySelector(".node-gradient-strip")?.style.background };
  }, patch);
  await page.evaluate(() => setNodeGraphLiveOutputEnabled(true));
  await page.waitForFunction(() => nodeGraphMvp.live.node && nodeGraphMvp.live.usesWorklet, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.reverseMessages = [];
    const port = nodeGraphMvp.live.node.port;
    const send = port.postMessage.bind(port);
    port.postMessage = (message, ...rest) => {
      if (message.gradientLanes) window.reverseMessages.push(structuredClone(message.gradientLanes));
      return send(message, ...rest);
    };
  });
  const button = page.locator(`[data-gradient-action="reverse"][data-gradient-id="${before.id}"]`);
  await button.click();
  await page.waitForFunction(({ id, stopId, pos }) => window.reverseMessages.some((lanes) =>
    lanes.some((lane) => lane.gradientId === id && lane.stops[0] === pos))
    && nodeGraphMvp.patch.gradients.find((g) => g.id === id).stops[0].id === stopId,
    { id: before.id, stopId: before.gradient.stops.at(-1).id, pos: 1 - before.gradient.stops.at(-1).pos }, { timeout: 15000 });
  const after = await page.evaluate((id) => {
    const g = nodeGraphMvp.patch.gradients.find((g) => g.id === id);
    const card = document.querySelector(`[data-gradient-id="${id}"].node-gradient-card`);
    const persisted = loadNodeGraphPatchFromScript(serializeNodeGraphPatch(nodeGraphMvp.patch)).gradients.find((g) => g.id === id);
    return { gradient: JSON.parse(JSON.stringify(g)), persisted, history: nodeGraphMvp.historyIndex,
      dirty: nodeGraphMvp.patchDirtyState, working: nodeGraphMvp.workingPatch.gradients.find((g) => g.id === id),
      graph: card.querySelector("path[data-curve-series]")?.getAttribute("d"), strip: card.querySelector(".node-gradient-strip")?.style.background,
      messages: window.reverseMessages, title: card.querySelector('[data-gradient-action="reverse"]').hasAttribute("title") };
  }, before.id);
  assert.equal(after.history, before.history + 1);
  assert.equal(after.dirty, "edited");
  assert.equal(after.title, false);
  assert.deepEqual(after.persisted, after.gradient);
  assert.deepEqual(after.working, after.gradient);
  after.gradient.stops.forEach((s, i) => { assert.equal(s.id, before.gradient.stops.at(-1 - i).id); assert.equal(s.pos, 1 - before.gradient.stops.at(-1 - i).pos); });
  assert.ok(after.graph !== before.graph || after.strip !== before.strip, "the displayed gradient physically flips");
  assert.ok(after.messages.some((lanes) => lanes.some((lane) => lane.gradientId === before.id
    && JSON.stringify(lane.stops) === JSON.stringify(after.gradient.stops.map((s) => s.pos)) && lane.targets.length > 0)));
  await page.screenshot({ path: path.join(process.env.TEMP || root, "gradient-reverse-acceptance.png") });
  console.log("PASS browser Reverse: real patch, flipped display, mirrored stops/LUTs posted to worklet, one undo step, dirty flag and saved session");
} finally {
  await browser?.close();
  server.kill(); // only the ephemeral server created by this test
}
