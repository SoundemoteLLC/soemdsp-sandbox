// Shared boot for the DISPLAY-IO-2 browser tests and probe: server.py + headless Chrome (SwiftShader), interface ready.
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer(); server.unref(); server.on("error", reject);
  server.listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

export async function openPage({ width = 1400, height = 900, dpr = 1 } = {}) {
  let chromium;
  try { ({ chromium } = await import("playwright")); }
  catch { ({ chromium } = createRequire(path.join(root, "package.json"))("playwright")); }
  const port = await freePort();
  const server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--port", String(port)], { cwd: root, stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/?mode=circuitbuilder`;
  for (let i = 0; i < 100; i += 1) { try { if ((await fetch(url)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  const browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr })).newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e.message || e)));
  await page.goto(`${url}&v=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const startBtn = page.locator("#nodeBootStartButton");
  await startBtn.waitFor({ timeout: 20000 }).catch(() => {});
  if (await startBtn.count()) await startBtn.click().catch(() => {});
  await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready" && typeof createNodeGraphPatchNode === "function" && typeof commitNodeGraphPatch === "function", null, { timeout: 240000 });
  await page.waitForTimeout(1000);
  const close = async () => { await browser.close().catch(() => {}); server.kill(); };
  return { page, pageErrors, close };
}

/** Replace the patch: nodes [{ id, type, gx, gy, params }], edges [[from, to]] as 📺 rgba cables. */
export async function loadPatch(page, nodes, edges) {
  await page.evaluate(({ nodes, edges }) => {
    const p = cloneNodeGraphPatch(nodeGraphMvp.patch);
    p.nodes = [];
    for (const k of Object.keys(p)) if (Array.isArray(p[k]) && k !== "nodes") p[k] = [];
    for (const n of nodes) {
      const node = createNodeGraphPatchNode(n.type, { id: n.id, gx: n.gx, gy: n.gy });
      if (!node) throw new Error(`cannot create ${n.type}`);
      if (n.params) node.params = { ...(node.params || {}), ...n.params };
      p.nodes.push(node);
    }
    p.connections = edges.map(([a, b]) => ({ sourceNode: a, sourcePort: "rgba", destinationNode: b, destinationPort: "rgba", tracePoints: [] }));
    commitNodeGraphPatch(p, { autosaveWorkingPatch: false });
    if (typeof setNodeGraphZoom === "function") setNodeGraphZoom(1);
    if (typeof nodeGraphCenterViewOnModules === "function") nodeGraphCenterViewOnModules({ persist: false, help: false });
  }, { nodes, edges });
  await page.waitForTimeout(1200);
}

/** Lanes, faces and status, as plain data. */
export async function laneReport(page) {
  return page.evaluate(() => {
    const L = nodeGraphDisplayLaneState;
    const d = nodeGraphScreenFxState.display;
    return {
      on: d.on,
      active: L.active,
      status: L.status,
      preview: L.previewKey,
      stages: L.stages.map((s) => s.type),
      faces: [...d.faces].map(([e, r]) => ({ key: e.key, nodeId: r.nodeId, picture: r.picture, w: e.w, h: e.h, gen: e.gen })),
      lanes: [...L.lanes.values()].map((l) => ({ key: l.key, w: l.w, h: l.h, out: Boolean(l.out), stages: l.stages.size })),
      stats: { ...L.stats },
    };
  });
}
