// WASD pan and zoom -> middle-mouse settle: GL text must not take a second visible pass.
// Bugs (docs/KNOWN_BUGS.md, "Text redraws during drag, pan, zoom, and wire pull"):
//   - WASD panning leaves text blurry for about a second after the pan stops.
//   - Zoom then middle-mouse press triggers a leftover text redraw.
// Per animation frame this samples every module stack's text signature in the
// kept GL mesh (atlas texture, snap scale, quality scale, glyph count of each
// run), whether each run is 1:1 at the current zoom x device scale ("sharp"),
// the sharpen job (want / repaints / discarded strict records), atlas bakes and
// fallback draws, full presents and nodeGraphGlLinesText calls.
// Scenarios, each from a settled sharp view:
//   pan:       hold D (WASD pan) ~0.7 s, release; scale never changes.
//   zoomMid:   6 wheel notches, then a middle-button press/release right away.
//   zoomMidDrag: 6 wheel notches, then a short middle-button drag (pan).
//   zoomPan:   6 wheel notches, then a short D pan.
// Checks: a pan at unchanged scale changes no stack, never shows a stack that
// is not 1:1, records no text and draws no fallback; after a zoom + pan or
// press each stack changes at most once (old -> exact) and ends 1:1.
// Starts its own server.py on a free port; never touches 8765 / 8766 / 8080.
//   node scripts/test_text_pan_zoom_settle.mjs     (REPORT=1: print only)
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURES = (process.env.VIEW_PATCHES || "tests/fixtures/view-real-acoustic-bass2.json").split(",");
const DPRS = (process.env.DPRS || "1,1.5").split(",").map(Number);
const SCENARIOS = (process.env.SCENARIOS || "pan,longPan,zoomMid,zoomMidDrag,zoomPan").split(",");
const report = process.env.REPORT === "1";
let bad = 0;
const check = (ok, msg) => { if (!ok && !report) bad += 1; console.log(`${ok ? "ok  " : (report ? "note" : "FAIL")} ${msg}`); };
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); });

async function settleSharp(page) {
  await page.waitForFunction(() => {
    const s = nodeGraphGlGraphState;
    return nodeGraphViewCameraIdle() && !s.sharpen?.want
      && Math.abs((s.textRecordScale || 0) - nodeGraphGlGraphSharpenScale()) < 1e-3;
  }, null, { timeout: 30000, polling: 100 }).catch(() => {});
  await page.waitForTimeout(400);
}

async function startSampler(page) {
  await page.evaluate((TRACE) => {
    const texIds = window.__tpTex || (window.__tpTex = new WeakMap());
    window.__tpNext = window.__tpNext || 1;
    const texId = (t) => { if (!t) return 0; if (!texIds.has(t)) texIds.set(t, window.__tpNext++); return texIds.get(t); };
    if (!window.__tpWrapped) {
      window.__tpWrapped = true;
      // TRACE=1: where each full (non-replay) present comes from.
      window.__tpFullStacks = [];
      const note = window.nodeGraphGlGraphNotePresent;
      window.nodeGraphGlGraphNotePresent = function (p, extra) {
        if (window.__tpTrace && p === "full") window.__tpFullStacks.push(String(new Error().stack).split("\n").slice(2, 12).map((l) => l.trim().replace(/\(http[^)]*\/([^/]+:\d+):\d+\)/, "($1)")).join(" <- "));
        return note.apply(this, arguments);
      };
      window.__tpTextCalls = 0;
      const orig = window.nodeGraphGlLinesText;
      window.nodeGraphGlLinesText = function (...a) { window.__tpTextCalls += 1; return orig.apply(this, a); };
    }
    window.__tpTrace = TRACE; window.__tpFullStacks = [];
    const st = { frames: [], run: true, marks: {} };
    window.__tp = st;
    const sample = () => {
      const s = nodeGraphGlGraphState;
      const mesh = s.mesh;
      const batch = mesh?.batches?.[0];
      const scale = nodeGraphGlGraphSharpenScale();
      const rec = {};
      let soft = 0;
      if (batch?.layers && Array.isArray(mesh.plateGroupLayers)) {
        for (const range of mesh.plateGroupLayers) {
          const runs = [];
          let sharp = true;
          nodeGraphGlGraphEachTextRun(batch.layers.slice(range.layerStart, range.layerEnd), (t) => {
            if (t.color || t.end <= t.start) return;
            const q = +(t.qualityScale ?? t.snapScale) || 0;
            if (!(q > 0) || Math.abs(q - scale) > 1e-3 * scale) sharp = false;
            runs.push(`${texId(t.texture)}:${(+t.snapScale || 0).toFixed(3)}:${q.toFixed(3)}:${t.end - t.start}`);
          });
          if (!runs.length) continue;
          rec[String(range.ids[0])] = runs.join(",");
          if (!sharp) soft += 1;
        }
      }
      const stats = nodeGraphGlLinesTextAtlasStats();
      const pc = s.presentCounts || {};
      st.frames.push({
        t: performance.now(), rec, soft, scale,
        fb: stats.fallbacks, bakes: stats.bakes,
        full: pc.full || 0, replay: pc.replay || 0,
        text: window.__tpTextCalls,
        want: Boolean(s.sharpen?.want),
        repaints: s.sharpen?.repaints || 0,
        discarded: s.sharpen?.discarded || 0,
        idle: nodeGraphViewCameraIdle(),
      });
      if (st.run) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }, process.env.TRACE === "1");
}

