import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = await new Promise(resolve => {
  const socket = net.createServer();
  socket.listen(0, "127.0.0.1", () => { const port = socket.address().port; socket.close(() => resolve(port)); });
});
assert(![8765, 8766, 8080].includes(port));
const server = spawn("python", ["server.py", "--port", String(port)], { cwd: root, stdio: "ignore" });
let browser;
try {
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 240; i++) {
    try { if ((await fetch(url)).ok) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({ headless: true, channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.locator("#nodeBootStartButton").click().catch(() => {});
  await page.waitForFunction(() => document.body.classList.contains("node-boot-ready"), null, { timeout: 180000 });
  await page.evaluate(() => {
    const src = createNodeGraphPatchNode("pluginSlider", { id: "src", gx: 1, gy: 1 });
    src.params.offset = 0;
    const fret = createNodeGraphPatchNode("fretQuantizer", { id: "fret", gx: 12, gy: 1 });
    Object.assign(fret.params, { scaleMask: 4095, stick: 0, fretReach: 0, up01Shape: 1, down01Shape: 1, upBipolarShape: 1, downBipolarShape: 1 });
    const osc = createNodeGraphPatchNode("polyBlep", { id: "osc", gx: 25, gy: 1 });
    osc.params.amplitude = 0;
    const output = createNodeGraphPatchNode("output", { id: "output", gx: 35, gy: 1 });
    commitNodeGraphPatch({ nodes: [src, fret, osc, output], connections: [
      { sourceNode: "src", sourcePort: "Bias", destinationNode: "fret", destinationPort: "Pitch" },
      { sourceNode: "fret", sourcePort: "f", destinationNode: "osc", destinationPort: "f" },
      { sourceNode: "osc", sourcePort: "Wave", destinationNode: "output", destinationPort: "Mono" },
    ] }, { status: "Fret softness regression" });
  });
  assert.equal(await page.locator('[data-node="fret"] input[data-param="up01Shape"]').evaluate(input => input.closest("label").dataset.defaultParamLabel), "0-1 Entry Softness");
  assert.equal(await page.locator('[data-node="fret"] input[data-param="modulationSource"]').evaluate(input => input.dataset.domainValue), "1", "default source is Fretted");
  assert.equal(await page.locator('[data-node="fret"] input[data-param="fretReach"]').evaluate(input => input.dataset.paramDefault), "1", "default contact reach is one cent");
  await page.locator("#nodeTransportPlay").click();
  for (const position of [0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25, 0]) {
    await page.evaluate(position => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.nodes.find(node => node.id === "src").params.offset = position;
      commitNodeGraphPatch(patch);
    }, position);
    const expected = position % 1 === 0 ? 1 : position === 0.5 ? 0 : 0.5;
    await page.waitForFunction(expected => {
      const uni = nodeGraphModuleScopeLatestOutputValue("fret", "Fret 0-1", NaN);
      const bi = nodeGraphModuleScopeLatestOutputValue("fret", "Fret -1+1", NaN);
      return Math.abs(uni - expected) < 0.001 && Math.abs(bi - (2 * expected - 1)) < 0.001;
    }, expected, { timeout: 15000 });
  }
  await page.evaluate(() => {
    const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
    Object.assign(patch.nodes.find(node => node.id === "fret").params,
      { up01Shape: 0, down01Shape: 1, upBipolarShape: 0, downBipolarShape: 1 });
    commitNodeGraphPatch(patch);
  });
  const s = t => t * t * t * (10 + t * (-15 + 6 * t));
  for (const [position, expected] of [[0.1, 1-s(0.2)], [0.3, 1-s(0.6)], [0.2, 1-s(0.4)],
    [0.8, 0], [1, 1], [0.9, 1-s(0.2)], [0.95, 1-s(0.1)]]) {
    await page.evaluate(position => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.nodes.find(node => node.id === "src").params.offset = position;
      commitNodeGraphPatch(patch);
    }, position);
    await page.waitForFunction(expected => {
      const value = nodeGraphModuleScopeLatestOutputValue("fret", "Fret 0-1", NaN);
      return Math.abs(value - expected) < 0.001;
    }, expected, { timeout: 15000 });
  }
  assert.equal(await page.evaluate(() => nodeGraphLiveTransportUiState()), "playing");
  for (const [source, position, expected] of [[0, 0.25, 0.5], [1, 0.25, 1], [2, 0.75, null]]) {
    await page.evaluate(({ source, position }) => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.nodes.find(node => node.id === "src").params.offset = position;
      Object.assign(patch.nodes.find(node => node.id === "fret").params, {
        modulationSource: source, stick: 1, overshoot: 1, settle: 1000,
        up01Shape: 1, down01Shape: 1, upBipolarShape: 1, downBipolarShape: 1,
      });
      commitNodeGraphPatch(patch);
    }, { source, position });
    await page.waitForFunction(({ source, expected }) => {
      const uni = nodeGraphModuleScopeLatestOutputValue("fret", "Fret 0-1", NaN);
      if (source !== 2) return Math.abs(uni - expected) < 0.001;
      const pitch = nodeGraphModuleScopeLatestOutputValue("fret", "Pitch", NaN);
      const distance = Math.abs(pitch - Math.round(pitch));
      const t = 2 * distance;
      const predicted = 1 - t*t*t*(10+t*(-15+6*t));
      return pitch > 1.02 && uni < 0.98 && Math.abs(uni - predicted) < 0.01;
    }, { source, expected }, { timeout: 15000 });
  }
  assert.deepEqual(errors, []);
  for (const [source, expected] of [[1, 1], [0, 0], [2, 1]]) {
    await page.evaluate(source => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.nodes.find(node => node.id === "src").params.offset = 0.8;
      Object.assign(patch.nodes.find(node => node.id === "fret").params, {
        modulationSource: source, stick: 0.68, fretReach: 1, overshoot: 0,
        up01Shape: 0, down01Shape: 0, upBipolarShape: 0, downBipolarShape: 0,
      });
      commitNodeGraphPatch(patch);
    }, source);
    await page.waitForFunction(expected => {
      const uni = nodeGraphModuleScopeLatestOutputValue("fret", "Fret 0-1", NaN);
      const bi = nodeGraphModuleScopeLatestOutputValue("fret", "Fret -1+1", NaN);
      return Math.abs(uni-expected)<0.001 && Math.abs(bi-(2*expected-1))<0.001;
    }, expected, { timeout: 15000 });
  }
  await page.locator("#nodeTransportStop").click();
  console.log("ok: live curves, source selection, and finite 0/0 contact based on fretted output");
} finally { await browser?.close(); server.kill(); }
