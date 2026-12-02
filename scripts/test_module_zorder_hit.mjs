// Z order for clicks. A module drawn in front of another takes every press on the part they share: the control behind it
// (a Keyboard's keys) must not see the press, the front module is selected and drawn in front, and a right click
// goes to the front module. A module behind the front one still works where nothing covers it, and the order matches what is
// drawn whichever module was added first or raised last.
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

let server = null, browser = null, page = null, step = "";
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
  page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })).newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(baseUrl + "?mode=circuitbuilder&v=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
  const startBtn = page.locator("#nodeBootStartButton");
  if (await startBtn.count()) await startBtn.click().catch(() => {});
  await page.waitForFunction(() => typeof showNodeGraphModule === "function" && document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 180000 });
  await page.waitForFunction(() => {
    const w = window; const patch = nodeGraphMvp.patch; const n = patch && patch.nodes ? patch.nodes.length : -1; const now = performance.now();
    if (!w.__settle || w.__settle.patch !== patch || w.__settle.n !== n) w.__settle = { patch, n, since: now };
    return now - w.__settle.since > 2000;
  }, null, { timeout: 120000, polling: 100 });

  // Inv sits inside the Keyboard's rectangle (over its heading and the top of its keys).
  const setup = (order) => page.evaluate((order) => {
    nodeGraphMvp.patch.nodes.length = 0; nodeGraphMvp.patch.connections.length = 0; nodeGraphMvp.patch.modulations.length = 0;
    commitNodeGraphPatch(nodeGraphMvp.patch, { status: "clear" });
    nodeGraphMvp.selected = null;
    const o = { record: false, autosaveWorkingPatch: false, skipLivePlan: true };
    const ids = {};
    for (const t of order) ids[t] = showNodeGraphModule(t, t === "keyboard" ? { x: -400, y: 0 } : { x: -300, y: 40 }, o);
    nodeGraphModuleRaiseToFront("");
    return ids;
  }, order);

  // Wait until both modules are laid out and drawn (their plates are in the GL scene), then count presses reaching the keys.
  const ready = async (ids, front) => {
    await page.waitForFunction(({ ids, front }) => {
      const k = document.querySelector(`.dsp-node[data-node="${ids.keyboard}"] .node-keyboard-surface`);
      const plates = nodeGraphGlGraphState.plates || [];
      const at = (id) => plates.findIndex((p) => p.id === id);
      // the drawn order (GL plates, back to front) is the one the click must follow
      const ok = Boolean(k) && k.getBoundingClientRect().width > 0 && at(ids.keyboard) >= 0 && at(ids.inv) >= 0
        && (!front || at(ids[front]) > at(ids[front === "inv" ? "keyboard" : "inv"]));
      window.__ready = ok ? (window.__ready || 0) + 1 : 0;
      return window.__ready >= 30;
    }, { ids, front }, { timeout: 60000, polling: "raf" });
    await page.evaluate((ids) => {
      const k = document.querySelector(`.dsp-node[data-node="${ids.keyboard}"] .node-keyboard-surface`);
      window.__kbDown = 0;
      if (!k.__zProbe) { k.__zProbe = true; k.addEventListener("pointerdown", () => { window.__kbDown += 1; }); }
      if (!window.__ctxProbe) {
        window.__ctxProbe = true; window.__ctxTarget = "";
        document.addEventListener("contextmenu", (e) => { window.__ctxTarget = e.target?.closest?.(".dsp-node")?.dataset?.node || ""; }, true);
      }
    }, ids);
  };
  // Client points: one shared by Inv and the keys, one on the keys only (Inv does not reach it).
  const points = (ids) => page.evaluate((ids) => {
    const k = document.querySelector(`.dsp-node[data-node="${ids.keyboard}"] .node-keyboard-surface`).getBoundingClientRect();
    const i = document.querySelector(`.dsp-node[data-node="${ids.inv}"]`).getBoundingClientRect();
    const overlap = { x: i.x + i.width / 2, y: Math.max(i.y + 6, k.y + 20) + 10 };
    return { overlap, keysOnly: { x: k.x + k.width - 60, y: k.y + k.height - 40 }, inInv: overlap.y < i.bottom && overlap.y > k.y };
  }, ids);
  const press = async (pt, button = "left") => {
    await page.evaluate(() => { window.__kbDown = 0; window.__ctxTarget = ""; nodeGraphMvp.selected = null; });
    await page.mouse.move(pt.x, pt.y);
    await page.mouse.down({ button });
    await page.mouse.up({ button });
    return page.evaluate(() => ({ kbDown: window.__kbDown, ctx: window.__ctxTarget, selected: nodeGraphMvp.selected?.id || "" }));
  };

  step = "Inv in front of Keyboard (Keyboard added first)";
  let ids = await setup(["keyboard", "inv"]);
  await ready(ids, "inv");
  let pt = await points(ids);
  assert.ok(pt.inInv, "the probe point is on both modules");
  let r = await press(pt.overlap);
  assert.equal(r.kbDown, 0, `a press on Inv, which is in front, must not press a Keyboard key (${JSON.stringify(r)})`);
  assert.equal(r.selected, ids.inv, "the press selects Inv, the module in front");
  assert.equal(await page.evaluate(() => nodeGraphModuleStackNodes().at(-1).id), ids.inv, "Inv is drawn in front");
  r = await press(pt.keysOnly);
  assert.equal(r.kbDown, 1, "where Inv does not reach, the Keyboard keys still take the press");
  r = await press(pt.overlap, "right");
  assert.notEqual(r.ctx, ids.keyboard, `a right click on Inv must not open the Keyboard's menu (${JSON.stringify(r)})`);
  assert.equal(r.ctx, ids.inv, "a right click on the shared part goes to Inv");
  await page.keyboard.press("Escape");

  step = "Keyboard in front of Inv (Inv added first)";
  ids = await setup(["inv", "keyboard"]);
  await ready(ids, "keyboard");
  pt = await points(ids);
  r = await press(pt.overlap);
  assert.equal(r.kbDown, 1, `the Keyboard is in front, so the shared part still plays its key (${JSON.stringify(r)})`);
  assert.notEqual(r.selected, ids.inv, "Inv, behind the Keyboard, is not selected");

  step = "raising Inv puts it in front of the Keyboard";
  await page.evaluate((id) => nodeGraphModuleRaiseToFront(id), ids.inv);
  await ready(ids, "inv");
  r = await press(pt.overlap);
  assert.equal(r.kbDown, 0, `a raised Inv takes the shared part (${JSON.stringify(r)})`);
  assert.equal(r.selected, ids.inv, "the raised Inv is selected");

  step = "raising the Keyboard puts it back in front";
  await page.evaluate((id) => nodeGraphModuleRaiseToFront(id), ids.keyboard);
  await ready(ids, "keyboard");
  r = await press(pt.overlap);
  assert.equal(r.kbDown, 1, `the raised Keyboard takes the shared part again (${JSON.stringify(r)})`);

  assert.deepEqual(errors, [], "no page errors");
  console.log("PASS test_module_zorder_hit");
} catch (error) {
  console.error(`FAIL at "${step}":`, error?.message || error);
  if (errors.length) console.error("page errors:", errors.slice(0, 5));
  console.error("boot state:", await page?.evaluate(() => document.body.dataset.nodeBootFinished || document.body.dataset.nodeBoot || "?").catch(() => "n/a"));
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  server?.kill();
}