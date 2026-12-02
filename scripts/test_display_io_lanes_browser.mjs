#!/usr/bin/env node
// DISPLAY-IO-2 in a real page (headless Chrome, SwiftShader). One chain per display:
//  1. Identity: Display In -> Display Out draws every display exactly as raw (R peek), each lane at its face's own size.
//  2. Loud refusal: a chain through a module without a lane adapter does not run (status, raw displays).
//  3. Subpixel per display: each lane's output is Subpixel run on that display alone (grid anchored at its top-left),
//     and pan / zoom of the graph changes nothing (no lane re-runs, same pixels when forced to re-run).
//  4. Dirty skip: static displays under a static chain cost 0 lane runs; one knob move re-runs each lane once.
//  5. Preview follows the last selected display module, survives a deselect, falls back to the first plain display.
//  6. A display that leaves the workspace frees its lane.
//  7. Every stateless adapter in one chain: each stage is that module run on the previous stage, at the display's size.
//  8. Screen Space Shader: uResolution is the display's own size.
import assert from "node:assert/strict";
import { openPage, loadPatch, laneReport } from "./lib/display-lanes-page.mjs";

const { page, pageErrors, close } = await openPage();
const frames = async (n) => {
  const start = await page.evaluate(() => nodeGraphScreenFxState.frames);
  await page.waitForFunction((t) => nodeGraphScreenFxState.frames >= t, start + n, { timeout: 60000 });
};
const settle = async () => {
  // Lanes exist and have output for every recorded included face, and nothing re-ran for a few frames.
  await page.waitForFunction(() => {
    const L = nodeGraphDisplayLaneState;
    return L.active && L.lanes.size > 0 && [...L.lanes.values()].every((l) => l.out);
  }, null, { timeout: 60000 });
  await frames(4);
};
/** Mean abs difference of the workspace screenshot inside the given face rects, chain on vs R peek. */
async function peekDiff(faceSelectors) {
  const shot = async () => (await page.screenshot({ type: "png" })).toString("base64");
  const on = await shot();
  await page.evaluate(() => { nodeGraphScreenFxState.peek = true; });
  await frames(4);
  const raw = await shot();
  await page.evaluate(() => { nodeGraphScreenFxState.peek = false; });
  await frames(4);
  return page.evaluate(async ({ on, raw, faceSelectors }) => {
    const decode = async (b64) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const x = c.getContext("2d");
      x.drawImage(bmp, 0, 0);
      return x.getImageData(0, 0, bmp.width, bmp.height);
    };
    const a = await decode(on);
    const b = await decode(raw);
    const out = {};
    for (const sel of faceSelectors) {
      const r = document.querySelector(sel).getBoundingClientRect();
      let sum = 0; let n = 0; let lit = 0;
      for (let y = Math.ceil(r.top) + 1; y < Math.floor(r.bottom) - 1; y += 1) {
        for (let x = Math.ceil(r.left) + 1; x < Math.floor(r.right) - 1; x += 1) {
          const i = (y * a.width + x) * 4;
          for (let k = 0; k < 3; k += 1) sum += Math.abs(a.data[i + k] - b.data[i + k]);
          lit += b.data[i] + b.data[i + 1] + b.data[i + 2] > 30 ? 1 : 0;
          n += 3;
        }
      }
      out[sel] = { meanAbs: sum / Math.max(1, n), litFraction: lit / Math.max(1, n / 3), w: r.width, h: r.height };
    }
    return out;
  }, { on, raw, faceSelectors });
}
const face = (id) => `[data-node="${id}"] .node-display-face`;