const mark = (page, name) => page.evaluate((n) => { window.__tp.marks[n] = performance.now(); }, name);

async function stopSampler(page) {
  return page.evaluate(() => { window.__tp.run = false; window.__tp.fullStacks = window.__tpFullStacks; return window.__tp; });
}

function analyse(r, fromMark) {
  const t0 = r.marks[fromMark];
  const after = r.frames.filter((f) => f.t >= t0);
  const first = after[0];
  const last = after[after.length - 1];
  const ids = Object.keys(first?.rec || {});
  const changes = {};
  for (const id of ids) {
    let n = 0;
    for (let i = 1; i < after.length; i += 1) {
      const a = after[i - 1].rec[id]; const b = after[i].rec[id];
      if (a !== undefined && b !== undefined && a !== b) n += 1;
    }
    changes[id] = n;
  }
  const hist = {};
  for (const id of ids) hist[changes[id]] = (hist[changes[id]] || 0) + 1;
  // A stack that was sharp, then soft again, then sharp: a second visible pass.
  const resoft = ids.filter((id) => {
    let wasSharpAtFinal = false; let regress = false;
    for (const f of after) {
      const runs = (f.rec[id] || "").split(",").filter(Boolean);
      const sharp = runs.length > 0 && runs.every((run) => { const q = Number(run.split(":")[2]); return q > 0 && Math.abs(q - f.scale) <= 1e-3 * f.scale; });
      if (sharp && Math.abs(f.scale - last.scale) <= 1e-3 * last.scale) wasSharpAtFinal = true;
      else if (wasSharpAtFinal && !sharp) regress = true;
    }
    return regress;
  });
  const idleFrames = after.filter((f) => f.idle && Math.abs(f.scale - last.scale) <= 1e-3 * last.scale);
  const softIdleMax = idleFrames.reduce((m, f) => Math.max(m, f.soft), 0);
  const softIdleFrames = idleFrames.filter((f) => f.soft > 0).length;
  let settleMs = 0;
  for (let i = after.length - 1; i >= 0; i -= 1) { if (after[i].soft > 0 || after[i].want) { settleMs = after[i].t - t0; break; } }
  return {
    ids, changes, hist, resoft,
    multi: ids.filter((id) => changes[id] > 1),
    moved: ids.filter((id) => changes[id] > 0),
    finalSoft: last.soft,
    softIdleMax, softIdleFrames, settleMs: Math.round(settleMs),
    d: {
      fb: last.fb - first.fb, bakes: last.bakes - first.bakes, full: last.full - first.full,
      text: last.text - first.text, repaints: last.repaints - first.repaints,
      discarded: last.discarded - first.discarded,
      wantFrames: after.filter((f) => f.want).length,
    },
    frames: after.length,
  };
}

async function emptyWorkspacePoint(page) {
  return page.evaluate(() => {
    const ws = document.getElementById("nodeGraphWorkspace").getBoundingClientRect();
    for (let gy = 0.15; gy < 0.95; gy += 0.07) {
      for (let gx = 0.1; gx < 0.95; gx += 0.07) {
        const x = ws.left + ws.width * gx; const y = ws.top + ws.height * gy;
        const el = document.elementFromPoint(x, y);
        if (el && el.closest("#nodeGraphWorkspace") && !el.closest(".dsp-node, .node-floating-window, button, input")) return { x, y };
      }
    }
    return { x: ws.left + ws.width * 0.5, y: ws.top + ws.height * 0.5 };
  });
}

