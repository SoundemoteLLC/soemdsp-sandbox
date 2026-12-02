// While a Canvas is open, every Command Center page must stay above the stage, not only Display Settings.
// Before the fix, Visibility and the other nav pages opened at z-index ~20-96 behind the stage (200000).
// Starts its own server.py on a free port (never 8765 / 8766 / 8080) unless SANDBOX_URL is set.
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
const freePort = () => new Promise((res, rej) => {
  const s = net.createServer();
  s.unref();
  s.on("error", rej);
  s.listen(0, "127.0.0.1", () => {
    const { port } = s.address();
    s.close(() => res(port));
  });
});

const PAGES = [
  "traceDisplaySettings",
  "visibilityMenu",
  "commandCenter",
  "moduleBrowser",
  "moduleFace",
  "moduleActions",
  "metaparameters",
  "uiSettings",
  "patchDefaults",
  "miniPerform",
  "hotkeys",
  "gradients",
  "emoji",
  "pencil",
];

let server = null;
let browser = null;
let step = "";
const errors = [];
try {
  let baseUrl = process.env.SANDBOX_URL;
  if (!baseUrl) {
    const port = await freePort();
    if ([8765, 8766, 8080].includes(port)) throw new Error(`landed on reserved port ${port}`);
    server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(ROOT, "server.py"), "--port", String(port)], { cwd: ROOT, stdio: "ignore" });
    baseUrl = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 240; i += 1) {
      try { if ((await fetch(baseUrl)).ok) break; } catch { /* not up */ }
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  const boot = async () => {
    await page.waitForFunction(() => typeof showNodeGraphModule === "function" && document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 240000 });
    await page.waitForFunction(() => {
      const w = window;
      const patch = nodeGraphMvp.patch;
      const n = patch && patch.nodes ? patch.nodes.length : -1;
      const now = performance.now();
      if (!w.__settle || w.__settle.patch !== patch || w.__settle.n !== n) w.__settle = { patch, n, since: now };
      return now - w.__settle.since > 2000;
    }, null, { timeout: 120000, polling: 100 });
  };

  await page.goto(baseUrl + "?mode=circuitbuilder&v=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 180000 });
  const startBtn = page.locator("#nodeBootStartButton");
  if (await startBtn.count()) await startBtn.click().catch(() => {});
  await boot();

  step = "pin one display and open the Canvas in arrange mode";
  const nodeId = await page.evaluate(() => {
    nodeGraphMvp.patch.nodes.length = 0;
    nodeGraphMvp.patch.connections.length = 0;
    nodeGraphMvp.patch.modulations.length = 0;
    commitNodeGraphPatch(nodeGraphMvp.patch, { status: "clear" });
    const id = showNodeGraphModule("polyBlep", { x: -200, y: -100 }, { record: false, autosaveWorkingPatch: false, skipLivePlan: true });
    setNodeGraphNodeSelection([id]);
    nodeGraphTraceDisplaySettingsElement();
    bindNodeGraphLayoutCanvasSettingsControl();
    syncNodeGraphLayoutCanvasSettingsControl();
    const box = document.getElementById("nodeLayoutCanvasShowInCanvas");
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    nodeGraphLayoutCanvasWriteRect(id, { x: 0.15, y: 0.15, w: 0.4, h: 0.4 }, { persist: false });
    nodeGraphLayoutCanvasOpen("edit");
    return id;
  });
  assert.ok(nodeId, "module spawned");
  await page.waitForFunction(() => nodeGraphLayoutCanvasMode() === "edit" && document.querySelectorAll(".node-layout-canvas-tile").length === 1, null, { timeout: 60000, polling: "raf" });

  step = "right-click the tile to open Display Settings";
  const tile = await page.locator(".node-layout-canvas-tile").boundingBox();
  await page.mouse.click(tile.x + tile.width / 2, tile.y + tile.height / 2, { button: "right" });
  await page.waitForFunction((id) => nodeGraphUnifiedWindowActivePage() === "traceDisplaySettings" && nodeGraphTraceDisplaySettingsTargetNodeId() === id, nodeId, { timeout: 30000, polling: "raf" });

  const inspect = (key) => page.evaluate((key) => {
    const config = nodeGraphUnifiedWindowPages[key];
    const el = document.getElementById(config.elementId);
    const stage = document.getElementById("nodeScreenSoloStage");
    const z = (node) => {
      const raw = node ? getComputedStyle(node).zIndex : "";
      const n = Number(raw);
      return Number.isFinite(n) ? n : NaN;
    };
    const zPage = z(el);
    const zStage = z(stage);
    let hitId = "";
    let hitClass = "";
    let hitIsPage = false;
    if (el && !el.hidden) {
      const r = el.getBoundingClientRect();
      const x = r.left + Math.min(48, Math.max(8, r.width / 2));
      const y = r.top + Math.min(16, Math.max(6, r.height / 2));
      const hit = document.elementFromPoint(x, y);
      hitId = hit?.id || "";
      hitClass = typeof hit?.className === "string" ? hit.className : "";
      hitIsPage = Boolean(hit && (hit === el || el.contains(hit)));
    }
    const nav = el?.querySelectorAll?.(".node-unified-window-nav-button") || [];
    const navState = [...nav].map((btn) => ({
      page: btn.dataset.unifiedPage,
      disabled: btn.disabled,
      hidden: btn.hidden || btn.getAttribute("aria-hidden") === "true",
    }));
    return {
      active: nodeGraphUnifiedWindowActivePage(),
      mode: nodeGraphLayoutCanvasMode(),
      hidden: Boolean(el?.hidden),
      hasUnifiedClass: Boolean(el?.classList.contains("node-unified-window")),
      zPage,
      zStage,
      zAbove: zPage > zStage,
      hitIsPage,
      hitId,
      hitClass,
      pinTargets: typeof nodeGraphLayoutCanvasPinTargetIds === "function" ? nodeGraphLayoutCanvasPinTargetIds() : [],
      navDisabled: navState.filter((b) => b.disabled || b.hidden).map((b) => b.page),
      navCount: navState.length,
    };
  }, key);

  step = "Display Settings itself stays above the Canvas stage";
  const displayInfo = await inspect("traceDisplaySettings");
  assert.equal(displayInfo.active, "traceDisplaySettings", `Display Settings is showing ${JSON.stringify(displayInfo)}`);
  assert.equal(displayInfo.mode, "edit", "arrange mode stays on");
  assert.equal(displayInfo.hidden, false, "Display Settings is visible");
  assert.equal(displayInfo.zAbove, true, `Display Settings z-index ${displayInfo.zPage} must beat the stage ${displayInfo.zStage}`);
  assert.equal(displayInfo.hitIsPage, true, `clicks on Display Settings must hit the page, not the stage (${displayInfo.hitId} ${displayInfo.hitClass})`);
  assert.deepEqual(displayInfo.pinTargets, [nodeId], "Show in Canvas still acts on the one display whose settings are open");
  assert.deepEqual(displayInfo.navDisabled, [], `no Command Center nav button is disabled or hidden ${JSON.stringify(displayInfo.navDisabled)}`);

  for (const key of PAGES) {
    if (key === "traceDisplaySettings") continue;
    step = `open ${key} from the Command Center nav while arranging`;
    const clicked = await page.evaluate((key) => {
      const visible = document.querySelector(".node-unified-window:not([hidden])") || document.getElementById("nodeTraceDisplaySettingsPopover");
      const btn = visible?.querySelector(`.node-unified-window-nav-button[data-unified-page="${key}"]`);
      if (!btn || btn.disabled) return { ok: false, reason: btn ? "disabled" : "missing" };
      btn.click();
      return { ok: true };
    }, key);
    assert.equal(clicked.ok, true, `nav button for ${key} should be clickable ${JSON.stringify(clicked)}`);
    await page.waitForFunction((key) => nodeGraphUnifiedWindowActivePage() === key, key, { timeout: 15000, polling: "raf" });
    const info = await inspect(key);
    assert.equal(info.active, key, `${key} should be the active page ${JSON.stringify(info)}`);
    assert.equal(info.mode, "edit", `opening ${key} must not close arrange mode`);
    assert.equal(info.hidden, false, `${key} must not be hidden`);
    assert.equal(info.hasUnifiedClass, true, `${key} is a Command Center page`);
    assert.equal(info.zAbove, true, `${key} z-index ${info.zPage} must beat the stage ${info.zStage}`);
    assert.equal(info.hitIsPage, true, `clicks on ${key} must hit the page, not the stage (${info.hitId} ${info.hitClass})`);
    assert.deepEqual(info.navDisabled, [], `no nav button disabled on ${key}`);
  }

  step = "the same stack holds in Canvas perform mode";
  await page.evaluate(() => {
    if (typeof nodeGraphLayoutCanvasSwitchModeInPlace === "function") nodeGraphLayoutCanvasSwitchModeInPlace("perform");
    else nodeGraphLayoutCanvasOpen("perform");
    openNodeGraphUnifiedWindowPage("visibilityMenu");
  });
  await page.waitForFunction(() => nodeGraphLayoutCanvasMode() === "perform" && nodeGraphUnifiedWindowActivePage() === "visibilityMenu", null, { timeout: 15000, polling: "raf" });
  const performInfo = await inspect("visibilityMenu");
  assert.equal(performInfo.mode, "perform", "Canvas perform mode is on");
  assert.equal(performInfo.hidden, false, "Visibility is visible in perform mode");
  assert.equal(performInfo.zAbove, true, `Visibility z-index ${performInfo.zPage} must beat the stage ${performInfo.zStage} in perform mode`);
  assert.equal(performInfo.hitIsPage, true, `clicks on Visibility in perform mode must hit the page (${performInfo.hitId} ${performInfo.hitClass})`);

  assert.deepEqual(errors, [], "no page errors");
  console.log("PASS test_command_center_pages_in_canvas");
} catch (e) {
  console.error(`FAIL at step "${step}":`, e && e.message ? e.message : e);
  if (errors.length) console.error("page errors:", errors.join("\n"));
  process.exitCode = 1;
} finally {
  try { if (browser) await browser.close(); } catch { /* closed */ }
  if (server) server.kill();
}