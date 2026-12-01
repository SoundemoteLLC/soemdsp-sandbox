// Workspace grid lighting must look the same with or without Viewport In, and after Viewport In is removed.
// The 2D present path used to composite premultiplied grid lights as straight alpha, so the grid vanished
// once screen-fx (Viewport In / Out) turned off.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "vp-grid-light-"));
const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer(); server.unref(); server.on("error", reject);
  server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

function lumaReport(paths, moduleBox) {
  const py = `
from PIL import Image
import json, sys, statistics
paths = json.loads(sys.argv[1])
mx, my, mw, mh = json.loads(sys.argv[2])
pad = 80
mx, my, mw, mh = int(mx), int(my), int(mw), int(mh)

def luma_rows(path):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    pix = im.tobytes()
    rows = []
    for y in range(h):
        row = []
        o = y * w * 3
        for x in range(w):
            i = o + x * 3
            row.append(0.2126 * pix[i] + 0.7152 * pix[i + 1] + 0.0722 * pix[i + 2])
        rows.append(row)
    return rows, w, h

def pct(vals, p):
    if not vals:
        return 0.0
    s = sorted(vals)
    i = min(len(s) - 1, max(0, int(round((p / 100) * (len(s) - 1)))))
    return float(s[i])

out = {}
lumas = {}
for name, pth in paths.items():
    rows, w, h = luma_rows(pth)
    lumas[name] = (rows, w, h)
    y0, y1 = max(0, my - pad), min(h, my + mh + pad)
    x0, x1 = max(0, mx - pad), min(w, mx + mw + pad)
    allv = [v for row in rows for v in row]
    halo = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not (my <= y < my + mh and mx <= x < mx + mw):
                halo.append(rows[y][x])
    out[name] = {
        "mean": float(statistics.fmean(allv)),
        "p95": pct(allv, 95),
        "haloMean": float(statistics.fmean(halo)) if halo else 0.0,
        "haloP95": pct(halo, 95),
        "haloP80": pct(halo, 80),
    }
pairs = (("during", "before"), ("after", "before"), ("during", "after"))
for a, b in pairs:
    ra, wa, ha = lumas[a]
    rb, wb, hb = lumas[b]
    total = 0.0
    mxdiff = 0.0
    n = 0
    hh = min(ha, hb)
    ww = min(wa, wb)
    for y in range(hh):
        rowa, rowb = ra[y], rb[y]
        for x in range(ww):
            d = abs(rowa[x] - rowb[x])
            total += d
            if d > mxdiff:
                mxdiff = d
            n += 1
    out[f"{a}Vs{b[0].upper()+b[1:]}"] = {"meanAbs": (total / n) if n else 0.0, "maxAbs": mxdiff}
print(json.dumps(out))
`
;
  const pyFile = path.join(outDir, "luma.py");
  fs.writeFileSync(pyFile, py);
  const result = spawnSync("python", [pyFile, JSON.stringify(paths), JSON.stringify(moduleBox)], {
    encoding: "utf8",
    cwd: root,
  });
  if (result.status !== 0) {
    throw new Error(`luma python failed: ${result.stderr || result.stdout}`);
  }
  return JSON.parse(result.stdout);
}