try {
  // ---- 1. Identity ----
  await loadPatch(page, [
    { id: "din", type: "displayIn", gx: 2, gy: 2 },
    { id: "dout", type: "displayOut", gx: 12, gy: 2 },
    { id: "w1", type: "rgbaHsla", gx: 2, gy: 10 },
    { id: "w2", type: "rgbaHsla", gx: 16, gy: 10 },
  ], [["din", "dout"]]);
  await settle();
  const fill = () => page.evaluate(() => {
    nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w1"] .node-display-face'), [0.85, 0.55, 0.2, 1]);
    nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w2"] .node-display-face'), [0.3, 0.7, 0.9, 1]);
  });
  await fill();
  await frames(6);
  let rep = await laneReport(page);
  assert.equal(rep.status, "");
  assert.deepEqual(rep.stages, [], "In -> Out: zero stages");
  for (const f of rep.faces) {
    const lane = rep.lanes.find((l) => l.key === f.key);
    assert.ok(lane, `lane for ${f.key}`);
    assert.equal(lane.w, f.w, "lane is the face texture size (native), not the screen");
    assert.equal(lane.h, f.h);
  }
  const ident = await peekDiff([face("w1"), face("w2")]);
  for (const [sel, d] of Object.entries(ident)) {
    assert.ok(d.meanAbs < 0.75, `identity ${sel}: ${JSON.stringify(d)}`);
    assert.ok(d.litFraction > 0.5, `identity ${sel}: the display shows its picture: ${JSON.stringify(d)}`);
  }
  console.log("identity ok", JSON.stringify(ident));

  // ---- 2. A module without a lane adapter: loud, raw ----
  await page.evaluate(() => { window.__laneAdapterHeld = nodeGraphDisplayLaneAdapters.get("subpixel"); nodeGraphDisplayLaneAdapters.delete("subpixel"); });
  await loadPatch(page, [
    { id: "din", type: "displayIn", gx: 2, gy: 2 },
    { id: "sp", type: "subpixel", gx: 12, gy: 2 },
    { id: "dout", type: "displayOut", gx: 26, gy: 2 },
    { id: "w1", type: "rgbaHsla", gx: 2, gy: 16 },
    { id: "w2", type: "rgbaHsla", gx: 16, gy: 16 },
  ], [["din", "sp"], ["sp", "dout"]]);
  await frames(6);
  rep = await laneReport(page);
  assert.equal(rep.active, false, "chain not run");
  assert.equal(rep.lanes.length, 0);
  assert.equal(rep.status, "not per-display yet: Subpixel");
  await page.evaluate(() => nodeGraphDisplayLaneRegister("subpixel", window.__laneAdapterHeld));
  console.log("unsupported ok");

  // ---- 3. Subpixel per display ----
  // A known picture on both displays (the engine is stopped, so they keep it).
  await frames(4);
  await page.evaluate(() => {
    const sp = nodeGraphPatchNode("sp");
    sp.params = { ...(sp.params || {}), pixelSize: 6 };
    nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w1"] .node-display-face'), [0.85, 0.55, 0.2, 1]);
    nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w2"] .node-display-face'), [0.3, 0.7, 0.9, 1]);
  });
  await settle();
  rep = await laneReport(page);
  assert.equal(rep.status, "");
  assert.deepEqual(rep.stages, ["subpixel"]);
  const lanePixels = (key) => page.evaluate((k) => {
    const lane = nodeGraphDisplayLaneState.lanes.get(k);
    // Reference: Subpixel on a fresh host, fed this lane's own input (the display alone), at the lane's size.
    const host = {};
    nodeGraphSubpixelGlEnsure(host, lane.w, lane.h);
    nodeGraphSubpixelGlStep(host, { ...nodeGraphSubpixelStepOptions("sp", {}), nodeId: "", picture: { texture: lane.input.texture, width: lane.w, height: lane.h } });
    const gl = nodeGraphPictureDevice().gl;
    const read = (tex) => {
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const d = new Uint8Array(lane.w * lane.h * 4);
      gl.readPixels(0, 0, lane.w, lane.h, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      return d;
    };
    const out = read(lane.out);
    const ref = read(host._subpixelGl.shown.texture);
    const input = read(lane.input.texture);
    nodeGraphSubpixelGlDispose(host);
    let diff = 0; let changed = 0; let hash = 0;
    for (let i = 0; i < out.length; i += 1) {
      diff = Math.max(diff, Math.abs(out[i] - ref[i]));
      if (out[i] !== input[i]) changed += 1;
      hash = (hash * 31 + out[i]) | 0;
    }
    return { w: lane.w, h: lane.h, maxDiff: diff, changedFraction: changed / out.length, hash, gen: lane.seenGen };
  }, key);
  const keys = rep.lanes.map((l) => l.key).filter((k) => k.startsWith("w"));
  assert.equal(keys.length, 2, "both displays have a lane");
  const before = {};
  for (const k of keys) {
    const px = await lanePixels(k);
    assert.equal(px.maxDiff, 0, `${k}: lane = Subpixel on the display alone`);
    assert.ok(px.changedFraction > 0.05, `${k}: the effect did something (${px.changedFraction})`);
    before[k] = px;
  }
  // Pan and zoom the graph: nothing re-runs, the pixels stay.
  const runs0 = (await laneReport(page)).stats.laneRuns;
  await page.evaluate(() => { setNodeGraphZoom(2.2); setNodeGraphPan(-140, -90); });
  await frames(8);
  await page.evaluate(() => { setNodeGraphZoom(0.6); setNodeGraphPan(60, 40); });
  await frames(8);
  await page.evaluate(() => { setNodeGraphZoom(1); nodeGraphCenterViewOnModules({ persist: false, help: false }); });
  await frames(8);
  rep = await laneReport(page);
  const staticFaces = keys.every((k) => rep.faces.find((f) => f.key === k)?.gen === before[k].gen);
  if (staticFaces) assert.equal(rep.stats.laneRuns, runs0, "pan / zoom alone re-runs no lane");
  // Force a re-run (chain epoch): identical pixels for identical display pixels at another zoom.
  await page.evaluate(() => { setNodeGraphZoom(1.7); nodeGraphDisplayLaneState.epoch += 1; });
  await frames(6);
  for (const k of keys) {
    const px = await lanePixels(k);
    assert.equal(px.maxDiff, 0, `${k}: still Subpixel on the display alone at zoom 1.7`);
    if (px.gen === before[k].gen) assert.equal(px.hash, before[k].hash, `${k}: same display pixels, same output at another zoom`);
  }
  await page.evaluate(() => { setNodeGraphZoom(1); nodeGraphCenterViewOnModules({ persist: false, help: false }); });
  // On screen: pan by an odd number of pixels (not a multiple of the cell); the processed display moves as one piece.
  await fill();
  await frames(6);
  const crop = async (sel) => {
    const b64 = (await page.screenshot({ type: "png" })).toString("base64");
    return page.evaluate(async ({ b64, sel }) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const x = c.getContext("2d");
      x.drawImage(bmp, 0, 0);
      const r = document.querySelector(sel).getBoundingClientRect();
      const img = x.getImageData(Math.round(r.left) + 2, Math.round(r.top) + 2, Math.round(r.width) - 4, Math.round(r.height) - 4);
      return { w: img.width, h: img.height, data: Array.from(img.data) };
    }, { b64, sel });
  };
  const cropA = await crop(face("w1"));
  await page.evaluate(() => { const v = nodeGraphMvp.pan || {}; setNodeGraphPan((v.x || 0) + 37, (v.y || 0) + 23); });
  await frames(8);
  const cropB = await crop(face("w1"));
  assert.equal(cropA.w, cropB.w);
  let panDiff = 0; let lit = 0;
  for (let i = 0; i < cropA.data.length; i += 4) {
    for (let k = 0; k < 3; k += 1) panDiff += Math.abs(cropA.data[i + k] - cropB.data[i + k]);
    lit += cropA.data[i] + cropA.data[i + 1] + cropA.data[i + 2] > 60 ? 1 : 0;
  }
  panDiff /= (cropA.data.length / 4) * 3;
  const litFraction = lit / (cropA.data.length / 4);
  assert.ok(litFraction > 0.2, `the processed display is visible (${litFraction})`);
  assert.ok(panDiff < 1, `Subpixel stays locked to the display under a pan (mean abs ${panDiff})`);
  await page.evaluate(() => nodeGraphCenterViewOnModules({ persist: false, help: false }));
  console.log("locked on pan ok", JSON.stringify({ panDiff, litFraction }));
  console.log("subpixel per display ok", JSON.stringify(Object.values(before).map((p) => [p.w, p.h, p.changedFraction.toFixed(3)])), "static faces:", staticFaces);

  // ---- 4. Dirty skip ----
  await settle();
  // Only the two plain displays (static: the engine is stopped); Subpixel's own screen is a picture module in the chain.
  const quiet = await page.evaluate(async () => {
    const L = nodeGraphDisplayLaneState;
    const lanes = () => [...L.lanes.values()].filter((l) => l.key.startsWith("w"));
    const gens = () => [...nodeGraphScreenFxState.display.faces.keys()].filter((e) => e.key.startsWith("w")).map((e) => e.gen).join(",");
    const g0 = gens(); const r0 = lanes().map((l) => l.runs); const f0 = nodeGraphScreenFxState.frames;
    await new Promise((res) => { const tick = () => (nodeGraphScreenFxState.frames >= f0 + 10 ? res() : requestAnimationFrame(tick)); tick(); });
    return { facesRepainted: gens() !== g0, runs: lanes().map((l, i) => l.runs - r0[i]) };
  });
  if (!quiet.facesRepainted) assert.deepEqual(quiet.runs, [0, 0], "static displays, static chain: no lane runs");
  const knob = await page.evaluate(async () => {
    const L = nodeGraphDisplayLaneState;
    const lanes = () => [...L.lanes.values()].filter((l) => l.key.startsWith("w"));
    const r0 = lanes().map((l) => l.runs); const e0 = L.epoch; const f0 = nodeGraphScreenFxState.frames;
    nodeGraphPatchNode("sp").params.pixelSize = 9;
    await new Promise((res) => { const tick = () => (nodeGraphScreenFxState.frames >= f0 + 8 ? res() : requestAnimationFrame(tick)); tick(); });
    return { runs: lanes().map((l, i) => l.runs - r0[i]), epochs: L.epoch - e0 };
  });
  assert.ok(knob.epochs >= 1, "a knob move bumps the chain epoch");
  if (!quiet.facesRepainted) assert.deepEqual(knob.runs, [knob.epochs, knob.epochs], "each lane re-runs once per chain change");
  console.log("dirty skip ok", JSON.stringify({ quiet, knob }));

  // ---- 5. Preview lane ----
  const preview = async () => page.evaluate(() => ({
    key: nodeGraphDisplayLaneState.previewKey,
    published: nodeGraphPictureRead("sp", "rgba")?.texture === nodeGraphDisplayLaneState.lanes.get(nodeGraphDisplayLaneState.previewKey)?.input?.texture,
  }));
  await page.evaluate(() => setNodeGraphNodeSelection(["w2"]));
  await frames(4);
  let pv = await preview();
  assert.ok(pv.key.startsWith("w2#"), `preview follows the selected display: ${pv.key}`);
  assert.equal(pv.published, true, "Display In publishes the preview lane input");
  await page.evaluate(() => clearNodeGraphSelection());
  await frames(4);
  pv = await preview();
  assert.ok(pv.key.startsWith("w2#"), "a click on empty workspace keeps it");
  await page.evaluate(() => setNodeGraphNodeSelection(["w1", "w2"]));
  await frames(4);
  assert.ok((await preview()).key.startsWith("w1#"), "multi-select: the first-added module");
  await page.evaluate(() => setNodeGraphNodeSelection(["din"]));
  await frames(4);
  assert.ok((await preview()).key.startsWith("w1#"), "a module with no display: first plain display in patch order");
  console.log("preview ok");

  // ---- 6. Free on leave ----
  await page.evaluate(() => setNodeGraphNodeSelection(["w1"]));
  const freed = await page.evaluate(async () => {
    const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
    p.nodes.find((n) => n.id === "w2").gx = 900;
    commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
    if (typeof nodeGraphGlGraphPresent === "function") nodeGraphGlGraphPresent();
    const f0 = nodeGraphScreenFxState.frames;
    await new Promise((res) => { const tick = () => (nodeGraphScreenFxState.frames >= f0 + 10 ? res() : requestAnimationFrame(tick)); tick(); });
    return { keys: [...nodeGraphDisplayLaneState.lanes.keys()] };
  });
  assert.ok(!freed.keys.some((k) => k.startsWith("w2#")), `off-workspace display freed: ${freed.keys}`);
  assert.ok(freed.keys.some((k) => k.startsWith("w1#")));
  console.log("free on leave ok");

  // ---- 7. Every stateless adapter, one long chain: each stage = that module run on the previous stage, at the display's size ----
  const chainTypes = ["brightnessContrast", "chromaColor", "screenBend", "place", "aberration", "crtRaster", "screenShake", "bloomGlow", "analogSignal", "analogDistortion", "kaleidoscope", "subpixel"];
  const chainNodes = [{ id: "din", type: "displayIn", gx: 2, gy: 2 }];
  chainTypes.forEach((type, i) => chainNodes.push({ id: `s${i}`, type, gx: 2 + (i % 6) * 14, gy: 30 + Math.floor(i / 6) * 22 }));
  chainNodes.push({ id: "dout", type: "displayOut", gx: 90, gy: 2 }, { id: "w1", type: "rgbaHsla", gx: 2, gy: 10 });
  const chainEdges = [["din", "s0"], ...chainTypes.slice(1).map((_, i) => [`s${i}`, `s${i + 1}`]), [`s${chainTypes.length - 1}`, "dout"]];
  await loadPatch(page, chainNodes, chainEdges);
  await page.evaluate(() => {
    const exp = nodeGraphPatchNode("s0");
    exp.params = { ...(exp.params || {}), exposure: 0.5 };
    nodeGraphSharedGlFaceFill(document.querySelector('[data-node="w1"] .node-display-face'), [0.85, 0.55, 0.2, 1]);
  });
  await settle();
  rep = await laneReport(page);
  assert.deepEqual(rep.stages, chainTypes, `chain order: ${rep.stages}`);
  const stageCheck = await page.evaluate((chainTypes) => {
    const L = nodeGraphDisplayLaneState;
    const lane = [...L.lanes.values()].find((l) => l.key.startsWith("w1#"));
    const gl = nodeGraphPictureDevice().gl;
    const read = (tex, w, h) => {
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const d = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fbo);
      return d;
    };
    const out = [];
    let prev = { texture: lane.input.texture, width: lane.w, height: lane.h };
    chainTypes.forEach((type, i) => {
      const id = `s${i}`;
      const adapter = nodeGraphDisplayLaneAdapters.get(type);
      const stage = lane.stages.get(id);
      const got = nodeGraphDisplayLaneOutput(adapter, stage.host);
      const host = {};
      const P = adapter.gl;
      window[`nodeGraph${P}GlEnsure`](host, lane.w, lane.h);
      window[`nodeGraph${P}GlStep`](host, { ...L.options.get(id), nodeId: "", picture: prev });
      const ref = nodeGraphDisplayLaneOutput(adapter, host);
      const a = read(got.texture, got.width, got.height);
      const b = read(ref.texture, ref.width, ref.height);
      let maxDiff = 0;
      for (let k = 0; k < a.length; k += 1) maxDiff = Math.max(maxDiff, Math.abs(a[k] - b[k]));
      window[`nodeGraph${P}GlDispose`](host);
      out.push({ type, w: got.width, h: got.height, maxDiff });
      prev = got;
    });
    const first = read(lane.input.texture, lane.w, lane.h);
    const last = read(lane.out, lane.w, lane.h);
    let changed = 0;
    for (let k = 0; k < first.length; k += 1) if (first[k] !== last[k]) changed += 1;
    return { lane: [lane.w, lane.h], stages: out, changedFraction: changed / first.length };
  }, chainTypes);
  for (const st of stageCheck.stages) {
    assert.equal(st.w, stageCheck.lane[0], `${st.type}: runs at the display's own width`);
    assert.equal(st.h, stageCheck.lane[1], `${st.type}: runs at the display's own height`);
    // Kaleidoscope feeds back its own last frame: a fresh host has no history, so only its size is compared.
    if (st.type !== "kaleidoscope") assert.equal(st.maxDiff, 0, `${st.type}: lane stage = the module on the previous stage`);
  }
  assert.ok(stageCheck.changedFraction > 0.05, "the chain changed the display");
  console.log("stateless adapters ok", JSON.stringify(stageCheck));

  // ---- 8. Screen Space Shader: lane-keyed output, uResolution = the display's size ----
  await loadPatch(page, [
    { id: "din", type: "displayIn", gx: 2, gy: 2 },
    { id: "sss", type: "screenSpaceShader", gx: 12, gy: 2 },
    { id: "dout", type: "displayOut", gx: 40, gy: 2 },
    { id: "w1", type: "rgbaHsla", gx: 2, gy: 30 },
  ], [["din", "sss"], ["sss", "dout"]]);
  await page.evaluate(() => {
    const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
    p.nodes.find((n) => n.id === "sss").screenSpaceShader = { source: "vec4 effect(vec2 uv) { return vec4(uResolution.x / 1024.0, uResolution.y / 1024.0, scene(uv).r, 1.0); }", enabled: true };
    commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
  });
  await settle();
  const sss = await page.evaluate(() => {
    const lane = [...nodeGraphDisplayLaneState.lanes.values()].find((l) => l.key.startsWith("w1#"));
    const px = nodeGraphDisplayLanePixels(lane.key, "out");
    return { w: lane.w, h: lane.h, r: px.data[0], g: px.data[1], status: nodeGraphDisplayLaneState.status };
  });
  assert.equal(sss.status, "");
  assert.ok(Math.abs(sss.r - Math.round((sss.w / 1024) * 255)) <= 1, `uResolution.x is the display width: ${JSON.stringify(sss)}`);
  assert.ok(Math.abs(sss.g - Math.round((sss.h / 1024) * 255)) <= 1, `uResolution.y is the display height: ${JSON.stringify(sss)}`);
  console.log("screen space shader lane ok", JSON.stringify(sss));

  assert.deepEqual(pageErrors, [], `no page errors: ${pageErrors.join("\n")}`);
  console.log("test_display_io_lanes_browser: ok");
} finally {
  await close();
}
