#!/usr/bin/env node
// Sturmian Grid pixel-perfect check, in headless Chrome: for each workspace zoom x devicePixelRatio, the grid
// is read back two ways and compared:
//   1. the face texture itself (GPU readback), and
//   2. the real composited page pixels (a screenshot at device resolution), found at the quad the GL graph draws.
// Pass means: the screenshot is the texture, texel for texel (1:1, no resampling); every grid line is drawn
// (cols + 1 vertical and rows + 1 horizontal), each exactly 1 device pixel thick, on an exactly even pitch.
//   node scripts/test_sturmian_pixel_perfect_chrome.mjs [--zooms 0.37,0.5,1] [--dprs 1,2] [--out DIR] [--steps 16]
// --out saves a crop of the grid (PNG) for every case. Starts its own server.py on a free port (never 8765 / 8766 / 8080).
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const zooms = opt("zooms", "0.37,0.5,0.73,1,1.3,2.1").split(",").map(Number);
const dprs = opt("dprs", "1,1.25,1.5,2").split(",").map(Number);
const outDir = opt("out", "");
const stepsOverride = opt("steps", "");
const spreadOverride = opt("spread", "");
const evalBefore = process.env.STURM_EVAL || "";  // dev: JS run in the page after the view settles, before the readback
if (outDir) fs.mkdirSync(outDir, { recursive: true });

const freePort = () => new Promise((res, rej) => {
  const s = net.createServer();
  s.unref();
  s.on("error", rej);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); });
});

const { chromium } = await import("playwright");
const { PNG } = await import("playwright-core/lib/utilsBundle").then((m) => m.default || m);

function lineRuns(isLine, from, to) {
  const runs = [];
  let start = -1;
  for (let i = from; i < to; i += 1) {
    if (isLine(i)) { if (start < 0) start = i; } else if (start >= 0) { runs.push([start, i - start]); start = -1; }
  }
  if (start >= 0) runs.push([start, to - start]);
  return runs;
}

// Lines are exact black, or a track stroke (a lane colour, or the muted grey).
const LANE = [[255, 210, 122], [122, 240, 200], [154, 208, 255], [255, 154, 214]];
function isLinePixel(r, g, b) {
  if (r === 0 && g === 0 && b === 0) return true;
  if (r >= 139 && r <= 142 && r === g && g === b) return true;
  return LANE.some((c) => c[0] === r && c[1] === g && c[2] === b);
}

