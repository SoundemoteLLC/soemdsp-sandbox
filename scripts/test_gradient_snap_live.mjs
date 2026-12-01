// Gradient Snap in the real page (efficient native worklet). Its own server.py port (never 8765 / 8766 / 8080) unless SANDBOX_URL is set.
//   - Snap belongs to the gradient (gradient.snap, saved with patch.gradients): one Snap button in the Gradients panel card's tool row,
//     right after the rename (I-beam) button; Off by default, lit (aria-pressed) when On; the Gradient module face has no Snap control;
//   - Snap On draws the panel strip with hard edges at the stop midpoints, the panel graph and the module face stepped;
//   - live: with Snap On the engine plays only stop positions (the nearest stop), with Snap Off the plain knob value.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); });
let chromium;
try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = createRequire(path.join(root, "package.json"))("playwright")); }

let server = null;
let browser = null;
try {
  let baseUrl = process.env.SANDBOX_URL;
  if (!baseUrl) {
    const port = await freePort();
    server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--port", String(port)], { cwd: root, stdio: "ignore" });
    baseUrl = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i += 1) {
      try { if ((await fetch(baseUrl)).ok) break; } catch { /* starting */ }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(baseUrl + "?mode=circuitbuilder&v=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 180000 });
  await page.waitForTimeout(1500);

  const setup = await page.evaluate(async () => {
    let osc = nodeGraphMvp.patch.nodes.find((n) => n.type === "polyBlep");
    if (!osc) {
      // The start patch has no oscillator: add one to carry the gradient (the Gradient module free-runs either way).
      const patch = cloneNodeGraphPatch(nodeGraphMvp.patch);
      const gx = Math.max(0, ...patch.nodes.map((n) => Number(n.gx) || 0)) + 8;
      patch.nodes.push(createNodeGraphPatchNode("polyBlep", { id: "snapOsc", gx, gy: 2 }));
      commitNodeGraphPatch(patch, { record: false, status: "snap test" });
      osc = nodeGraphMvp.patch.nodes.find((n) => n.id === "snapOsc");
    }
    const meta = nodeGraphReadPatchParameterMetadata(osc, "frequency");
    const s0 = nodeGraphParamControlPosition(osc.params.frequency, meta);
    nodeGraphMvp.patch.gradients = NodeGraphGradients.normalize([{ id: "g1", name: "Steps", enabled: true, position: 0,
      origin: { [osc.id]: { frequency: s0 } }, params: [{ nodeId: osc.id, key: "frequency" }],
      stops: [{ id: "s1", pos: 0, color: "#ff0000", offsets: {} }, { id: "s2", pos: 0.4, color: "#00ff00", offsets: { [osc.id]: { frequency: 0.1 } } },
        { id: "s3", pos: 1, color: "#0000ff", offsets: { [osc.id]: { frequency: 0.2 } } }] }]);
    recordNodeGraphHistory();
    openNodeGraphUnifiedWindowPage("gradients");
    const panel = document.getElementById("nodeGradientsPage");
    panel.style.left = "10px";
    panel.style.top = "60px";
    await new Promise((r) => setTimeout(r, 150));
    const name = document.querySelector('#nodeGradientsBody [data-gradient-drag="g1"]');
    const r = name.getBoundingClientRect();
    return { osc: osc.id, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.move(setup.x, setup.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i += 1) await page.mouse.move(setup.x + i * 45, setup.y + i * 25);
  await page.mouse.up();
  await page.waitForTimeout(200);
  const id = await page.evaluate(() => nodeGraphMvp.patch.nodes.find((n) => n.type === "gradient")?.id || null);
  assert.ok(id, "a Gradient module was placed");

  // The panel: the Snap button sits right after the rename (I-beam) button, Off by default; a real click turns it On (lit) and it is
  // saved with the gradient. The module face has no Snap control.
  const where = async () => page.evaluate(() => {
    const row = document.querySelector('#nodeGradientsBody .node-gradient-card[data-gradient-id="g1"] .node-gradient-buttons');
    const kids = [...row.children];
    const snap = row.querySelector(".node-gradient-snap");
    const r = snap.getBoundingClientRect();
    return { order: kids.map((k) => k.dataset.gradientAction), afterRename: snap.previousElementSibling?.classList.contains("node-gradient-rename"),
      renameText: snap.previousElementSibling?.textContent, pressed: snap.getAttribute("aria-pressed"), title: snap.hasAttribute("title"),
      label: snap.getAttribute("aria-label"), size: [Math.round(r.width), Math.round(r.height)], renameSize: (() => { const q = snap.previousElementSibling.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; })(),
      bg: getComputedStyle(snap).backgroundColor, x: r.left + r.width / 2, y: r.top + r.height / 2,
      snap: nodeGraphMvp.patch.gradients.find((g) => g.id === "g1").snap === true };
  });
  const before = await where();
  await page.mouse.click(before.x, before.y);
  await page.waitForTimeout(150);
  const after = await where();
  const button = await page.evaluate((id) => {
    const text = serializeNodeGraphPatch(nodeGraphMvp.patch);
    const loaded = loadNodeGraphPatchFromScript(text);
    const el = nodeGraphNodeElement(id);
    const widgets = nodeGraphModuleFaceWidgets(nodeGraphModuleFaceSpecForElement(el), 200, el);
    return { saved: loaded.gradients?.find((g) => g.id === "g1")?.snap === true, savedJson: /"snap":\s*true/.test(text),
      moduleParam: "snap" in (nodeGraphPatchNode(id).params || {}), faceSnapWidgets: widgets.filter((w) => w.param === "snap").length };
  }, id);
  assert.ok(before.afterRename && before.renameText === "⌶" && before.pressed === "false" && !before.snap && !before.title,
    `Snap button right after the I-beam, Off ${JSON.stringify(before)}`);
  assert.deepEqual(before.size, before.renameSize, "same size as the I-beam button");
  assert.ok(after.pressed === "true" && after.snap && after.bg !== before.bg, `the click turns it On and lights it ${JSON.stringify(after)}`);
  assert.ok(button.saved && button.savedJson && !button.moduleParam && button.faceSnapWidgets === 0, `saved with the gradient, no module param ${JSON.stringify(button)}`);

  // Stepped: panel strip (hard edges at the midpoints), panel graph, module face.
  const face = await page.evaluate((id) => {
    nodeGraphGradientPageState.showGraphs = true;
    renderNodeGraphGradientPage();
    const card = document.querySelector('#nodeGradientsBody .node-gradient-card[data-gradient-id="g1"]');
    const strip = card.querySelector(".node-gradient-strip").style.background || "";
    const path = card.querySelector("path[data-curve-series]")?.getAttribute("d") || "";
    const xs = [...path.matchAll(/[ML] ([-\d.]+) /g)].map((m) => m[1]);
    const graphSteps = xs.filter((x, i) => i && x === xs[i - 1]).length;
    const el = document.querySelector(`.node-gradient-module-face[data-node="${CSS.escape(id)}"]`);
    const surface = el.querySelector(".node-display-face");
    const colors = new Set();
    let points = null;
    const rect = nodeGraphGlLinesRect, line = nodeGraphGlLinesPolyline;
    nodeGraphGlLinesRect = function (batch, x, y, w, h, color, ...rest) {
      if (batch?.canvas === surface && Array.isArray(color) && color[3] === 1 && h > 6) {
        const key = color.slice(0, 3).map((v) => v.toFixed(3)).join(",");
        if (key !== "1.000,1.000,1.000") colors.add(key);
      }
      return rect(batch, x, y, w, h, color, ...rest);
    };
    nodeGraphGlLinesPolyline = function (batch, pts, ...rest) { if (batch?.canvas === surface) points = Array.from(pts); return line(batch, pts, ...rest); };
    el._gradientForceDraw = true;
    drawNodeGraphGradientModuleFace(el);
    nodeGraphGlLinesRect = rect; nodeGraphGlLinesPolyline = line;
    const fx = []; for (let i = 0; i + 1 < (points || []).length; i += 2) fx.push(points[i]);
    const g = nodeGraphMvp.patch.gradients.find((x) => x.id === "g1");
    return { strip, graphSteps, graphPath: path.length, faceColors: colors.size, faceSteps: fx.filter((x, i) => i && Math.abs(x - fx[i - 1]) < 1e-9).length,
      positionOn: NodeGraphGradients.positionOf({ ...g, position: 0.33 }), positionOff: NodeGraphGradients.positionOf({ ...g, snap: false, position: 0.33 }) };
  }, id);
  assert.ok(/ 20(\.0+)?%.* 20(\.0+)?%.* 70(\.0+)?%.* 70(\.0+)?%/.test(face.strip), `panel strip hard edges at 20% / 70% ${face.strip}`);
  assert.ok(face.graphPath === 0 || face.graphSteps === 2, `panel graph stepped ${JSON.stringify(face)}`);
  assert.ok(face.faceColors === 3 && face.faceSteps === 2, `module face stepped ${JSON.stringify(face)}`);
  assert.ok(face.positionOn === 0.4 && face.positionOff === 0.33, `the playhead snaps to the nearest stop ${JSON.stringify(face)}`);

  // Live: the engine's playhead (data bus) sits on the nearest stop with Snap On, on the knob with Snap Off.
  await page.evaluate(() => setNodeGraphLiveOutputEnabled(true));
  await page.waitForFunction(() => nodeGraphMvp.live.node && nodeGraphMvp.live.usesWorklet, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const live = await page.evaluate(async (id) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const laneErrors = [];
    nodeGraphMvp.live.node.port.addEventListener("message", (e) => { const m = e.data || {}; if (m.type === "nativeGraphError") laneErrors.push(String(m.message)); });
    const slider = nodeGraphSliderForParameter(id, "playhead");
    const playAt = async (v, expect) => {
      setNodeSliderValue(slider, v, { interaction: "drag" });
      commitNodeSliderDragValue(slider);
      let got = NaN;
      for (let i = 0; i < 80; i += 1) {
        const d = nodeGraphDataBus.get(nodeGraphDataBusKey(id, "Playhead"));
        got = d && d.length ? Number(d[0]) : NaN;
        if (Math.abs(got - expect) < 1e-4) break;
        await wait(50);
      }
      return got;
    };
    const on33 = await playAt(0.33, 0.4);
    const on15 = await playAt(0.15, 0);
    const on80 = await playAt(0.8, 1);
    return { on33, on15, on80, laneErrors };
  }, id);
  assert.ok(Math.abs(live.on33 - 0.4) < 1e-4 && Math.abs(live.on15) < 1e-4 && Math.abs(live.on80 - 1) < 1e-4, `Snap On plays the nearest stop ${JSON.stringify(live)}`);
  // Snap Off with a real click on the panel button: the knob value plays again.
  const off = await where();
  await page.mouse.click(off.x, off.y);
  await page.waitForTimeout(300);
  live.off33 = await page.evaluate(async (id) => {
    const slider = nodeGraphSliderForParameter(id, "playhead");
    setNodeSliderValue(slider, 0.33, { interaction: "drag" });
    commitNodeSliderDragValue(slider);
    let got = NaN;
    for (let i = 0; i < 80; i += 1) {
      const d = nodeGraphDataBus.get(nodeGraphDataBusKey(id, "Playhead"));
      got = d && d.length ? Number(d[0]) : NaN;
      if (Math.abs(got - 0.33) < 1e-4) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    return got;
  }, id);
  live.offPressed = (await where()).pressed;
  assert.ok(Math.abs(live.off33 - 0.33) < 1e-4 && live.offPressed === "false", `Snap Off plays the knob ${JSON.stringify(live)}`);
  assert.deepEqual(live.laneErrors, [], "no engine errors");
  assert.deepEqual(errors, [], "no page errors");
  console.log(`test_gradient_snap_live: ok ${JSON.stringify({ before, after, button, face, live })}`);
} finally {
  await browser?.close();
  server?.kill();
}
