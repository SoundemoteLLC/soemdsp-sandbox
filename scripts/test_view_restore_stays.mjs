// A refresh restores the saved pan/zoom and boot must leave it exactly there, even when the saved view shows no module.
// The empty-viewport safety net still rescues a corrupt (absurd) saved pan.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer(); server.unref(); server.on("error", reject);
  server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
});
let chromium;
try { ({ chromium } = await import("playwright")); }
catch { ({ chromium } = createRequire(path.join(root, "package.json"))("playwright")); }
const sessionKey = "soemdsp-sandbox.userSession.startup.v1";
let server;
let browser;
try {
  const port = await freePort();
  server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--port", String(port)], { cwd: root, stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/?mode=circuitbuilder`;
  for (let i = 0; i < 100; i += 1) { try { if ((await fetch(url)).ok) break; } catch {} await new Promise((resolve) => setTimeout(resolve, 100)); }
  browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error.message || error)));
  const boot = async () => {
    await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 240000 });
    // Past the boot retries (120 to 2200 ms after the reveal), then a little more.
    await page.waitForTimeout(4000);
  };
  const view = () => page.evaluate(() => ({ x: nodeGraphMvp.pan.x, y: nodeGraphMvp.pan.y, zoom: nodeGraphMvp.zoom }));
  const anyModuleOnScreen = () => page.evaluate(() => nodeGraphModulesIntersectViewport());

  await page.goto(`${url}&v=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await boot();
  // A view that shows no module at all: the old safety net autoframed this one on every refresh.
  await page.evaluate(() => {
    nodeGraphMarkUserAdjustedView();
    setNodeGraphZoom(1);
    setNodeGraphPan(3000, -2000, { persist: true, immediate: true });
  });
  await page.waitForTimeout(1000);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).workspaceView, sessionKey);
  assert.deepEqual(saved, { pan: { x: 3000, y: -2000 }, zoom: 1 }, "the view was saved");
  assert.equal(await anyModuleOnScreen(), false, "the saved view really shows no module");

  await page.reload({ waitUntil: "domcontentloaded" });
  await boot();
  assert.deepEqual(await view(), { x: 3000, y: -2000, zoom: 1 }, "restored view stays put after boot settles");
  assert.equal(await page.evaluate(() => nodeGraphMvp.workspaceViewRestored), true, "boot knows the view was restored");

  // Corrupt saved pan: the safety net still brings the modules back. The unload flush would
  // rewrite the session, so the corrupt view is planted at the start of the next load.
  await page.addInitScript((key) => {
    if (sessionStorage.getItem("testCorruptView") !== "1") return;
    sessionStorage.removeItem("testCorruptView");
    const session = JSON.parse(localStorage.getItem(key));
    session.workspaceView = { pan: { x: 1e9, y: -1e9 }, zoom: 1 };
    localStorage.setItem(key, JSON.stringify(session));
  }, sessionKey);
  await page.evaluate(() => sessionStorage.setItem("testCorruptView", "1"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await boot();
  assert.equal(await anyModuleOnScreen(), true, "an absurd saved pan is still recovered");
  assert.deepEqual(pageErrors, [], `no page errors: ${pageErrors.join("\n")}`);
  console.log("test_view_restore_stays: ok");
} finally {
  await browser?.close();
  server?.kill();
}
