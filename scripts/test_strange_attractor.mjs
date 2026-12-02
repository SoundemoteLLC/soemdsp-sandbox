#!/usr/bin/env node
// Strange Attractor: every algorithm stays finite and near +-1 for 60 s at Speed 0, 1 and 1000 with its classic
// coefficients (standalone wasm), the combined graph runs type 81 with the same output as the standalone module, and
// the face greys unused sliders, names them per algorithm and loads each algorithm's classic values on a switch.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sr = 48000;
const seconds = Number(process.env.SA_SECONDS || 60);
const defSrc = fs.readFileSync(path.join(root, "public/node-graph-module-definitions.js"), "utf8");
const start = defSrc.indexOf("  strangeAttractor: {");
const end = defSrc.indexOf("\n  },\n", start);
assert.ok(start > 0 && end > start, "strangeAttractor definition present");
const def = Function(`"use strict"; return {${defSrc.slice(start, end + 4)}};`)().strangeAttractor;
const algoParam = def.parameters.find((p) => p.key === "algorithm");
const keys = algoParam.choiceKeys;
assert.equal(keys.length, 18, "18 algorithms");
assert.deepEqual(algoParam.choiceIds, keys.map((_, i) => i), "choiceIds are the C++ enum order");
const coefKeys = ["coefA", "coefB", "coefC", "coefD", "coefE", "coefF", "coefG"];
const presets = def.choiceParamPresets.algorithm;
const coefsFor = (key) => coefKeys.map((c) => presets[key][c]?.value ?? 0);

// 1) Standalone wasm: bounded and finite for 60 s at Speed 0 / 1 / 1000.
const sa = new WebAssembly.Instance(new WebAssembly.Module(
  fs.readFileSync(path.join(root, "native_modules/strange_attractor/strange_attractor.wasm")),
)).exports;
const rows = [];
for (let a = 0; a < keys.length; a += 1) {
  const k = coefsFor(keys[a]);
  for (const speed of [0, 1, 1000]) {
    const h = sa.soemdsp_strange_attractor_create();
    let bad = 0, peak = 0, jump = 0, sum = 0, sum2 = 0, px = 0;
    const N = sr * seconds;
    for (let i = 0; i < N; i += 1) {
      sa.soemdsp_strange_attractor_sample(h, 0, a, speed, ...k, 0, 0, 0, sr);
      const x = sa.soemdsp_strange_attractor_x(h), y = sa.soemdsp_strange_attractor_y(h), z = sa.soemdsp_strange_attractor_z(h);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) bad += 1;
      peak = Math.max(peak, Math.abs(x), Math.abs(y), Math.abs(z));
      if (i > 0) jump = Math.max(jump, Math.abs(x - px));
      px = x; sum += x; sum2 += x * x;
    }
    sa.soemdsp_strange_attractor_destroy(h);
    const sd = Math.sqrt(Math.max(0, sum2 / N - (sum / N) ** 2));
    rows.push({ algo: keys[a], speed, peak: +peak.toFixed(3), sdX: +sd.toFixed(3), maxStepX: +jump.toFixed(4) });
    assert.equal(bad, 0, `${keys[a]} speed ${speed}: non-finite output`);
    assert.ok(peak < 4, `${keys[a]} speed ${speed}: peak ${peak}`);
    if (speed > 0) assert.ok(sd > 0.02, `${keys[a]} speed ${speed}: X moves (sd ${sd})`);
  }
}
console.table(rows);