const { chromium } = await import("playwright");
let server = null;
let browser = null;
try {
  const port = await freePort();
  if ([8765, 8766, 8080].includes(port)) throw new Error(`landed on reserved port ${port}`);
  server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(ROOT, "server.py"), "--port", String(port)], { cwd: ROOT, stdio: "ignore" });
  const baseUrl = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 240; i += 1) { try { if ((await fetch(baseUrl)).ok) break; } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)); }
  browser = await chromium.launch({ headless: true, channel: "chrome" });
  for (const fixture of FIXTURES) {
    const patch = JSON.parse(fs.readFileSync(path.resolve(ROOT, fixture), "utf8"));
    for (const dpr of DPRS) {
      const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: dpr });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e.message || e)));
      await page.goto(`${baseUrl}?v=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 120000 });
      const startBtn = page.locator("#nodeBootStartButton");
      if (await startBtn.count()) await startBtn.click().catch(() => {});
      await page.waitForFunction(() => typeof loadNodeGraphPatchFromObject === "function" && typeof commitNodeGraphPatch === "function" && typeof flushNodeGraphViewportImmediate === "function" && typeof viewFrame === "function" && typeof nodeGraphGlGraphRepaintMeshedPlates === "function" && typeof nodeGraphViewCameraIdle === "function", null, { timeout: 180000 });
      // Boot: keep pressing Start (a cold first load can miss the first click) until ready.
      for (let i = 0; i < 180; i += 1) {
        if (await page.evaluate(() => document.body.classList.contains("node-boot-ready"))) break;
        if (await startBtn.isVisible().catch(() => false)) await startBtn.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(1000);
      }
      if (!(await page.evaluate(() => document.body.classList.contains("node-boot-ready")))) {
        const diag = await page.evaluate(() => (document.querySelector(".node-boot-loading-screen")?.innerText || "").slice(0, 300)).catch(() => "");
        throw new Error(`boot not ready: ${diag} | errors: ${errors.slice(0, 3).join(" | ")}`);
      }
      await page.waitForFunction(() => { const b = document.querySelector(".node-boot-loading-screen"); return !b || b.hidden || getComputedStyle(b).display === "none" || b.getBoundingClientRect().height === 0; }, null, { timeout: 180000 }).catch(() => {});
      await page.evaluate(async (p) => {
        commitNodeGraphPatch(loadNodeGraphPatchFromObject(p), { status: "test_text_pan_zoom_settle" });
        setNodeGraphZoom(1); flushNodeGraphViewportImmediate({ persist: false });
        await new Promise((r) => setTimeout(r, 2500));
        const els = [...document.querySelectorAll(".dsp-node")].filter((e) => nodeGraphGlGraphWorldBox(e));
        els.sort((a, b) => { const A = nodeGraphGlGraphWorldBox(a); const B = nodeGraphGlGraphWorldBox(b); return B.w * B.h - A.w * A.h; });
        const bx = nodeGraphGlGraphWorldBox(els[0]);
        window.__panZoomProbeFrame = { x: bx.x - bx.w * 0.6, y: bx.y - bx.h * 0.6, w: bx.w * 2.2, h: bx.h * 2.2 };
        viewFrame(window.__panZoomProbeFrame);
      }, patch);
      await settleSharp(page);
      // Keyboard focus on the page body (camera keys listen on document).
      await page.evaluate(() => { document.activeElement?.blur?.(); });
      for (const sc of SCENARIOS) {
        const tag = `${path.basename(fixture)} dpr ${dpr} ${sc}`;
        // Every scenario starts from the same framed camera.
        await page.evaluate(() => { viewFrame(window.__panZoomProbeFrame); });
        await page.waitForTimeout(300);
        await settleSharp(page);
        const pt = await emptyWorkspacePoint(page);
        await page.mouse.move(pt.x, pt.y);
        await startSampler(page);
        await page.waitForTimeout(150);
        await mark(page, "start");
        if (sc === "pan" || sc === "longPan") {
          // longPan: about 1.6 s of A brings modules that were off screen into view (B-101 wake).
          const key = sc === "longPan" ? "a" : "d";
          await page.keyboard.down(key); await page.waitForTimeout(sc === "longPan" ? 1600 : 700); await page.keyboard.up(key);
          await mark(page, "end");
        } else {
          for (let i = 0; i < 6; i += 1) { await page.mouse.wheel(0, i % 2 ? -120 : -120); await page.waitForTimeout(40); }
          await mark(page, "wheelEnd");
          await page.waitForTimeout(30);
          if (sc === "zoomMid") {
            await page.mouse.down({ button: "middle" }); await page.waitForTimeout(90); await page.mouse.up({ button: "middle" });
          } else if (sc === "zoomMidDrag") {
            await page.mouse.down({ button: "middle" });
            for (let i = 1; i <= 8; i += 1) { await page.mouse.move(pt.x + i * 6, pt.y + i * 3); await page.waitForTimeout(16); }
            await page.mouse.up({ button: "middle" });
          } else if (sc === "zoomPan") {
            await page.keyboard.down("a"); await page.waitForTimeout(300); await page.keyboard.up("a");
          }
          await mark(page, "end");
        }
        await page.waitForTimeout(400);
        await settleSharp(page);
        await page.waitForTimeout(600);
        const r = await stopSampler(page);
        // Every module on screen has its stack in the kept mesh (woken modules were recorded).
        const cover = await page.evaluate(() => {
          const s = nodeGraphGlGraphState;
          const meshed = new Set();
          for (const range of s.mesh?.plateGroupLayers || []) for (const id of range.ids || []) meshed.add(String(id));
          const ws = document.getElementById("nodeGraphWorkspace").getBoundingClientRect();
          const onScreen = [...document.querySelectorAll(".dsp-node")].filter((el) => {
            const b = el.getBoundingClientRect();
            return getComputedStyle(el).display !== "none" && b.width > 0 && b.right > ws.left && b.left < ws.right && b.bottom > ws.top && b.top < ws.bottom;
          }).map((el) => String(el.dataset.node || ""));
          return { onScreen: onScreen.length, missing: onScreen.filter((id) => id && !meshed.has(id)) };
        });
        if (process.env.TRACE === "1") for (const st of r.fullStacks || []) console.log(`  full present: ${st}`);
        if (process.env.TRACE === "1") {
          const fr = r.frames.filter((f) => f.t >= r.marks.start);
          let shown = 0;
          for (const id of Object.keys(fr[0]?.rec || {})) {
            for (let i = 1; i < fr.length && shown < 6; i += 1) {
              const a = fr[i - 1].rec[id]; const b = fr[i].rec[id];
              if (a !== undefined && b !== undefined && a !== b) { console.log(`  change ${id} @${Math.round(fr[i].t - r.marks.start)}ms soft=${fr[i].soft} scale=${fr[i].scale.toFixed(3)}\n    was ${a}\n    now ${b}`); shown += 1; break; }
            }
          }
        }
        const pre = analyse(r, "start");
        const post = analyse(r, "end");
        console.log(`${tag}: stacks ${post.ids.length}; from gesture end: changes/stack ${JSON.stringify(post.hist)}, re-softened ${post.resoft.length}, soft stacks while idle max ${post.softIdleMax} over ${post.softIdleFrames} frames, settle ${post.settleMs} ms, deltas ${JSON.stringify(post.d)}; whole run: changes/stack ${JSON.stringify(pre.hist)}, deltas ${JSON.stringify(pre.d)}`);
        check(cover.missing.length === 0, `${tag}: every on-screen module is in the GL mesh (${cover.onScreen} on screen, missing ${cover.missing.slice(0, 4).join(", ") || "none"})`);
        if (sc === "pan" || sc === "longPan") {
          check(post.moved.length === 0 && pre.moved.length === 0, `${tag}: a pan at unchanged scale changes no text stack (${pre.moved.length} changed)`);
          check(pre.softIdleMax === 0 && post.finalSoft === 0, `${tag}: no stack is drawn soft (not 1:1) after the pan (max ${pre.softIdleMax})`);
          // A long pan may record modules it wakes on the way; nothing is recorded once it ends.
          const d = sc === "longPan" ? post.d : pre.d;
          check(d.text === 0 && d.fb === 0 && d.repaints === 0, `${tag}: no text record, fallback draw or sharpen repaint${sc === "longPan" ? " after the pan ends" : ""} (text ${d.text}, fb ${d.fb}, repaints ${d.repaints})`);
        } else {
          const z = analyse(r, "wheelEnd");
          check(z.moved.length >= 1, `${tag}: the zoom resharpened some stacks (${z.moved.length})`);
          check(z.multi.length === 0, `${tag}: each stack changes at most once after the wheel stops (${z.multi.slice(0, 4).map((id) => `${id} x${z.changes[id]}`).join(", ") || "none"})`);
          check(z.resoft.length === 0, `${tag}: no stack goes soft again once sharp (${z.resoft.slice(0, 4).join(", ") || "none"})`);
          check(post.finalSoft === 0, `${tag}: every stack ends 1:1 (${post.finalSoft} soft)`);
        }
      }
      check(errors.length === 0, `${path.basename(fixture)} dpr ${dpr}: no page errors (${errors.slice(0, 2).join(" | ")})`);
      await context.close();
    }
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.kill();
}
if (bad) { console.error(`${bad} check(s) failed`); process.exit(1); }
console.log("test_text_pan_zoom_settle passed");