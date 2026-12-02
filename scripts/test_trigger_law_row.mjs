// Command Center Trigger law row: all five options stay on one row next to the
// trigger jack glyph at the panel's default width, and the param keys/values
// stay unipolar / risingOnly / bipolar / absolute / half.
// Starts its own server.py on a free port unless SANDBOX_URL is set.
//   node scripts/test_trigger_law_row.mjs
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(os.tmpdir(), "trig-row");
const TRIGGER_GLYPH = "\u238D";
const LAWS = [
  { law: "unipolar", label: "Uni" },
  { law: "risingOnly", label: "Rise" },
  { law: "bipolar", label: "Bi" },
  { law: "absolute", label: "Abs" },
  { law: "half", label: "Half" },
];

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

let server = null;
let browser = null;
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

  await page.goto(baseUrl + "?mode=circuitbuilder&v=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 180000 });
  const startBtn = page.locator("#nodeBootStartButton");
  if (await startBtn.count()) await startBtn.click().catch(() => {});
  await page.waitForFunction(() => typeof showNodeGraphModule === "function" && document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 240000 });

  await page.evaluate(() => {
    if (typeof openNodeGraphUnifiedWindowPage === "function") {
      openNodeGraphUnifiedWindowPage("commandCenter", { force: true, position: { left: 24, top: 24 } });
    } else if (typeof openNodeGraphCommandCenter === "function") {
      openNodeGraphCommandCenter(24, 24);
    }
    const menu = document.getElementById("nodeSceneContextMenu");
    if (menu) {
      menu.style.width = "380px";
      menu.style.setProperty("--node-scene-context-width", "380px");
    }
  });
  await page.locator("#nodeSceneTriggerLawControl").waitFor({ state: "visible", timeout: 20000 });

  const layout = await page.evaluate((wantGlyph) => {
    const menu = document.getElementById("nodeSceneContextMenu");
    const row = document.getElementById("nodeSceneTriggerLawControl");
    const label = row.querySelector(".scene-context-global-smoothing-label");
    const buttons = [...row.querySelectorAll("[data-trigger-law]")];
    const rowBox = row.getBoundingClientRect();
    const labelBox = label.getBoundingClientRect();
    const menuBox = menu.getBoundingClientRect();
    return {
      menuWidth: Math.round(menuBox.width),
      rowWidth: Math.round(rowBox.width),
      rowHeight: rowBox.height,
      rowTop: rowBox.top,
      labelText: label.textContent.trim(),
      labelAria: label.getAttribute("aria-label"),
      label: { left: labelBox.left, right: labelBox.right, top: labelBox.top, bottom: labelBox.bottom, height: labelBox.height },
      buttons: buttons.map((button) => {
        const box = button.getBoundingClientRect();
        return {
          law: button.dataset.triggerLaw,
          text: button.textContent.trim(),
          pressed: button.getAttribute("aria-pressed"),
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          height: box.height,
          width: box.width,
          overflow: button.scrollWidth - button.clientWidth,
        };
      }),
      glyphCode: wantGlyph,
    };
  }, TRIGGER_GLYPH);

  assert.ok(Math.abs(layout.menuWidth - 380) <= 2, `Command Center should be at the 380px default width, got ${layout.menuWidth}`);
  assert.equal(layout.labelText, TRIGGER_GLYPH, `label should be the trigger jack glyph U+238D, got ${JSON.stringify(layout.labelText)}`);
  assert.equal(layout.labelAria, "Trigger");
  assert.equal(layout.buttons.length, 5, `expected 5 law buttons, got ${layout.buttons.length}`);
  assert.deepEqual(layout.buttons.map((b) => b.law), LAWS.map((l) => l.law), "data-trigger-law keys must stay unchanged");
  assert.deepEqual(layout.buttons.map((b) => b.text), LAWS.map((l) => l.label), "visible option labels must stay Uni Rise Bi Abs Half");

  const tops = [layout.label.top, ...layout.buttons.map((b) => b.top)];
  const bottoms = [layout.label.bottom, ...layout.buttons.map((b) => b.bottom)];
  const topSpan = Math.max(...tops) - Math.min(...tops);
  const bottomSpan = Math.max(...bottoms) - Math.min(...bottoms);
  assert.ok(topSpan <= 1.5, `all five options and the glyph must share one row (top span ${topSpan.toFixed(2)}px)`);
  assert.ok(bottomSpan <= 1.5, `all five options and the glyph must share one row (bottom span ${bottomSpan.toFixed(2)}px)`);
  assert.ok(layout.rowHeight <= 36, `row height should stay one control row, got ${layout.rowHeight}`);
  for (const button of layout.buttons) {
    assert.ok(button.left >= layout.label.right - 1, `${button.law} wrapped under the label (left ${button.left} < label right ${layout.label.right})`);
    assert.ok(button.overflow <= 1, `${button.law} text overflows its cell by ${button.overflow}px`);
  }

  const clicked = [];
  for (const item of LAWS) {
    await page.locator(`#nodeSceneTriggerLaw-${item.law}`).click();
    const state = await page.evaluate((law) => ({
      patch: nodeGraphMvp?.patch?.audio?.triggerLaw,
      pressed: [...document.querySelectorAll("#nodeSceneTriggerLawControl [data-trigger-law]")].map((button) => ({
        law: button.dataset.triggerLaw,
        pressed: button.getAttribute("aria-pressed") === "true",
      })),
    }), item.law);
    assert.equal(state.patch, item.law, `patch.audio.triggerLaw should be ${item.law}`);
    for (const button of state.pressed) {
      assert.equal(button.pressed, button.law === item.law, `${button.law} pressed=${button.pressed} after choosing ${item.law}`);
    }
    clicked.push(state.patch);
  }
  await page.locator("#nodeSceneTriggerLaw-unipolar").click();
  const restored = await page.evaluate(() => nodeGraphMvp?.patch?.audio?.triggerLaw);
  assert.equal(restored, "unipolar");
  assert.deepEqual(clicked, LAWS.map((l) => l.law));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const rowPath = path.join(OUT_DIR, "trig-row.png");
  const panelPath = path.join(OUT_DIR, "trig-row-panel.png");
  await page.locator("#nodeSceneTriggerLawControl").screenshot({ path: rowPath });
  const clip = await page.evaluate(() => {
    const menu = document.getElementById("nodeSceneContextMenu");
    const row = document.getElementById("nodeSceneTriggerLawControl");
    const menuBox = menu.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const top = Math.max(0, rowBox.top - 80);
    const bottom = Math.min(menuBox.bottom, rowBox.bottom + 80);
    return {
      x: Math.max(0, Math.floor(menuBox.left)),
      y: Math.max(0, Math.floor(top)),
      width: Math.ceil(menuBox.width),
      height: Math.ceil(bottom - top),
    };
  });
  await page.screenshot({ path: panelPath, clip });

  if (errors.length) {
    console.warn("page errors (ignored if boot-only):", errors.slice(0, 5));
  }
  console.log("trigger law row: ok");
  console.log("screenshot", rowPath);
  console.log("screenshot", panelPath);
  console.log("layout", JSON.stringify({
    menuWidth: layout.menuWidth,
    rowWidth: layout.rowWidth,
    rowHeight: Number(layout.rowHeight.toFixed(2)),
    label: layout.labelText,
    laws: layout.buttons.map((b) => `${b.law}:${Math.round(b.width)}px`),
  }));
} finally {
  if (browser) await browser.close();
  if (server) server.kill();
}
