#!/usr/bin/env node
// DISPLAY-IO-2 cost probe: 1 / 10 / 50 displays through Display In -> Subpixel -> Screen Glass -> Brightness Contrast -> Display Out.
// Per count: "static" (nothing changes: the dirty skip, every lane skipped) and "dirty" (every lane forced to re-run each frame).
// cpu = submit time of the lane pass (nodeGraphDisplayLaneState.stats.lastMs); wall = the same pass with gl.finish() before and
// after (GPU included). Headless Chrome on SwiftShader (software GL): the wall numbers are far above a real GPU; read them
// relative to each other. Usage: node scripts/probe_display_lanes_perf.mjs [--frames 20] [--counts 1,10,50]
import { openPage, loadPatch } from "./lib/display-lanes-page.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const frameCount = Number(arg("frames", 20));
const counts = String(arg("counts", "1,10,50")).split(",").map(Number);
const { page, pageErrors, close } = await openPage({ width: 2400, height: 1500 });
const results = [];
try {
  await page.evaluate(() => {
    const L = nodeGraphDisplayLaneState;
    const orig = nodeGraphDisplayLanesRun;
    window.__probe = { force: false, samples: [] };
    window.nodeGraphDisplayLanesRun = (kit, nodes) => {
      const p = window.__probe;
      if (p.force) L.epoch += 1;
      const before = { ...L.stats };
      kit.gl.finish();
      const t = performance.now();
      orig(kit, nodes);
      kit.gl.finish();
      p.samples.push({ wall: performance.now() - t, cpu: L.stats.lastMs, runs: L.stats.laneRuns - before.laneRuns, steps: L.stats.stageSteps - before.stageSteps });
    };
  });
  for (const n of counts) {
    const nodes = [
      { id: "din", type: "displayIn", gx: 2, gy: 2 },
      { id: "sp", type: "subpixel", gx: 14, gy: 2 },
      { id: "gl", type: "screenBend", gx: 28, gy: 2 },
      { id: "bc", type: "brightnessContrast", gx: 42, gy: 2 },
      { id: "dout", type: "displayOut", gx: 56, gy: 2 },
    ];
    for (let i = 0; i < n; i += 1) nodes.push({ id: `w${i}`, type: "rgbaHsla", gx: 2 + (i % 10) * 14, gy: 24 + Math.floor(i / 10) * 18 });
    await loadPatch(page, nodes, [["din", "sp"], ["sp", "gl"], ["gl", "bc"], ["bc", "dout"]]);
    await page.waitForFunction(() => nodeGraphDisplayLaneState.active && nodeGraphDisplayLaneState.lanes.size > 0, null, { timeout: 60000 });
    const measure = (force) => page.evaluate(async ({ force, frameCount }) => {
      const p = window.__probe;
      p.force = force;
      // Two frames to settle, then the samples.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      p.samples = [];
      const start = nodeGraphScreenFxState.frames;
      while (p.samples.length < frameCount) await new Promise((r) => requestAnimationFrame(r));
      p.force = false;
      const s = p.samples.slice(0, frameCount);
      const avg = (k) => s.reduce((a, x) => a + x[k], 0) / s.length;
      const med = (k) => s.map((x) => x[k]).sort((a, b) => a - b)[s.length >> 1];
      const L = nodeGraphDisplayLaneState;
      const sizes = [...L.lanes.values()].map((l) => `${l.w}x${l.h}`);
      return {
        lanes: L.lanes.size,
        laneSize: sizes[0],
        cpuMs: +avg("cpu").toFixed(3),
        cpuMedMs: +med("cpu").toFixed(3),
        wallMs: +avg("wall").toFixed(2),
        wallMedMs: +med("wall").toFixed(2),
        runsPerFrame: +avg("runs").toFixed(2),
        stepsPerFrame: +avg("steps").toFixed(2),
        screenFxFrames: nodeGraphScreenFxState.frames - start,
        megabytes: +(L.bytes / 1048576).toFixed(1),
        status: L.status,
      };
    }, { force, frameCount });
    // Static first: faces stay put (engine stopped), so after the first pass every lane is skipped.
    await measure(false);
    const quiet = await measure(false);
    const dirty = await measure(true);
    results.push({ displays: n, static: quiet, dirty });
    console.log(JSON.stringify({ displays: n, static: quiet, dirty }));
  }
  if (pageErrors.length) console.log("page errors:", pageErrors.join("\n"));
  console.log("\n| displays | lanes (size) | static cpu ms | dirty cpu ms | dirty wall ms (SwiftShader) | stage steps / frame (dirty) | lane memory MB |");
  console.log("|---|---|---|---|---|---|---|");
  for (const r of results) {
    console.log(`| ${r.displays} | ${r.dirty.lanes} (${r.dirty.laneSize}) | ${r.static.cpuMs} | ${r.dirty.cpuMs} | ${r.dirty.wallMs} | ${r.dirty.stepsPerFrame} | ${r.dirty.megabytes} |`);
  }
} finally {
  await close();
}