// 2) Combined graph: type 81 renders the same X/Y/Z as the standalone module (Chua and Lorenz, rotated).
const graph = new WebAssembly.Instance(new WebAssembly.Module(
  fs.readFileSync(path.join(root, "native_modules/combined/soemdsp_combined.wasm")),
), { env: { emo_process_block: () => {} } }).exports;
const SLOT = { mode: 21, frequency: 10, shape: 13, width: 31, center: 30, mix: 40, resonance: 20, feedback: 50, level: 51, inLow: 80, inHigh: 81, outLow: 82, amplitude: 12 };
for (const [algo, speed, rot] of [[17, 1, [0, 0, 0]], [0, 1, [0.1, 0.2, 0.3]]]) {
  const k = coefsFor(keys[algo]);
  const c = graph.soemdsp_graph_create();
  graph.soemdsp_graph_set_sample_rate?.(c, sr);
  assert.equal(graph.soemdsp_graph_add_node(c, 1, 81), 0);
  const slots = ["shape", "width", "center", "mix", "resonance", "feedback", "level"];
  graph.soemdsp_graph_set_param(c, 1, SLOT.mode, algo);
  graph.soemdsp_graph_set_param(c, 1, SLOT.frequency, speed);
  slots.forEach((s, i) => graph.soemdsp_graph_set_param(c, 1, SLOT[s], k[i]));
  graph.soemdsp_graph_set_param(c, 1, SLOT.inLow, rot[0]);
  graph.soemdsp_graph_set_param(c, 1, SLOT.inHigh, rot[1]);
  graph.soemdsp_graph_set_param(c, 1, SLOT.outLow, rot[2]);
  assert.equal(graph.soemdsp_graph_compile(c), 0);
  graph.soemdsp_graph_snap_controls(c);  // start at the set values (no glide from the type defaults)
  const h = sa.soemdsp_strange_attractor_create();
  let worst = 0, bad = 0;
  const blocks = Math.round(sr * 2 / 128);
  for (let b = 0; b < blocks; b += 1) {
    graph.soemdsp_graph_process_block(c, 128);
    const out = [0, 1, 2].map((p) => new Float64Array(graph.memory.buffer, graph.soemdsp_graph_node_port_ptr(c, 1, p), 128).slice());
    for (let f = 0; f < 128; f += 1) {
      sa.soemdsp_strange_attractor_sample(h, 0, algo, speed, ...k, ...rot, sr);
      const ref = [sa.soemdsp_strange_attractor_x(h), sa.soemdsp_strange_attractor_y(h), sa.soemdsp_strange_attractor_z(h)];
      for (let p = 0; p < 3; p += 1) {
        if (!Number.isFinite(out[p][f])) bad += 1;
        worst = Math.max(worst, Math.abs(out[p][f] - ref[p]));
      }
    }
  }
  sa.soemdsp_strange_attractor_destroy(h);
  graph.soemdsp_graph_destroy(c);
  console.log(`graph vs standalone ${keys[algo]} speed ${speed} rot ${rot}: max |diff| ${worst.toExponential(2)}`);
  assert.equal(bad, 0);
  assert.ok(worst < 1e-9, `graph output matches the standalone module (${worst})`);
}

