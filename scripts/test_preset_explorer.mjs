// B2 Preset Explorer: list/search/confirm helpers, save-named endpoint, and a headless page check.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FORBIDDEN = new Set([8765, 8766, 8080, 8090, 8081, 8082, 8084]);
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const context = { console, URLSearchParams, location: { hostname: "127.0.0.1", protocol: "http:" } };
vm.createContext(context);
vm.runInContext(read("public/node-graph-preset-store.js"), context, { filename: "node-graph-preset-store.js" });
vm.runInContext(read("public/node-graph-presets-page.js"), context, { filename: "node-graph-presets-page.js" });

const factory = [
  { slug: "init", name: "Init", author: "Argi" },
  { slug: "foley/callnow", name: "Call Now", folder: "foley", author: "Studio", variations: ["Dark"] },
  { slug: "acoustic/kick", name: "Kick", folder: "acoustic" },
];
const user = [
  { filename: "Untitled 1.json", name: "Untitled 1" },
  { filename: "Zebra.json", name: "Zebra" },
];
const items = Array.from(context.nodeGraphPresetExplorerBuildItems(factory, user));
assert.deepEqual(items.map((row) => row.name), ["acoustic", "foley", "Init", "Untitled 1", "Zebra"]);
assert.equal(items[0].type, "folder");
assert.equal(items.find((row) => row.name === "Untitled 1").source, "user");

const onlyUser = Array.from(context.nodeGraphPresetExplorerFilterItems(items, "", "user"));
assert.deepEqual(onlyUser.map((row) => row.name), ["Untitled 1", "Zebra"]);
const onlyFactory = Array.from(context.nodeGraphPresetExplorerFilterItems(items, "", "factory"));
assert.ok(onlyFactory.every((row) => row.source === "factory"));
const searchFoley = Array.from(context.nodeGraphPresetExplorerFilterItems(items, "foley", "both"));
assert.deepEqual(searchFoley.map((row) => row.name), ["foley"]);
assert.equal(Array.from(searchFoley[0].children).length, 1);
const searchKick = Array.from(context.nodeGraphPresetExplorerFilterItems(items, "kick", "both"));
assert.equal(searchKick[0].name, "acoustic");
assert.deepEqual(Array.from(searchKick[0].children).map((row) => row.name), ["Kick"]);

assert.equal(context.nodeGraphPresetExplorerIsLoadOnly({ hostname: "soundemote.io", protocol: "https:", apiOk: true }), true);
assert.equal(context.nodeGraphPresetExplorerIsLoadOnly({ hostname: "example.com", protocol: "https:", apiOk: false }), true);
assert.equal(context.nodeGraphPresetExplorerIsLoadOnly({ hostname: "127.0.0.1", protocol: "http:", apiOk: true }), false);
assert.equal(context.nodeGraphPresetExplorerIsLoadOnly({ hostname: "", protocol: "file:", apiOk: true }), true);

const labels = context.nodeGraphPresetExplorerButtonState({
  selected: { type: "preset", source: "factory" },
  confirm: null,
  loadOnly: false,
  hasParent: true,
});
assert.equal(labels.labels.savePreset, "Save as user preset");
assert.equal(labels.removeEnabled, false);
assert.equal(labels.renameEnabled, false);
assert.equal(labels.loadEnabled, true);
const loadOnly = context.nodeGraphPresetExplorerButtonState({
  selected: { type: "preset", source: "user" },
  confirm: { type: "load", id: "user:x" },
  loadOnly: true,
  hasParent: true,
});
assert.equal(loadOnly.labels.load, "Confirm Load");
assert.equal(loadOnly.savePresetEnabled, false);
assert.equal(loadOnly.removeEnabled, false);
const overwrite = context.nodeGraphPresetExplorerButtonState({
  selected: { type: "preset", source: "user" },
  confirm: { type: "overwrite-preset", id: "user:x" },
  loadOnly: false,
  hasParent: true,
});
assert.equal(overwrite.labels.savePreset, "Confirm Overwrite");
console.log("ok  explorer helpers");

const canBind = (port) => {
  const sock = net.createServer();
  return new Promise((resolve) => {
    sock.once("error", () => resolve(false));
    sock.listen(port, "127.0.0.1", () => sock.close(() => resolve(true)));
  });
};
const pickPort = async () => {
  if (!FORBIDDEN.has(9321) && await canBind(9321)) return 9321;
  const port = await new Promise((res, rej) => {
    const s = net.createServer();
    s.unref();
    s.on("error", rej);
    s.listen(0, "127.0.0.1", () => { const { port: p } = s.address(); s.close(() => res(p)); });
  });
  if (FORBIDDEN.has(port)) throw new Error(`landed on reserved port ${port}`);
  return port;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "preset-explorer-b2-"));