// Check a w x h RGBA image (top-down) holding the grid at (0, 0) with layout L.
function checkLines(rgba, stride, L, gutters) {
  const problems = [];
  const px = (x, y) => { const o = (y * stride + x) * 4; return [rgba[o], rgba[o + 1], rgba[o + 2]]; };
  const gx0 = L.ox;
  const gx1 = L.ox + L.cols * L.cell;
  const gy0 = L.oy;
  const gy1 = L.oy + L.rows * L.cell;
  // Horizontal scan through the middle of the first and last cell row (no track stroke runs along those),
  // vertical scan through the middle of the first cell column, on a non-bar column when there is one.
  const scanY = [gy0 + Math.floor(L.cell / 2), gy1 - 1 - Math.floor(L.cell / 2)];
  const expectX = [];
  for (let i = 0; i < L.cols; i += 1) expectX.push(gx0 + i * L.cell);
  expectX.push(gx1 - 1);
  const expectY = [];
  for (let i = 0; i < L.rows; i += 1) expectY.push(gy0 + i * L.cell);
  expectY.push(gy1 - 1);
  if (!gutters) return { problems, vRuns: 0, hRuns: 0, skipped: true };
  let vRuns = 0;
  for (const y of scanY) {
    const runs = lineRuns((x) => { const p = px(x, y); return isLinePixel(p[0], p[1], p[2]); }, gx0, gx1);
    vRuns = runs.length;
    const got = runs.map((r) => r[0]);
    const wide = runs.filter((r) => r[1] !== 1);
    if (wide.length) problems.push(`vertical lines not 1 px thick at y=${y}: ${wide.slice(0, 4).map((r) => `x=${r[0]} w=${r[1]}`).join(", ")}`);
    if (got.length !== expectX.length || got.some((v, i) => v !== expectX[i])) {
      const missing = expectX.filter((v) => !got.includes(v));
      const extra = got.filter((v) => !expectX.includes(v));
      problems.push(`vertical lines at y=${y}: ${got.length} of ${expectX.length}; missing ${JSON.stringify(missing.slice(0, 6))} extra ${JSON.stringify(extra.slice(0, 6))}`);
    }
  }
  let hRuns = 0;
  const scanX = [gx0 + Math.floor(L.cell / 2), gx1 - 1 - Math.floor(L.cell / 2)];
  for (const x of scanX) {
    const runs = lineRuns((y) => { const p = px(x, y); return isLinePixel(p[0], p[1], p[2]); }, gy0, gy1);
    hRuns = runs.length;
    const got = runs.map((r) => r[0]);
    const wide = runs.filter((r) => r[1] !== 1);
    if (wide.length) problems.push(`horizontal lines not 1 px thick at x=${x}: ${wide.slice(0, 4).map((r) => `y=${r[0]} h=${r[1]}`).join(", ")}`);
    if (got.length !== expectY.length || got.some((v, i) => v !== expectY[i])) {
      const missing = expectY.filter((v) => !got.includes(v));
      const extra = got.filter((v) => !expectY.includes(v));
      problems.push(`horizontal lines at x=${x}: ${got.length} of ${expectY.length}; missing ${JSON.stringify(missing.slice(0, 6))} extra ${JSON.stringify(extra.slice(0, 6))}`);
    }
  }
  return { problems, vRuns, hRuns, skipped: false };
}

const CORNER = 8;
function b64ToBytes(b64) { return Uint8Array.from(Buffer.from(b64, "base64")); }