let chromium;
try { ({ chromium } = await import("playwright")); }
catch { ({ chromium } = createRequire(path.join(root, "package.json"))("playwright")); }
let server, browser;
try {
  const port = await freePort();
  server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--port", String(port)], { cwd: root, stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/?mode=circuitbuilder`;
  for (let i = 0; i < 100; i += 1) { try { if ((await fetch(url)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e.message || e)));
  await page.goto(`${url}&v=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const startBtn = page.locator("#nodeBootStartButton");
  await startBtn.waitFor({ timeout: 20000 }).catch(() => {});
  if (await startBtn.count()) await startBtn.click().catch(() => {});
  await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready" && typeof createNodeGraphPatchNode === "function" && typeof commitNodeGraphPatch === "function", null, { timeout: 240000 });
  await page.waitForTimeout(1500);

  await page.evaluate(() => {
    const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
    p.nodes = [];
    for (const k of Object.keys(p)) if (Array.isArray(p[k]) && k !== "nodes") p[k] = [];
    const n = createNodeGraphPatchNode("pluginSlider", { id: "anchor-slider", gx: 6, gy: 6 });
    if (n) p.nodes.push(n);
    commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
    nodeGraphMvp.gridVisible = true;
    nodeGraphMvp.gridLightVisible = true;
    if (typeof renderNodeGraphGridToggle === "function") renderNodeGraphGridToggle();
    if (typeof renderNodeGraphGridLightToggle === "function") renderNodeGraphGridLightToggle();
    if (typeof setNodeGraphRoomDim === "function") setNodeGraphRoomDim(0);
    if (typeof setNodeGraphZoom === "function") setNodeGraphZoom(1);
    if (typeof nodeGraphCenterViewOnModules === "function") nodeGraphCenterViewOnModules({ persist: false, help: false });
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    if (typeof nodeGraphCenterViewOnModules === "function") nodeGraphCenterViewOnModules({ persist: false, help: false });
    if (typeof nodeGraphGlGraphPresent === "function") nodeGraphGlGraphPresent();
  });
  await page.waitForTimeout(800);

  const moduleBox = await page.evaluate(() => {
    const host = document.getElementById("nodeGraphWorkspace");
    const el = document.querySelector('[data-node="anchor-slider"]') || document.querySelector(".dsp-node");
    const hr = host.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    return { x: er.x - hr.x, y: er.y - hr.y, w: er.width, h: er.height };
  });
  assert.ok(moduleBox.w > 40 && moduleBox.h > 40, "anchor module is on screen");

  const shot = async (name) => {
    const file = path.join(outDir, `${name}.png`);
    fs.writeFileSync(file, await page.locator("#nodeGraphWorkspace").screenshot({ type: "png" }));
    return file;
  };

  const beforePath = await shot("before");
  await page.evaluate(() => {
    const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
    const n = createNodeGraphPatchNode("viewOut", { id: "vp-in", gx: 40, gy: 6 });
    if (n) p.nodes.push(n);
    commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
  });
  await page.waitForFunction(() => nodeGraphScreenFxState?.active === true, null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  const duringPath = await shot("during");
  const duringFlags = await page.evaluate(() => ({
    screenFxOn: document.getElementById("nodeGraphWorkspace")?.classList.contains("screen-fx-on"),
    types: (nodeGraphMvp.patch?.nodes || []).map((n) => n.type),
  }));
  assert.equal(duringFlags.screenFxOn, true, "Viewport In turns the circuit-view composite on");
  assert.ok(duringFlags.types.includes("viewOut"), "Viewport In is in the patch");

  await page.evaluate(() => {
    const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
    p.nodes = (p.nodes || []).filter((n) => n.id !== "vp-in" && n.type !== "viewOut");
    commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
    if (typeof nodeGraphGlGraphPresent === "function") nodeGraphGlGraphPresent();
  });
  await page.waitForFunction(() => nodeGraphScreenFxState?.active === false, null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  const afterPath = await shot("after");
  const afterFlags = await page.evaluate(() => ({
    screenFxOn: document.getElementById("nodeGraphWorkspace")?.classList.contains("screen-fx-on"),
    types: (nodeGraphMvp.patch?.nodes || []).map((n) => n.type),
  }));
  assert.equal(afterFlags.screenFxOn, false, "removing Viewport In turns the composite off");
  assert.deepEqual(afterFlags.types, ["pluginSlider"], "only the anchor module remains");

  const stats = lumaReport({
    before: beforePath,
    during: duringPath,
    after: afterPath,
  }, [moduleBox.x, moduleBox.y, moduleBox.w, moduleBox.h]);

  // The broken 2D path had halo p95 around the workspace floor (~25) and no grid lines.
  // A lit grid around the module sits well above that (halo p95 was ~44 in the probe).
  for (const name of ["before", "during", "after"]) {
    assert.ok(stats[name].haloP95 > 35, `${name}: grid lighting should stay visible (halo p95=${stats[name].haloP95})`);
    assert.ok(stats[name].haloMean > 27, `${name}: module halo should stay lit (halo mean=${stats[name].haloMean})`);
  }
  const close = (label, meanAbs) => {
    assert.ok(meanAbs < 1.5, `${label} should match (mean abs luma ${meanAbs})`);
  };
  close("with Viewport In vs without", stats.duringVsBefore.meanAbs);
  close("after removal vs before", stats.afterVsBefore.meanAbs);
  close("after removal vs with Viewport In", stats.duringVsAfter.meanAbs);
  assert.deepEqual(pageErrors, [], `no page errors: ${pageErrors.join("\n")}`);
  console.log("test_viewport_in_grid_light: ok", JSON.stringify(stats));
} finally {
  await browser?.close();
  server?.kill();
  try { fs.rmSync(outDir, { recursive: true, force: true }); } catch {}
}