const saved = path.join(tmp, "saved-patches");
fs.mkdirSync(saved, { recursive: true });
const port = await pickPort();
const env = { ...process.env, SOEMDSP_SAVED_PATCHES: saved };
const server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--host", "127.0.0.1", "--port", String(port)], { cwd: root, env, stdio: "ignore" });
const baseUrl = `http://127.0.0.1:${port}`;
try {
  let up = false;
  for (let i = 0; i < 80; i += 1) {
    if (server.exitCode != null) throw new Error(`server exited ${server.exitCode}`);
    try { if ((await fetch(baseUrl)).ok) { up = true; break; } } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!up) throw new Error("server did not start");

  const patch = { format: { kind: "soemdsp-sandbox-node-patch", version: 1 }, nodes: [], info: { name: "Demo" } };
  let response = await fetch(`${baseUrl}/api/patches/save-named?name=Demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  let data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.filename, "Demo.json");
  assert.ok(fs.existsSync(path.join(saved, "Demo.json")));
  response = await fetch(`${baseUrl}/api/patches/save-named?name=Demo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  data = await response.json();
  assert.equal(response.status, 409);
  assert.equal(data.ok, false);
  console.log(`ok  save-named on port ${port}`);

  const loadPlaywright = () => {
    const candidates = [
      path.join(root, "package.json"),
      path.join(root, "..", "soemdsp-sandbox", "package.json"),
    ];
    let last;
    for (const pkg of candidates) {
      try { return createRequire(pkg)("playwright"); } catch (error) { last = error; }
    }
    throw last || new Error("playwright not found");
  };
  let chromium;
  try { ({ chromium } = await import("playwright")); } catch { ({ chromium } = loadPlaywright()); }
  const browser = await chromium.launch({ headless: true, channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${baseUrl}/?mode=circuitbuilder&v=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 180000 });
    const result = await page.evaluate(async () => {
      openNodeGraphUnifiedWindowPage("presets");
      await new Promise((r) => setTimeout(r, 80));
      const panel = document.getElementById("nodePresetsPage");
      const nav = document.querySelector('[data-unified-page="presets"]');
      const titles = document.querySelectorAll("#nodePresetsPageBody [title]").length;
      const pointers = [...document.querySelectorAll("#nodePresetsPageBody *")].filter((el) => getComputedStyle(el).cursor === "pointer").length;
      return {
        open: panel && !panel.hidden,
        nav: Boolean(nav),
        navLabel: nav?.getAttribute("aria-label") || "",
        search: Boolean(document.getElementById("nodePresetExplorerSearch")),
        switchCount: document.querySelectorAll(".node-preset-explorer-switch button").length,
        load: document.querySelector('[data-explorer-action="load"]')?.textContent || "",
        saveHidden: document.querySelector('[data-explorer-action="save-preset"]')?.hidden === true,
        titles,
        pointers,
        loadOnly: nodeGraphPresetExplorerState.loadOnly,
      };
    });
    assert.equal(result.open, true, "presets panel should open");
    assert.equal(result.nav, true, "📄 nav button should exist");
    assert.equal(result.navLabel, "Presets");
    assert.equal(result.search, true);
    assert.equal(result.switchCount, 3);
    assert.equal(result.load, "Load");
    assert.equal(result.saveHidden, false, "localhost should not be load-only");
    assert.equal(result.titles, 0, "explorer body must not use title=");
    assert.equal(result.pointers, 0, "explorer must not use a pointer cursor");
    assert.equal(errors.length, 0, `page errors: ${errors.join("\n")}`);

    const confirm = await page.evaluate(() => {
      const state = nodeGraphPresetExplorerState;
      const items = nodeGraphPresetExplorerAllItems();
      const picked = items.find((row) => row.type === "preset") || items[0]?.children?.[0];
      if (!picked) return { skipped: true };
      state.selectedId = picked.id;
      state.confirm = null;
      renderNodeGraphPresetExplorer();
      document.querySelector('[data-explorer-action="load"]').click();
      const first = document.querySelector('[data-explorer-action="load"]').textContent;
      const firstConfirm = state.confirm?.type;
      const next = items.find((row) => row.id !== picked.id && row.type === "preset") || picked;
      state.selectedId = next.id;
      nodeGraphPresetExplorerClearConfirm();
      renderNodeGraphPresetExplorer();
      const afterSelect = document.querySelector('[data-explorer-action="load"]').textContent;
      return { first, firstConfirm, afterSelect, skipped: false };
    });
    if (!confirm.skipped) {
      assert.equal(confirm.first, "Confirm Load");
      assert.equal(confirm.firstConfirm, "load");
      assert.equal(confirm.afterSelect, "Load");
    }
    console.log("ok  explorer page");
  } finally {
    await browser.close();
  }
} finally {
  server.kill("SIGTERM");
  try { await new Promise((r) => setTimeout(r, 300)); } catch {}
  if (server.exitCode == null) server.kill("SIGKILL");
}
console.log("ok  test_preset_explorer");