let server = null;
let browser = null;
let failed = 0;
const rows = [];
try {
  const port = await freePort();
  if ([8765, 8766, 8080].includes(port)) throw new Error(`landed on reserved port ${port}`);
  server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(ROOT, "server.py"), "--port", String(port)], { cwd: ROOT, stdio: "ignore" });
  const baseUrl = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 240; i += 1) {
    try { if ((await fetch(baseUrl)).ok) break; } catch { /* not up */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  browser = await chromium.launch({ headless: true, channel: "chrome" });
  for (const dpr of dprs) {
    const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: dpr });
    if (process.env.STURM_INIT) await page.addInitScript(process.env.STURM_INIT);
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e.message || e)));
    await page.goto(`${baseUrl}?v=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    const startBtn = page.locator("#nodeBootStartButton");
    await startBtn.waitFor({ timeout: 60000 }).catch(() => {});
    if (await startBtn.count()) await startBtn.click().catch(() => {});
    await page.waitForFunction(() => typeof createNodeGraphPatchNode === "function" && typeof scheduleNodeGraphLivePlanSync === "function", null, { timeout: 180000 });
    await page.waitForTimeout(1500);
    if (pageErrors.some((m) => /failed to load/i.test(m))) throw new Error(`boot failed at dpr ${dpr}: ${pageErrors[0]} (rerun)`);
    await page.evaluate(async (o) => {
      const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
      p.nodes = [];
      for (const k of Object.keys(p)) if (Array.isArray(p[k])) p[k] = [];
      const n = createNodeGraphPatchNode("sturmianGrid", p);
      if (n) {
        if (o.steps) n.params.steps = Number(o.steps);
        if (o.spread) n.params.spread = Number(o.spread);
        p.nodes.push(n);
      }
      commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
      await new Promise((r) => setTimeout(r, 800));
    }, { steps: stepsOverride, spread: spreadOverride });
    for (const zoom of zooms) {
      const info = await page.evaluate(async ([z, extra]) => {
        setNodeGraphZoom(z);
        if (Math.abs(nodeGraphZoom() - z) > 1e-6) nodeGraphMvp.zoom = z;
        nodeGraphCenterViewOnModules({ persist: false, help: false });
        await new Promise((r) => setTimeout(r, 900));
        // Put the grid plate itself in the middle of the viewport (a tall module would otherwise run off screen).
        const at = document.querySelector(".node-sturmian-grid-canvas").getBoundingClientRect();
        const pan = nodeGraphMvp.pan || { x: 0, y: 0 };
        nodeGraphMvp.pan = { x: pan.x + (window.innerWidth / 2 - (at.left + at.width / 2)), y: pan.y + (window.innerHeight / 2 - (at.top + at.height / 2)) };
        if (typeof viewCameraSet === "function") viewCameraSet();
        await new Promise((r) => setTimeout(r, 1100));
        if (extra) { (0, eval)(extra); await new Promise((r) => setTimeout(r, 900)); }
        const plate = document.querySelector(".node-sturmian-grid-canvas");
        const r = plate.getBoundingClientRect();
        const pix = nodeGraphSharedGlFacePixels(plate);
        let bin = "";
        const chunk = 0x8000;
        for (let i = 0; i < pix.data.length; i += chunk) bin += String.fromCharCode.apply(null, pix.data.subarray(i, i + chunk));
        const gc = document.getElementById("nodeGlGraphCanvas");
        const gb = gc ? gc.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
        return {
          canvas: { rect: [gb.left, gb.top, gb.width, gb.height], backing: [gc?.width, gc?.height] },
          dpr: window.devicePixelRatio, zoom: nodeGraphZoom(), scale: nodeGraphGlGraphSharpenScale(),
          rect: [r.left, r.top, r.width, r.height], css: [plate._sturmianCssW, plate._sturmianCssH],
          backing: [plate.width, plate.height], L: plate._sturmianLayout, tw: pix.width, th: pix.height, b64: btoa(bin),
        };
      }, [zoom, evalBefore]);
      const shotBuf = await page.screenshot();
      const shot = PNG.sync.read(shotBuf);
      const tex = b64ToBytes(info.b64);
      const { tw, th, L } = info;
      const sw = shot.width;
      const sh = shot.height;
      // Find the quad: the offset where the screenshot equals the texture. Search a window around the CSS rect.
      const guessX = Math.round(info.rect[0] * info.dpr);
      const guessY = Math.round(info.rect[1] * info.dpr);
      let best = { x: guessX, y: guessY, bad: Infinity };
      const cmpH = Math.max(1, (L.gridH || th) - 1); // the grid rows; the lane strip below has module chrome drawn over it
      const mismatchAt = (qx, qy, limit) => {
        let bad = 0;
        for (let y = 0; y < cmpH; y += 1) {
          const sy = qy + y;
          if (sy < 0 || sy >= sh) { bad += tw; if (bad > limit) return bad; continue; }
          for (let x = 0; x < tw; x += 1) {
            if ((x < CORNER || x >= tw - CORNER) && (y < CORNER || y >= th - CORNER)) continue; // the module's rounded corners are drawn over the plate
            const sx = qx + x;
            if (sx < 0 || sx >= sw) { bad += 1; continue; }
            const o = (sy * sw + sx) * 4;
            const t = (y * tw + x) * 4;
            if (shot.data[o] !== tex[t] || shot.data[o + 1] !== tex[t + 1] || shot.data[o + 2] !== tex[t + 2]) {
              bad += 1;
              if (bad > limit) return bad;
            }
          }
        }
        return bad;
      };
      for (let dy = -48; dy <= 48 && best.bad > 0; dy += 1) {
        for (let dx = -48; dx <= 48 && best.bad > 0; dx += 1) {
          const bad = mismatchAt(guessX + dx, guessY + dy, Math.min(best.bad, 4000));
          if (bad < best.bad) best = { x: guessX + dx, y: guessY + dy, bad };
        }
      }
      const problems = [];
      if (best.bad > 0 && best.bad < 40) {
        const where = [];
        for (let y = 0; y < cmpH && where.length < 6; y += 1) for (let x = 0; x < tw && where.length < 6; x += 1) {
          if ((x < CORNER || x >= tw - CORNER) && (y < CORNER || y >= th - CORNER)) continue;
          const o = ((best.y + y) * sw + best.x + x) * 4; const q = (y * tw + x) * 4;
          if (shot.data[o] !== tex[q] || shot.data[o + 1] !== tex[q + 1] || shot.data[o + 2] !== tex[q + 2]) where.push(`(${x},${y}) tex ${tex[q]},${tex[q + 1]},${tex[q + 2]} screen ${shot.data[o]},${shot.data[o + 1]},${shot.data[o + 2]}`);
        }
        console.log(`     mismatches: ${where.join("; ")}`);
      }
      if (best.bad > 0) problems.push(`screen != texture: ${best.bad}${best.bad >= 4000 ? "+" : ""} texels differ at the best offset (${best.x - guessX},${best.y - guessY}) - the quad resamples the texture`);
      const gutters = L.cell >= 4;
      const texCheck = checkLines(tex, tw, L, gutters);
      for (const m of texCheck.problems) problems.push(`texture: ${m}`);
      const crop = new PNG({ width: tw, height: th });
      for (let y = 0; y < th; y += 1) {
        for (let x = 0; x < tw; x += 1) {
          const sx = best.x + x;
          const sy = best.y + y;
          const o = ((y * tw) + x) * 4;
          if (sx >= 0 && sx < sw && sy >= 0 && sy < sh) shot.data.copy(crop.data, o, (sy * sw + sx) * 4, (sy * sw + sx) * 4 + 4);
        }
      }
      const screenCheck = checkLines(crop.data, tw, L, gutters);
      for (const m of screenCheck.problems) problems.push(`screen: ${m}`);
      if (pageErrors.length) problems.push(`page errors: ${pageErrors.slice(0, 2).join(" | ")}`);
      const tag = `z${info.zoom.toFixed(2)}_dpr${dpr}`;
      if (outDir) {
        fs.writeFileSync(path.join(outDir, `grid_${tag}.png`), PNG.sync.write(crop));
        fs.writeFileSync(path.join(outDir, `page_${tag}.png`), shotBuf);
        if (process.env.STURM_DEBUG) { const tp = new PNG({ width: tw, height: th }); Buffer.from(tex).copy(tp.data); fs.writeFileSync(path.join(outDir, `tex_${tag}.png`), PNG.sync.write(tp)); }
      }
      const ok = problems.length === 0;
      if (!ok) failed += 1;
      rows.push({ dpr, zoom: info.zoom, ok });
      console.log(`${ok ? "ok  " : "FAIL"} dpr ${dpr} zoom ${zoom} tex ${tw}x${th} cell ${L.cell} grid ${L.cols}x${L.rows} lines ${screenCheck.vRuns}/${L.cols + 1} x ${screenCheck.hRuns}/${L.rows + 1} (canvas at ${info.canvas.rect[0].toFixed(3)},${info.canvas.rect[1].toFixed(3)})`);
      for (const m of problems) console.log(`     ${m}`);
      if (!ok && process.env.STURM_DEBUG) console.log("     debug", JSON.stringify({ canvas: info.canvas, rect: info.rect, css: info.css, backing: info.backing, scale: info.scale, guess: [guessX, guessY], best }));
    }
    await page.close();
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
console.log(failed ? `${failed} of ${rows.length} cases FAILED` : `all ${rows.length} cases passed`);
process.exit(failed ? 1 : 0);