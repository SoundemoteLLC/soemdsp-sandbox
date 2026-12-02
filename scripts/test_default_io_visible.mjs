// Modules spawn showing their IO. A module added to the patch must have its IO visible in the default IO view (A) as
// soon as it is laid out, without anything else redrawing: every side with jacks has its pill, and a module with no
// pill strip (Portal, Meta In / Out ...) keeps its real jacks. A module whose IO the user hid stays hidden.
// Starts its own server.py on a free port (never 8765 / 8766 / 8080) unless SANDBOX_URL is set. No fixed sleeps.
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

// Display modules (pill strip) and title + jacks only modules (no pill strip).
const WITH_STRIP = ["output", "audioInput", "polyBlep", "gain", "flowerChildFilter", "keyboard"];
const NO_STRIP = ["namedPortalIn", "namedPortalOut", "portalInletMono", "portalOutlet"];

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
  await page.goto(baseUrl + "?mode=circuitbuilder&v=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
  const startBtn = page.locator("#nodeBootStartButton");
  if (await startBtn.count()) await startBtn.click().catch(() => {});
  await page.waitForFunction(() => typeof showNodeGraphModule === "function" && document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 180000 });
  // the late working-patch load can replace the graph: wait until the patch and its node count stop changing
  await page.waitForFunction(() => {
    const w = window; const patch = nodeGraphMvp.patch; const n = patch && patch.nodes ? patch.nodes.length : -1; const now = performance.now();
    if (!w.__settle || w.__settle.patch !== patch || w.__settle.n !== n) w.__settle = { patch, n, since: now };
    return now - w.__settle.since > 2000;
  }, null, { timeout: 120000, polling: 100 });

  step = "default view";
  assert.equal(await page.evaluate(() => nodeGraphIoView()), "A", "the default IO view is A (collapsed IO)");

  step = "spawn";
  const ids = await page.evaluate(({ withStrip, noStrip }) => {
    // an empty patch, so every module is on screen and nothing is cabled
    nodeGraphMvp.patch.nodes.length = 0; nodeGraphMvp.patch.connections.length = 0; nodeGraphMvp.patch.modulations.length = 0;
    commitNodeGraphPatch(nodeGraphMvp.patch, { status: "clear" });
    const o = { record: false, autosaveWorkingPatch: false, skipLivePlan: true };
    const types = [...withStrip, ...noStrip];
    const out = {};
    // keyboard is wide: it gets a row to itself
    types.forEach((t, k) => { out[t] = showNodeGraphModule(t, t === "keyboard" ? { x: -700, y: 280 } : { x: -700 + (k % 5) * 280, y: -330 + Math.floor(k / 5) * 330 }, o); });
    return out;
  }, { withStrip: WITH_STRIP, noStrip: NO_STRIP });
  for (const [t, id] of Object.entries(ids)) assert.ok(id, `${t} spawned`);

  // What the GL chrome (what is drawn) holds for a module, plus what its DOM says it has.
  const readIo = (idMap) => page.evaluate((idMap) => {
    const chrome = nodeGraphGlGraphState.chrome || {};
    const out = {};
    for (const [t, id] of Object.entries(idMap)) {
      const el = document.querySelector(`.dsp-node[data-node="${id}"]`);
      const jacks = (chrome.jacks || []).filter((j) => j.id === id && !j.rail);
      const side = (io) => ({
        dom: el ? el.querySelectorAll(`.node-io-column.${io} .node-port`).length : 0,
        pill: jacks.some((j) => j.pill && j.io === io),
        shown: jacks.filter((j) => !j.pill && j.io === io && nodeGraphGlGraphIoJackShown(j)).length,
        jacks: jacks.filter((j) => !j.pill && j.io === io).length,
      });
      out[t] = { input: side("input"), output: side("output") };
    }
    return out;
  }, idMap);
  const complete = (io, strip) => (strip ? io.pill : io.jacks > 0 && io.shown === io.jacks);

  step = "IO appears after layout, with no other redraw";
  // Nothing here redraws: the module's own layout publish must bring its IO.
  // (it must hold for 30 frames in a row: a module is rebuilt several times while it settles, and an early rebuild can
  // have its IO that a later one drops)
  await page.waitForFunction(({ idMap, withStrip }) => {
    const chrome = nodeGraphGlGraphState.chrome || {};
    const all = Object.entries(idMap).every(([t, id]) => {
      const el = document.querySelector(`.dsp-node[data-node="${id}"]`);
      if (!el) return false;
      const jacks = (chrome.jacks || []).filter((j) => j.id === id && !j.rail);
      for (const io of ["input", "output"]) {
        if (!el.querySelector(`.node-io-column.${io} .node-port`)) continue;
        if (withStrip.includes(t) ? !jacks.some((j) => j.pill && j.io === io) : !jacks.some((j) => !j.pill && j.io === io && nodeGraphGlGraphIoJackShown(j))) return false;
      }
      return true;
    });
    window.__ioStable = all ? (window.__ioStable || 0) + 1 : 0;
    return window.__ioStable >= 30;
  }, { idMap: ids, withStrip: WITH_STRIP }, { timeout: 60000, polling: "raf" });
  const io = await readIo(ids);
  for (const [t, sides] of Object.entries(io)) {
    const strip = WITH_STRIP.includes(t);
    let any = false;
    for (const name of ["input", "output"]) {
      if (!sides[name].dom) continue;
      any = true;
      assert.ok(complete(sides[name], strip), `${t} ${name}: IO visible by default (${JSON.stringify(sides[name])})`);
    }
    assert.ok(any, `${t} has IO to show`);
  }

  step = "pills are not guessed for a hidden module";
  // The user's own choice: a module whose IO is hidden (ui.ioHidden) stays without pills.
  const hiddenId = ids.gain;
  await page.evaluate((id) => {
    const node = nodeGraphMvp.patch.nodes.find((n) => n.id === id);
    node.ui = { ...(node.ui || {}), ioHidden: true };
    commitNodeGraphPatch(nodeGraphMvp.patch, { status: "hide io" });
  }, hiddenId);
  await page.waitForFunction((id) => {
    const el = document.querySelector(`.dsp-node[data-node="${id}"]`);
    return el && el.classList.contains("io-hidden");
  }, hiddenId, { timeout: 30000, polling: "raf" });
  await page.evaluate(() => { nodeGraphGlGraphPaint({}); });
  const hidden = (await readIo({ gain: hiddenId })).gain;
  assert.equal(hidden.input.pill || hidden.output.pill, false, `a module with its IO hidden shows no pills (${JSON.stringify(hidden)})`);

  step = "view B unchanged";
  await page.evaluate(() => setNodeGraphIoView("B"));
  await page.waitForFunction(() => nodeGraphIoView() === "B" && !(nodeGraphGlGraphState.chrome?.jacks || []).some((j) => j.pill), null, { timeout: 30000, polling: "raf" });
  const b = await readIo({ out: ids.output, portal: ids.namedPortalIn });
  assert.ok(b.out.output.shown > 0 && b.out.input.shown > 0, `View B shows the full jacks (${JSON.stringify(b.out)})`);
  assert.ok(b.portal.input.shown > 0, "View B shows the portal's jack");
  assert.deepEqual(errors, [], "no page errors");
  console.log("PASS test_default_io_visible: " + Object.keys(ids).length + " modules show their IO by default");
} catch (e) {
  console.error(`FAIL at step "${step}":`, e && e.message ? e.message : e);
  if (errors.length) console.error("page errors:", errors.join("\n"));
  process.exitCode = 1;
} finally {
  try { if (browser) await browser.close(); } catch { /* closed */ }
  if (server) server.kill();
}