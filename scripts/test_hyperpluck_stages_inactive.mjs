#!/usr/bin/env node
// Hyperpluck Stages gets the existing FACE_INACTIVE disabled look when Shape is Window.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const faceSrc = fs.readFileSync(path.join(root, "public/node-graph-module-face.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "public/styles.css"), "utf8");
const sliderSrc = fs.readFileSync(path.join(root, "public/node-graph-slider-dragging.js"), "utf8");
const glSrc = fs.readFileSync(path.join(root, "public/node-graph-gl-graph.js"), "utf8");

const m = faceSrc.match(/const NODE_GRAPH_FACE_INACTIVE_PARAMS = Object\.freeze\(\{[\s\S]*?\n\}\);/);
assert.ok(m, "NODE_GRAPH_FACE_INACTIVE_PARAMS is present");
const table = Function(`"use strict"; return ${m[0]
  .replace("const NODE_GRAPH_FACE_INACTIVE_PARAMS = ", "")
  .replace(/Object\.freeze\(/g, "(")};`)();
const inactive = (type, param, settings) => {
  const rules = table[type]?.[param];
  if (!rules) return false;
  return rules.anyOf.some((rule) => rule.values.includes(settings[rule.when]));
};
assert.equal(inactive("hyperpluck", "darknessStages", { darknessShape: 1 }), true, "Stages inactive when Shape is Window");
assert.equal(inactive("hyperpluck", "darknessStages", { darknessShape: 0 }), false, "Stages active when Shape is Boxcar");
assert.equal(inactive("hyperpluck", "darkness", { darknessShape: 1 }), false, "Darkness stays active in Window");

assert.match(
  styles,
  /\.node-parameter-row\.node-face-param-inactive\s*\{[^}]*repeating-linear-gradient\(\s*135deg,\s*rgba\(150,\s*160,\s*180,\s*0\.22\)\s*0\s*7px,\s*transparent\s*7px\s*14px/,
  "generic rows reuse the grey 135deg inactive stripe",
);
assert.match(
  sliderSrc,
  /function syncNodeGraphParameterVisualsForNodeElement[\s\S]*?nodeGraphSyncInactiveParamRows\(nodeElement\)/,
  "inactive rows update on the shared parameter-visuals path (Shape change and patch load)",
);
assert.match(
  glSrc,
  /node-parameter-row\.node-face-param-inactive[\s\S]*?nodeGraphModuleFaceDrawOwnedStripes/,
  "GL draws the same owned stripes on inactive parameter rows",
);

const inputStart = faceSrc.indexOf("function nodeGraphModuleFaceInput");
const inputEnd = faceSrc.indexOf("/** Shown value", inputStart);
assert.ok(inputStart >= 0 && inputEnd > inputStart, "face input helpers present");
const helpersStart = faceSrc.indexOf("const NODE_GRAPH_FACE_INACTIVE_PARAMS =");
const helpersEnd = faceSrc.indexOf("function nodeGraphModuleFaceDrawGl");
assert.ok(helpersStart >= 0 && helpersEnd > helpersStart, "inactive helpers present");
const injected = `${faceSrc.slice(inputStart, inputEnd)}\n${faceSrc.slice(helpersStart, helpersEnd)}`;

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  ({ chromium } = createRequire(path.join(root, "node_modules/playwright/package.json"))("playwright"));
}

const browser = await chromium.launch({ headless: true, channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html>
<article class="dsp-node" data-node-type="hyperpluck">
  <div class="node-parameter-row" data-param="darknessShape"><input type="range" data-domain-value="0" value="0"></div>
  <div class="node-parameter-row" data-param="darknessStages"><input type="range" data-domain-value="3" value="3"></div>
</article>`);
  await page.addScriptTag({ content: injected });
  const result = await page.evaluate(() => {
    const el = document.querySelector("article");
    const stages = () => document.querySelector('.node-parameter-row[data-param="darknessStages"]')
      .classList.contains(NODE_GRAPH_FACE_INACTIVE_ROW_CLASS);
    const shape = document.querySelector('.node-parameter-row[data-param="darknessShape"] input');
    nodeGraphSyncInactiveParamRows(el);
    const boxcar = stages();
    shape.dataset.domainValue = "1";
    shape.value = "1";
    nodeGraphSyncInactiveParamRows(el);
    const windowOn = stages();
    shape.dataset.domainValue = "0";
    shape.value = "0";
    nodeGraphSyncInactiveParamRows(el);
    const boxcarAgain = stages();
    return { boxcar, windowOn, boxcarAgain, cls: NODE_GRAPH_FACE_INACTIVE_ROW_CLASS };
  });
  assert.equal(result.boxcar, false, "Stages is not disabled with Boxcar");
  assert.equal(result.windowOn, true, "Stages gets the disabled class with Window");
  assert.equal(result.boxcarAgain, false, "Stages re-enables when Shape returns to Boxcar");
  console.log(JSON.stringify({ ok: true, ...result }));
} finally {
  await browser.close();
}