// 3) Face: inactive rows, per-algorithm labels, classic values on an Algorithm switch.
const faceSrc = fs.readFileSync(path.join(root, "public/node-graph-module-face.js"), "utf8");
const sliderSrc = fs.readFileSync(path.join(root, "public/node-graph-slider-dragging.js"), "utf8");
const m = faceSrc.match(/const NODE_GRAPH_FACE_INACTIVE_PARAMS = Object\.freeze\(\{[\s\S]*?\n\}\);/);
const table = Function(`"use strict"; return ${m[0].replace("const NODE_GRAPH_FACE_INACTIVE_PARAMS = ", "").replace(/Object\.freeze\(/g, "(")};`)();
for (let a = 0; a < keys.length; a += 1) {
  for (const c of coefKeys) {
    const used = presets[keys[a]][c] != null;
    const rule = table.strangeAttractor[c];
    const inactive = !!rule && rule.anyOf.some((r) => r.values.includes(a));
    assert.equal(inactive, !used, `${keys[a]} ${c}: inactive=${inactive} but used=${used}`);
  }
}
const cut = (src, from, to) => { const i = src.indexOf(from); const j = src.indexOf(to, i); assert.ok(i >= 0 && j > i, from); return src.slice(i, j); };
const injected = [
  cut(faceSrc, "function nodeGraphModuleFaceInput", "/** Shown value"),
  cut(faceSrc, "const NODE_GRAPH_FACE_INACTIVE_PARAMS =", "function nodeGraphModuleFaceDrawGl"),
  cut(sliderSrc, "function nodeGraphApplyChoiceParamPresets", "function syncNodeGraphPatchParameterFromSlider"),
].join("\n");
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = createRequire(path.join(root, "node_modules/playwright/package.json"))("playwright")); }
const browser = await chromium.launch({ headless: true, channel: "chrome" });
try {
  const page = await browser.newPage();
  const rowsHtml = ["algorithm", ...coefKeys].map((k) => `<div class="node-parameter-row" data-param="${k}"><label class="node-parameter-control" data-param-label="${k}" data-default-param-label="${k}"><input type="range" id="node-n1-${k}" data-param="${k}" data-domain-value="0" value="0"><span class="node-slider-readout"></span></label></div>`).join("");
  await page.setContent(`<!doctype html><article class="dsp-node" data-node="n1" data-node-type="strangeAttractor">${rowsHtml}</article>`);
  await page.addScriptTag({ content: `var nodeGraphModuleDefinitions = { strangeAttractor: ${JSON.stringify(def)} };
    function normalizeNodeGraphPatchParameter(type, key, value) { return value; }
    function syncNodeSliderReadout(slider) { const r = slider.closest("label").querySelector(".node-slider-readout"); r.textContent = (slider.closest("label").dataset.paramLabel || "") + "=" + slider.dataset.domainValue; }
    ${injected}` });
  const result = await page.evaluate((keys) => {
    const el = document.querySelector("article");
    const algo = document.getElementById("node-n1-algorithm");
    const out = {};
    for (const [index, key] of [[0, "lorenz"], [15, "thomas"], [17, "chua"], [12, "liuChen"]]) {
      algo.dataset.domainValue = String(index); algo.value = String(index);
      const patchNode = { id: "n1", type: "strangeAttractor", params: { algorithm: key } };
      nodeGraphApplyChoiceParamPresets("n1", patchNode, "algorithm");
      nodeGraphSyncInactiveParamRows(el);
      nodeGraphSyncChoiceParamLabels(el);
      out[key] = {
        params: patchNode.params,
        labels: ["coefA", "coefB", "coefC", "coefD", "coefE", "coefF", "coefG"].map((c) => document.querySelector(`[data-param="${c}"] .node-parameter-control`).dataset.paramLabel),
        inactive: ["coefA", "coefB", "coefC", "coefD", "coefE", "coefF", "coefG"].filter((c) => document.querySelector(`.node-parameter-row[data-param="${c}"]`).classList.contains("node-face-param-inactive")),
        readoutA: document.querySelector('[data-param="coefA"] .node-slider-readout').textContent,
      };
    }
    return out;
  }, keys);
  assert.deepEqual(result.lorenz.labels, ["\u03C3", "\u03C1", "\u03B2", "D", "E", "F", "G"]);
  assert.deepEqual(result.lorenz.inactive, ["coefD", "coefE", "coefF", "coefG"]);
  assert.equal(result.lorenz.params.coefB, 28);
  assert.deepEqual(result.thomas.labels, ["b", "B", "C", "D", "E", "F", "G"]);
  assert.deepEqual(result.thomas.inactive, ["coefB", "coefC", "coefD", "coefE", "coefF", "coefG"]);
  assert.equal(result.thomas.params.coefA, 0.208186);
  assert.equal(result.thomas.readoutA, "b=0.208186");
  assert.deepEqual(result.chua.labels, ["\u03B1", "\u03B2", "m0", "m1", "E", "F", "G"]);
  assert.deepEqual([result.chua.params.coefA, result.chua.params.coefB, result.chua.params.coefC, result.chua.params.coefD], [15.6, 28, -1.143, -0.714]);
  assert.deepEqual(result.liuChen.inactive, []);
  assert.equal(result.liuChen.params.coefG, -1);
  console.log(JSON.stringify({ ok: true, face: Object.fromEntries(Object.entries(result).map(([k, v]) => [k, { labels: v.labels.join(" "), inactive: v.inactive.join(" ") }])) }));
} finally {
  await browser.close();
}
