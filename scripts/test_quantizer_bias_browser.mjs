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
  for (const type of ["pitchQuantizer", "fretQuantizer"]) {
    if (type === "fretQuantizer") {
      await page.locator("#nodeTransportStop").click();
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator("#nodeBootStartButton").click().catch(() => {});
      await page.waitForFunction(() => document.body.classList.contains("node-boot-ready"), null, { timeout: 180000 });
    }
    await page.evaluate(type => {
      const src = createNodeGraphPatchNode("pluginSlider", { id: "src", gx: 1, gy: 1 });
      src.params.offset = 0;
      const q = createNodeGraphPatchNode(type, { id: "q", gx: 12, gy: 1 });
      Object.assign(q.params, { bias: 61.25, scaleMask: 4095, fretting: 1, stick: 0 });
      const osc = createNodeGraphPatchNode("polyBlep", { id: "osc", gx: 25, gy: 1 });
      osc.params.amplitude = 0;
      const output = createNodeGraphPatchNode("output", { id: "output", gx: 35, gy: 1 });
      commitNodeGraphPatch({ nodes: [src, q, osc, output], connections: [
        { sourceNode: "q", sourcePort: "f", destinationNode: "osc", destinationPort: "f" },
        { sourceNode: "osc", sourcePort: "Wave", destinationNode: "output", destinationPort: "Mono" },
      ] });
    }, type);
    const input = page.locator('[data-node="q"] input[data-param="bias"]');
    assert.equal(await input.getAttribute("min"), "0");
    assert.equal(await input.getAttribute("max"), "127");
    assert.equal(await input.getAttribute("data-param-default"), "60");
    if (await page.evaluate(() => nodeGraphLiveTransportUiState() !== "playing")) await page.locator("#nodeTransportPlay").click();
    const expectPitch = async value => {
      try {
        await page.waitForFunction(({ value, type }) => Math.abs(nodeGraphModuleScopeLatestOutputValue("q", type === "fretQuantizer" ? "Pitch" : "pitch", NaN) - value) < 0.001,
          { value, type }, { timeout: 20000 });
      } catch (error) {
        console.log(await page.evaluate(() => ({ node: nodeGraphPatchNode("q"), status: document.getElementById("nodeLiveStatus")?.textContent,
          pitch: nodeGraphModuleScopeLatestOutputValue("q", "Pitch", null), lowerPitch: nodeGraphModuleScopeLatestOutputValue("q", "pitch", null),
          buffers: [...nodeGraphModuleScopeState.buffers.keys()].filter(k => k.startsWith("q")) })));
        throw error;
      }
    };
    await expectPitch(61.25);
    if (type === "fretQuantizer") await page.waitForFunction(() => Math.abs(nodeGraphModuleScopeLatestOutputValue("q", "__EffectivePitch", NaN) - 61.25) < 0.001);
    await page.evaluate(() => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.nodes.find(node => node.id === "q").params.bias = 63.5;
      commitNodeGraphPatch(patch);
      window.__biasStripes = 0;
      window.__biasStripeDraw = nodeGraphModuleFaceDrawOwnedStripes;
      nodeGraphModuleFaceDrawOwnedStripes = function(...args) { __biasStripes++; return __biasStripeDraw(...args); };
    });
    await expectPitch(63.5);
    await page.evaluate(type => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.connections.push({ sourceNode: "src", sourcePort: "Bias", destinationNode: "q", destinationPort: type === "fretQuantizer" ? "Pitch" : "pitch" });
      commitNodeGraphPatch(patch, { wireEdit: true });
    }, type);
    await expectPitch(0);
    assert(await page.locator('[data-node="q"] .node-parameter-row[data-param="bias"]').evaluate(row => row.classList.contains("f-jack-owns-frequency")), "wired pitch owns Bias");
    await page.waitForFunction(() => __biasStripes > 0, null, { timeout: 10000 });
    await page.evaluate(() => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.nodes.find(node => node.id === "q").params.bias = 70;
      commitNodeGraphPatch(patch);
    });
    await expectPitch(0);
    await page.evaluate(() => {
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      patch.connections = patch.connections.filter(c => c.destinationNode !== "q");
      commitNodeGraphPatch(patch, { wireEdit: true });
    });
    await expectPitch(70);
    assert(!await page.locator('[data-node="q"] .node-parameter-row[data-param="bias"]').evaluate(row => row.classList.contains("f-jack-owns-frequency")), "disconnect restores Bias");
    await page.evaluate(() => { nodeGraphModuleFaceDrawOwnedStripes = __biasStripeDraw; });
    console.log(`ok ${type}: Bias range/default, live pitch, zero-valued cable override, shared GL stripes, disconnect restore`);
  }
  assert.deepEqual(errors, []);
  await page.locator("#nodeTransportStop").click();
} finally { await browser?.close(); server.kill(); }
