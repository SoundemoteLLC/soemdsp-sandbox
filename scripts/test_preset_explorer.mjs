// Preset Explorer first iteration (B2+B3): helpers, store endpoints, and a headless page check.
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
const PREFERRED_PORTS = [9333, 9321, 9334, 9340];
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const memoryStore = new Map();
const context = {
  console,
  URLSearchParams,
  location: { hostname: "127.0.0.1", protocol: "http:" },
  localStorage: {
    getItem: (key) => (memoryStore.has(key) ? memoryStore.get(key) : null),
    setItem: (key, value) => memoryStore.set(String(key), String(value)),
    removeItem: (key) => memoryStore.delete(String(key)),
  },
  nodeGraphMvp: { currentSavedPatchFilename: "", loadedPatchSlug: "", patch: { info: {} } },
};
vm.createContext(context);
vm.runInContext(read("public/node-graph-patch-normalizers.js"), context, { filename: "node-graph-patch-normalizers.js" });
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
const searchAuthor = Array.from(context.nodeGraphPresetExplorerFilterItems(items, "studio", "both"));
assert.equal(searchAuthor[0].name, "foley");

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
assert.equal(labels.labels.savePreset, "Overwrite");
assert.equal(labels.labels.remove, "Delete Preset");
assert.equal(labels.removeEnabled, false, "nothing mutates outside Edit");
assert.equal(labels.loadEnabled, true);
// Delete Preset moves to the trash, so in Edit it is offered for factory and user presets, never library refs or variations.
const editRemove = (selected) => context.nodeGraphPresetExplorerButtonState({ selected, confirm: null, loadOnly: false, hasParent: true, editMode: true }).removeEnabled;
assert.deepEqual([editRemove({ type: "preset", source: "factory" }), editRemove({ type: "preset", source: "user" }), editRemove({ type: "preset", source: "library" }), editRemove({ type: "variation", source: "user" })], [true, true, false, false]);
assert.equal(context.nodeGraphPresetExplorerButtonState({ selected: { type: "preset", source: "user" }, confirm: { type: "remove", id: "user:x" }, loadOnly: false, hasParent: true, editMode: true }).labels.remove, "Confirm Delete Preset");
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

assert.equal(typeof context.nodeGraphPresetExplorerThumbSvg, "undefined", "Explorer v2 does not render thumbnails");

const encoded = context.nodeGraphPresetExplorerFactoryUrls({
  type: "variation",
  folder: "foley",
  base: "callnow",
  name: "Dark Tone",
});
assert.ok(encoded[0].includes("/foley/callnow__variations/callnow__Dark%20Tone.json"));

const explorerState = () => vm.runInContext("nodeGraphPresetExplorerState", context);
explorerState().liveId = "user:Zebra.json";
context.nodeGraphMvp.currentSavedPatchFilename = "Zebra.json";
const zebra = items.find((row) => row.name === "Zebra");
const init = items.find((row) => row.name === "Init");
assert.equal(context.nodeGraphPresetExplorerNeedsLoad(zebra), false);
assert.equal(context.nodeGraphPresetExplorerNeedsLoad(init), true);
assert.equal(context.nodeGraphPresetExplorerItemMatchesLive(zebra), true);

context.nodeGraphPresetExplorerPersistSource("factory");
assert.equal(memoryStore.get("soemdsp-sandbox.presetExplorer.source"), "factory");
assert.equal(context.nodeGraphPresetExplorerStoredSource(), "factory");
context.nodeGraphPresetExplorerPersistSource("both");

context.nodeGraphPresetExplorerPersistAutoplay(false);
assert.equal(memoryStore.get("soemdsp-sandbox.presetExplorer.autoplay"), "false");
assert.equal(context.nodeGraphPresetExplorerStoredAutoplay(), false);
context.nodeGraphPresetExplorerPersistAutoplay(true);
assert.equal(memoryStore.get("soemdsp-sandbox.presetExplorer.autoplay"), "true");
assert.equal(context.nodeGraphPresetExplorerStoredAutoplay(), true);
context.nodeGraphPresetExplorerPersistAutoplay(false);
assert.equal(context.nodeGraphPresetExplorerStoredAutoplay(), false);

const attached = context.nodeGraphPresetExplorerAttachVariations(items, {
  callnow: [{ name: "Dark", source: "factory" }],
});
explorerState().openIds["folder:foley"] = true;
explorerState().openIds["factory:foley/callnow"] = true;
const visible = Array.from(context.nodeGraphPresetExplorerVisibleRows(attached));
assert.ok(!visible.some((row) => row.type === "folder"));
assert.ok(visible.some((row) => row.name === "Call Now"));
assert.ok(visible.some((row) => row.variationItems?.some((variation) => variation.name === "Dark")));
explorerState().selectedId = visible.find((row) => row.name === "Init").id;
const afterInit = context.nodeGraphPresetExplorerNeighbor(1, attached);
assert.equal(afterInit?.name, "Untitled 1");
const beforeInit = context.nodeGraphPresetExplorerNeighbor(-1, attached);
assert.equal(beforeInit?.name, "Dark");
assert.equal(beforeInit?.type, "variation");
explorerState().selectedId = visible.find((row) => row.name === "Call Now").id;
const afterCallNow = context.nodeGraphPresetExplorerNeighbor(1, attached);
assert.equal(afterCallNow?.name, "Dark");
explorerState().openIds = Object.create(null);
explorerState().selectedId = "";

console.log("ok  explorer helpers");
const canBind = (port) => {
  const sock = net.createServer();
  return new Promise((resolve) => {
    sock.once("error", () => resolve(false));
    sock.listen(port, "127.0.0.1", () => sock.close(() => resolve(true)));
  });
};
const pickPort = async () => {
  for (const port of PREFERRED_PORTS) {
    if (!FORBIDDEN.has(port) && await canBind(port)) return port;
  }
  const port = await new Promise((res, rej) => {
    const s = net.createServer();
    s.unref();
    s.on("error", rej);
    s.listen(0, "127.0.0.1", () => { const { port: p } = s.address(); s.close(() => res(p)); });
  });
  if (FORBIDDEN.has(port)) throw new Error(`landed on reserved port ${port}`);
  return port;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "preset-explorer-b3-"));
const saved = path.join(tmp, "saved-patches");
fs.mkdirSync(saved, { recursive: true });
const port = await pickPort();
const env = { ...process.env, SOEMDSP_SAVED_PATCHES: saved };
const server = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--host", "127.0.0.1", "--port", String(port)], { cwd: root, env, stdio: "ignore" });
const baseUrl = `http://127.0.0.1:${port}`;
const json = async (url, options) => {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
};
const miniPatch = (name) => ({
  format: { kind: "soemdsp-sandbox-node-patch", version: 1 },
  nodes: [],
  info: { name },
});

try {
  let up = false;
  for (let i = 0; i < 80; i += 1) {
    if (server.exitCode != null) throw new Error(`server exited ${server.exitCode}`);
    try { if ((await fetch(baseUrl)).ok) { up = true; break; } } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!up) throw new Error("server did not start");

  let response = await json(`${baseUrl}/api/patches/save-named?name=Walkthrough`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(miniPatch("Walkthrough")),
  });
  assert.equal(response.status, 200);
  assert.equal(response.data.ok, true);
  assert.equal(response.data.filename, "Walkthrough.json");
  assert.ok(fs.existsSync(path.join(saved, "Walkthrough.json")));

  response = await json(`${baseUrl}/api/patches/save-named?name=Walkthrough`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(miniPatch("Walkthrough")),
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.ok, false);

  response = await json(`${baseUrl}/api/variations/save?base=Walkthrough`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(miniPatch("Walkthrough")),
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.ok, true);
  assert.equal(response.data.name, "1");
  assert.ok(fs.existsSync(path.join(saved, "Walkthrough__variations", "Walkthrough__1.json")));

  response = await json(`${baseUrl}/api/variations/save?base=Walkthrough`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(miniPatch("Walkthrough")),
  });
  assert.equal(response.data.name, "2");

  response = await json(`${baseUrl}/api/variations/rename?base=Walkthrough&name=2&newName=Bright`, {
    method: "POST",
  });
  assert.equal(response.data.ok, true, JSON.stringify(response.data));
  assert.ok(fs.existsSync(path.join(saved, "Walkthrough__variations", "Walkthrough__Bright.json")));

  response = await json(`${baseUrl}/api/variations?base=Walkthrough`);
  assert.equal(response.data.ok, true);
  const names = (response.data.variations || []).map((row) => row.name).sort();
  assert.deepEqual(names, ["1", "Bright"]);

  response = await json(`${baseUrl}/api/variations/remove?base=Walkthrough&name=Bright`, {
    method: "POST",
  });
  assert.equal(response.data.ok, true);

  response = await json(`${baseUrl}/api/patches/rename?filename=${encodeURIComponent("Walkthrough.json")}&name=${encodeURIComponent("Walkthrough Renamed")}`, {
    method: "POST",
  });
  assert.equal(response.data.ok, true, JSON.stringify(response.data));
  assert.ok(fs.existsSync(path.join(saved, "Walkthrough Renamed.json")));
  assert.ok(fs.existsSync(path.join(saved, "Walkthrough Renamed__variations", "Walkthrough Renamed__1.json")));

  response = await json(`${baseUrl}/api/patches/remove?filename=${encodeURIComponent("Walkthrough Renamed.json")}`, {
    method: "POST",
  });
  assert.equal(response.data.ok, true);
  assert.ok(!fs.existsSync(path.join(saved, "Walkthrough Renamed.json")));
  assert.ok(!fs.existsSync(path.join(saved, "Walkthrough Renamed__variations")));

  // Delete Preset / Delete Variation never hard-delete: files move into <root>/.trash, original relative path + timestamp.
  const stamp = String.raw`\d{8}-\d{6}`;
  response = await json(`${baseUrl}/api/patches/save-named?name=Trashme`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(miniPatch("Trashme")),
  });
  assert.equal(response.data.ok, true);
  for (let i = 0; i < 2; i += 1) {
    response = await json(`${baseUrl}/api/variations/save?base=Trashme`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(miniPatch("Trashme")),
    });
    assert.equal(response.data.ok, true);
  }
  response = await json(`${baseUrl}/api/variations/trash?base=Trashme&name=2`, { method: "POST" });
  assert.equal(response.data.ok, true, JSON.stringify(response.data));
  assert.match(response.data.trash, new RegExp(String.raw`^\.trash/Trashme__variations/Trashme__2\.${stamp}\.json$`));
  assert.ok(!fs.existsSync(path.join(saved, "Trashme__variations", "Trashme__2.json")));
  assert.ok(fs.existsSync(path.join(saved, response.data.trash)));
  response = await json(`${baseUrl}/api/patches/trash?filename=Trashme.json&source=user`, { method: "POST" });
  assert.equal(response.data.ok, true, JSON.stringify(response.data));
  assert.match(response.data.trash, new RegExp(String.raw`^\.trash/Trashme\.${stamp}\.json$`));
  assert.match(response.data.variationsTrash, new RegExp(String.raw`^\.trash/Trashme__variations\.${stamp}$`));
  assert.ok(!fs.existsSync(path.join(saved, "Trashme.json")));
  assert.ok(!fs.existsSync(path.join(saved, "Trashme__variations")));
  assert.equal(JSON.parse(fs.readFileSync(path.join(saved, response.data.trash), "utf8")).info.name, "Trashme");
  assert.ok(fs.existsSync(path.join(saved, response.data.variationsTrash, "Trashme__1.json")));
  response = await json(`${baseUrl}/api/patches`);
  assert.ok(!JSON.stringify(response.data).includes("Trashme"));
  response = await json(`${baseUrl}/api/patches/trash?filename=Trashme.json&source=library`, { method: "POST" });
  assert.equal(response.status, 400);
  response = await json(`${baseUrl}/api/patches/trash?filename=..%2Fescape.json&source=user`, { method: "POST" });
  assert.equal(response.status, 400);

  // Factory originals trash inside a temp page-patches copy (a second server; never the real patches folder).
  const factoryRoot = path.join(tmp, "page-patches");
  fs.mkdirSync(path.join(factoryRoot, "drums", "kick__variations"), { recursive: true });
  fs.writeFileSync(path.join(factoryRoot, "drums", "kick.json"), JSON.stringify(miniPatch("Kick")));
  fs.writeFileSync(path.join(factoryRoot, "drums", "kick__variations", "kick__soft.json"), JSON.stringify(miniPatch("Kick")));
  const factoryPort = await pickPort();
  const factoryServer = spawn(process.platform === "win32" ? "python" : "python3", [path.join(root, "server.py"), "--host", "127.0.0.1", "--port", String(factoryPort)],
    { cwd: root, env: { ...env, SOEMDSP_PAGE_PATCHES: factoryRoot }, stdio: "ignore" });
  try {
    const factoryUrl = `http://127.0.0.1:${factoryPort}`;
    for (let i = 0; i < 80; i += 1) {
      try { if ((await fetch(factoryUrl)).ok) break; } catch { /* starting */ }
      await new Promise((r) => setTimeout(r, 100));
    }
    response = await json(`${factoryUrl}/api/patches/trash?filename=drums%2Fkick.json&source=factory`, { method: "POST" });
    assert.equal(response.data.ok, true, JSON.stringify(response.data));
    assert.match(response.data.trash, new RegExp(String.raw`^\.trash/drums/kick\.${stamp}\.json$`));
    assert.ok(!fs.existsSync(path.join(factoryRoot, "drums", "kick.json")));
    assert.ok(fs.existsSync(path.join(factoryRoot, response.data.trash)));
    assert.ok(fs.existsSync(path.join(factoryRoot, response.data.variationsTrash, "kick__soft.json")));
    response = await json(`${factoryUrl}/api/patches/catalog`);
    assert.equal(response.data.ok, true);
    assert.ok(!JSON.stringify(response.data.patches).includes("kick"), "trash stays out of the catalog");
  } finally {
    factoryServer.kill();
  }

  console.log(`ok  store endpoints on port ${port} (incl. trash: user preset + variations, variation, factory, catalog skip)`);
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
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    await page.goto(`${baseUrl}/?mode=circuitbuilder&v=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForFunction(() => document.body.dataset.nodeBootFinished === "interface-ready", null, { timeout: 180000 });

    const result = await page.evaluate(async () => {
      setNodeGraphPresetsPageOpen(true);
      const started = Date.now();
      while (nodeGraphPresetExplorerState.loading && Date.now() - started < 15000) {
        await new Promise((r) => setTimeout(r, 50));
      }
      await new Promise((r) => setTimeout(r, 50));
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
        playButtons: document.querySelectorAll(".node-preset-explorer-play").length,
        rowCount: document.querySelectorAll(".node-preset-explorer-row").length,
      };
    });
    assert.equal(result.open, true, "presets panel should open");
    assert.equal(result.nav, false, "fullscreen Explorer is not a Command Center page");
    assert.equal(result.search, true);
    assert.equal(result.switchCount, 3);
    assert.equal(result.load, "Load");
    assert.equal(result.saveHidden, false, "localhost should not be load-only");
    assert.equal(result.titles, 0, "explorer body must not use title=");
    assert.equal(result.pointers, 0, "explorer must not use a pointer cursor");
    assert.equal(result.loadOnly, false);
    assert.ok(result.playButtons > 0, "rows should have a play button");
    assert.ok(result.rowCount > 0, "the list should have rows");

    const features = await page.evaluate(async () => {
      const out = {};
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const settle = async () => {
        const started = Date.now();
        while (nodeGraphPresetExplorerState.loading && Date.now() - started < 15000) await wait(50);
        await wait(30);
      };
      const findFactoryPreset = () => {
        const all = nodeGraphPresetExplorerAllItems();
        for (const row of all) {
          if (row.type === "preset" && row.source === "factory") return row;
          if (row.type === "folder") {
            const child = (row.children || []).find((item) => item.type === "preset" && item.source === "factory");
            if (child) return child;
          }
        }
        return null;
      };

      const search = document.getElementById("nodePresetExplorerSearch");
      search.value = "init";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(20);
      out.searchNames = [...document.querySelectorAll(".node-preset-explorer-row .node-preset-explorer-name")].map((el) => el.textContent);
      out.searchClearedConfirm = nodeGraphPresetExplorerState.confirm == null;
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(20);

      const press = async (key) => {
        document.querySelector(`.node-preset-explorer-switch button[data-source="${key}"]`).click();
        await wait(20);
        return {
          source: nodeGraphPresetExplorerState.source,
          names: [...document.querySelectorAll(".node-preset-explorer-row .node-preset-explorer-source")].map((el) => el.textContent),
          stored: localStorage.getItem("soemdsp-sandbox.presetExplorer.source"),
        };
      };
      out.factory = await press("factory");
      out.user = await press("user");
      out.both = await press("both");

      const nameField = document.getElementById("nodePresetExplorerName");
      nameField.value = "Explorer Demo";
      nameField.dispatchEvent(new Event("input", { bubbles: true }));
      nodeGraphPresetExplorerState.name = "Explorer Demo";
      nodeGraphPresetExplorerState.selectedId = "";
      await nodeGraphPresetExplorerHandleAction("save-preset");
      await settle();
      out.savedPreset = nodeGraphPresetExplorerState.status;
      out.savedPresetOk = nodeGraphPresetExplorerState.statusOk;
      out.userAfterSave = (nodeGraphPresetExplorerState.user || []).map((row) => row.filename);

      const demo = nodeGraphPresetExplorerAllItems().find((row) => row.name === "Explorer Demo" && row.source === "user");
      out.demoId = demo?.id || "";
      nodeGraphPresetExplorerState.selectedId = demo?.id || "";
      nodeGraphPresetExplorerState.name = "";
      document.getElementById("nodePresetExplorerName").value = "";
      await nodeGraphPresetExplorerHandleAction("save-variation");
      await settle();
      out.savedVariation = nodeGraphPresetExplorerState.status;
      const afterVar = nodeGraphPresetExplorerAllItems();
      const demoNow = afterVar.find((row) => row.id === demo?.id) || afterVar.find((row) => row.name === "Explorer Demo");
      out.variationNames = (demoNow?.variationItems || []).map((row) => row.name);
      out.demoOpen = Boolean(nodeGraphPresetExplorerState.openIds[demoNow?.id]);
      out.itemNames = afterVar.map((row) => row.name);
      if (!demoNow) return out;

      const historyBefore = (typeof nodeGraphMvp !== "undefined" && Array.isArray(nodeGraphMvp.historySnapshots))
        ? nodeGraphMvp.historySnapshots.length
        : 0;
      const historyIndexBefore = nodeGraphMvp?.historyIndex ?? -1;
      const factoryCandidates = [];
      for (const row of nodeGraphPresetExplorerAllItems()) {
        if (row.type === "preset" && row.source === "factory") factoryCandidates.push(row);
        if (row.type === "folder") {
          for (const child of row.children || []) {
            if (child.type === "preset" && child.source === "factory") factoryCandidates.push(child);
          }
        }
      }
      const loadTarget = factoryCandidates.find((row) => nodeGraphPresetExplorerNeedsLoad(row)) || factoryCandidates[0] || demoNow;
      nodeGraphPresetExplorerState.selectedId = loadTarget.id;
      nodeGraphPresetExplorerState.confirm = null;
      renderNodeGraphPresetExplorer();
      document.querySelector('[data-explorer-action="load"]').click();
      out.confirmLoad = document.querySelector('[data-explorer-action="load"]').textContent;
      out.confirmType = nodeGraphPresetExplorerState.confirm?.type;
      document.querySelector('[data-explorer-action="load"]').click();
      {
        const started = Date.now();
        while (Date.now() - started < 15000) {
          const status = String(nodeGraphPresetExplorerState.status || "");
          if (/^Loaded /i.test(status) || /^The circuit is not ready/i.test(status) || nodeGraphPresetExplorerState.statusOk === false) break;
          await wait(50);
        }
      }
      out.loaded = nodeGraphPresetExplorerState.status;
      out.loadedName = loadTarget.name;
      out.liveId = nodeGraphPresetExplorerState.liveId;
      out.liveRow = Boolean(document.querySelector(".node-preset-explorer-row.is-live"));
      out.historyGrew = (nodeGraphMvp?.historySnapshots?.length || 0) > historyBefore
        || (nodeGraphMvp?.historyIndex ?? -1) > historyIndexBefore;
      out.loadButtonAfter = document.querySelector('[data-explorer-action="load"]').textContent;

      const factoryPreset = findFactoryPreset();
      nodeGraphPresetExplorerState.selectedId = factoryPreset?.id || "";
      nodeGraphPresetExplorerClearConfirm();
      renderNodeGraphPresetExplorer();
      out.factorySaveLabel = document.querySelector('[data-explorer-action="save-preset"]')?.textContent;
      out.factoryRemoveDisabled = document.querySelector('[data-explorer-action="remove"]')?.disabled === true;
      out.factoryRenameDisabled = document.querySelector('[data-explorer-action="rename"]')?.disabled === true;

      nodeGraphPresetExplorerState.selectedId = demoNow.id;
      nodeGraphPresetExplorerState.confirm = { type: "load", id: demoNow.id };
      renderNodeGraphPresetExplorer();
      const other = nodeGraphPresetExplorerAllItems().find((row) => row.id !== demoNow.id && row.type === "preset") || factoryPreset;
      const otherRow = document.querySelector(`.node-preset-explorer-row[data-id="${CSS.escape(other.id)}"]`);
      otherRow?.click();
      out.confirmClearedOnSelect = nodeGraphPresetExplorerState.confirm == null;
      out.loadLabelAfterSelect = document.querySelector('[data-explorer-action="load"]')?.textContent;

      const variation = (demoNow.variationItems || [])[0];
      if (variation) {
        nodeGraphPresetExplorerState.openIds[demoNow.id] = true;
        nodeGraphPresetExplorerState.selectedId = variation.id;
        nodeGraphPresetExplorerState.name = "Warm";
        document.getElementById("nodePresetExplorerName").value = "Warm";
        await nodeGraphPresetExplorerRename(variation);
        await settle();
        out.renamedVariation = nodeGraphPresetExplorerState.status;
        const renamedParent = nodeGraphPresetExplorerAllItems().find((row) => row.name === "Explorer Demo");
        out.variationNamesAfterRename = (renamedParent?.variationItems || []).map((row) => row.name);
        const warm = (renamedParent?.variationItems || []).find((row) => row.name === "Warm");
        if (warm) {
          nodeGraphPresetExplorerState.selectedId = warm.id;
          await nodeGraphPresetExplorerRemove(warm);
          await settle();
          out.removedVariation = nodeGraphPresetExplorerState.status;
        }
      }

      nodeGraphPresetExplorerState.selectedId = (nodeGraphPresetExplorerAllItems().find((row) => row.name === "Explorer Demo") || {}).id || "";
      nodeGraphPresetExplorerState.name = "Explorer Demo 2";
      document.getElementById("nodePresetExplorerName").value = "Explorer Demo 2";
      const selectedPreset = nodeGraphPresetExplorerSelected(nodeGraphPresetExplorerAllItems());
      await nodeGraphPresetExplorerRename(selectedPreset);
      await settle();
      out.renamedPreset = nodeGraphPresetExplorerState.status;
      out.userAfterRename = (nodeGraphPresetExplorerState.user || []).map((row) => row.filename);

      const renamed = nodeGraphPresetExplorerAllItems().find((row) => row.name === "Explorer Demo 2");
      if (renamed) {
        nodeGraphPresetExplorerState.selectedId = renamed.id;
        await nodeGraphPresetExplorerRemove(renamed);
        await settle();
        out.removedPreset = nodeGraphPresetExplorerState.status;
      }

      const previousLoadOnly = nodeGraphPresetExplorerState.loadOnly;
      nodeGraphPresetExplorerState.loadOnly = true;
      renderNodeGraphPresetExplorer();
      out.loadOnlySaveHidden = document.querySelector('[data-explorer-action="save-preset"]')?.hidden === true;
      out.loadOnlyRemoveHidden = document.querySelector('[data-explorer-action="remove"]')?.hidden === true;
      out.loadOnlyRenameHidden = document.querySelector('[data-explorer-action="rename"]')?.hidden === true;
      out.loadOnlyLoadVisible = document.querySelector('[data-explorer-action="load"]')?.hidden === false;
      out.loadOnlyPlayVisible = document.querySelectorAll(".node-preset-explorer-play").length > 0;
      nodeGraphPresetExplorerState.loadOnly = previousLoadOnly;
      renderNodeGraphPresetExplorer();

      const snapshotLive = () => ({
        json: typeof serializeNodeGraphPatch === "function"
          ? serializeNodeGraphPatch(nodeGraphMvp.patch, { pretty: false })
          : JSON.stringify(nodeGraphMvp.patch),
        historyLen: nodeGraphMvp.historySnapshots?.length ?? 0,
        historyIndex: nodeGraphMvp.historyIndex ?? -1,
        historyTop: nodeGraphMvp.historySnapshots?.[nodeGraphMvp.historyIndex] || "",
        selectedId: nodeGraphPresetExplorerState.selectedId,
        liveId: nodeGraphPresetExplorerState.liveId,
      });
      const sameLive = (a, b) => a.json === b.json
        && a.historyLen === b.historyLen
        && a.historyIndex === b.historyIndex
        && a.historyTop === b.historyTop
        && a.selectedId === b.selectedId
        && a.liveId === b.liveId;
      const waitUntil = async (pred, ms = 20000) => {
        const started = Date.now();
        while (Date.now() - started < ms) {
          if (pred()) return true;
          await wait(50);
        }
        return pred();
      };
      const playButtonFor = (id) => document.querySelector(`.node-preset-explorer-row[data-id="${CSS.escape(id)}"] .node-preset-explorer-play`);
      window.__liveOutputCalls = [];
      window.__commitCalls = 0;
      window.__historyCalls = 0;
      const originalPlay = window.setNodeGraphLiveOutputEnabled;
      const originalCommit = window.commitNodeGraphPatch;
      const originalHistory = window.recordNodeGraphHistory;
      window.setNodeGraphLiveOutputEnabled = async (...args) => {
        window.__liveOutputCalls.push(args[0]);
        return originalPlay?.(...args);
      };
      window.commitNodeGraphPatch = (...args) => {
        window.__commitCalls += 1;
        return originalCommit(...args);
      };
      window.recordNodeGraphHistory = (...args) => {
        window.__historyCalls += 1;
        return originalHistory?.(...args);
      };

      for (const row of nodeGraphPresetExplorerAllItems()) {
        if (row.type === "folder") nodeGraphPresetExplorerState.openIds[row.id] = true;
      }
      renderNodeGraphPresetExplorer();
      const factoryTargets = [];
      for (const row of nodeGraphPresetExplorerAllItems()) {
        if (row.type === "preset" && row.source === "factory") factoryTargets.push(row);
        if (row.type === "folder") {
          for (const child of row.children || []) {
            if (child.type === "preset" && child.source === "factory") factoryTargets.push(child);
          }
        }
      }
      const first = factoryTargets[0];
      const second = factoryTargets.find((row) => row.id !== first?.id) || factoryTargets[1] || factoryTargets[0];
      nodeGraphPresetExplorerState.confirm = { type: "load", id: first?.id };
      const selectedBeforePreview = nodeGraphPresetExplorerState.selectedId;
      renderNodeGraphPresetExplorer();
      const beforeStart = snapshotLive();
      const play1 = playButtonFor(first.id);
      out.auditionPlayFound = Boolean(play1);
      out.auditionTarget = first?.id || "";
      if (play1) play1.click();
      else await nodeGraphPresetExplorerAudition(first);
      const startedOk = await waitUntil(() => (
        nodeGraphPresetExplorerState.previewId === first.id
        && !nodeGraphPresetExplorerPreview.starting
        && (Boolean(nodeGraphPresetExplorerPreview.node) || /Previewing /i.test(nodeGraphPresetExplorerState.status) || nodeGraphPresetExplorerState.statusOk === false)
      ));
      const afterStart = snapshotLive();
      out.previewStarted = startedOk
        && nodeGraphPresetExplorerState.previewId === first.id
        && Boolean(nodeGraphPresetExplorerPreview.node || nodeGraphPresetExplorerPreview.context);
      out.previewStatusStart = nodeGraphPresetExplorerState.status;
      out.previewLiveUnchangedStart = sameLive(beforeStart, afterStart);
      out.previewJsonStartEqual = beforeStart.json === afterStart.json;
      out.previewHistoryStartEqual = beforeStart.historyLen === afterStart.historyLen
        && beforeStart.historyIndex === afterStart.historyIndex
        && beforeStart.historyTop === afterStart.historyTop;
      out.previewSelectedUnchanged = afterStart.selectedId === selectedBeforePreview;
      out.previewLiveIdUnchanged = afterStart.liveId === beforeStart.liveId;
      out.auditionConfirmCleared = nodeGraphPresetExplorerState.confirm == null;
      out.previewDidNotLoad = window.__commitCalls === 0 && window.__historyCalls === 0 && window.__liveOutputCalls.length === 0;
      out.builderStopped = !nodeGraphMvp?.live?.node && !nodeGraphMvp?.live?.outputEnabled;
      out.previewRow = Boolean(document.querySelector(`.node-preset-explorer-row[data-id="${CSS.escape(first.id)}"].is-preview`));

      const play1Again = playButtonFor(first.id);
      if (play1Again) play1Again.click();
      else await nodeGraphPresetExplorerAudition(first);
      await waitUntil(() => !nodeGraphPresetExplorerState.previewId && !nodeGraphPresetExplorerPreview.node && !nodeGraphPresetExplorerPreview.starting);
      const afterStop = snapshotLive();
      out.previewStopped = !nodeGraphPresetExplorerState.previewId && !nodeGraphPresetExplorerPreview.node;
      out.previewStatusStop = nodeGraphPresetExplorerState.status;
      out.previewLiveUnchangedStop = sameLive(beforeStart, afterStop);
      out.builderStoppedAfterPreview = !nodeGraphMvp?.live?.node && !nodeGraphMvp?.live?.outputEnabled;

      const playStart = playButtonFor(first.id);
      if (playStart) playStart.click();
      else await nodeGraphPresetExplorerAudition(first);
      await waitUntil(() => nodeGraphPresetExplorerState.previewId === first.id && !nodeGraphPresetExplorerPreview.starting);
      const play2 = playButtonFor(second.id);
      if (play2) play2.click();
      else await nodeGraphPresetExplorerAudition(second);
      await waitUntil(() => nodeGraphPresetExplorerState.previewId === second.id && !nodeGraphPresetExplorerPreview.starting);
      const afterSwap = snapshotLive();
      out.previewSwapped = nodeGraphPresetExplorerState.previewId === second.id;
      out.previewStatusSwap = nodeGraphPresetExplorerState.status;
      out.previewLiveUnchangedSwap = sameLive(beforeStart, afterSwap);
      out.previewJsonSwapEqual = beforeStart.json === afterSwap.json;

      const play2Again = playButtonFor(second.id);
      if (play2Again) play2Again.click();
      else await nodeGraphPresetExplorerAudition(second);
      await waitUntil(() => !nodeGraphPresetExplorerState.previewId && !nodeGraphPresetExplorerPreview.node);
      const afterFinal = snapshotLive();
      out.previewFinalStopped = !nodeGraphPresetExplorerState.previewId;
      out.previewLiveUnchangedFinal = sameLive(beforeStart, afterFinal);
      out.previewJsonFinalEqual = beforeStart.json === afterFinal.json;
      out.previewCommitCalls = window.__commitCalls;
      out.previewHistoryCalls = window.__historyCalls;
      out.previewLiveOutputCalls = window.__liveOutputCalls.slice();

      window.__commitCalls = 0;
      window.__historyCalls = 0;
      window.__liveOutputCalls = [];

      const samePatchAndUndo = (a, b) => a.json === b.json
        && a.historyLen === b.historyLen
        && a.historyIndex === b.historyIndex
        && a.historyTop === b.historyTop
        && a.liveId === b.liveId;
      const autoplayBtn = document.getElementById("nodePresetExplorerAutoplay");
      const upBtn = document.getElementById("nodePresetExplorerUp");
      const downBtn = document.getElementById("nodePresetExplorerDown");
      out.autoplayControls = Boolean(autoplayBtn && upBtn && downBtn);
      if (nodeGraphPresetExplorerState.autoplay === true) autoplayBtn.click();
      out.autoplayStartedOff = nodeGraphPresetExplorerState.autoplay === false;
      autoplayBtn.click();
      out.autoplayOn = nodeGraphPresetExplorerState.autoplay === true;
      out.autoplayStoredOn = localStorage.getItem("soemdsp-sandbox.presetExplorer.autoplay");

      const beforeAuto = snapshotLive();
      const rowA = playButtonFor(first.id)?.closest(".node-preset-explorer-row");
      const rowB = playButtonFor(second.id)?.closest(".node-preset-explorer-row");
      rowA.click();
      await waitUntil(() => nodeGraphPresetExplorerState.previewId === first.id && !nodeGraphPresetExplorerPreview.starting);
      out.autoplayClickA = nodeGraphPresetExplorerState.previewId === first.id
        && nodeGraphPresetExplorerState.selectedId === first.id;
      out.autoplayStatusA = nodeGraphPresetExplorerState.status;
      rowB.click();
      await waitUntil(() => nodeGraphPresetExplorerState.previewId === second.id && !nodeGraphPresetExplorerPreview.starting);
      out.autoplayClickB = nodeGraphPresetExplorerState.previewId === second.id
        && nodeGraphPresetExplorerState.selectedId === second.id;
      out.autoplayStatusB = nodeGraphPresetExplorerState.status;
      out.autoplayLiveUnchangedClicks = samePatchAndUndo(beforeAuto, snapshotLive());

      const selectedBeforeUp = nodeGraphPresetExplorerState.selectedId;
      upBtn.click();
      await waitUntil(() => nodeGraphPresetExplorerState.selectedId
        && nodeGraphPresetExplorerState.selectedId !== selectedBeforeUp
        && nodeGraphPresetExplorerState.previewId === nodeGraphPresetExplorerState.selectedId
        && !nodeGraphPresetExplorerPreview.starting);
      out.autoplayUpMoved = nodeGraphPresetExplorerState.selectedId !== selectedBeforeUp;
      out.autoplayUpPreview = nodeGraphPresetExplorerState.previewId === nodeGraphPresetExplorerState.selectedId;
      const selectedAfterUp = nodeGraphPresetExplorerState.selectedId;
      downBtn.click();
      await waitUntil(() => nodeGraphPresetExplorerState.selectedId !== selectedAfterUp
        && nodeGraphPresetExplorerState.previewId === nodeGraphPresetExplorerState.selectedId
        && !nodeGraphPresetExplorerPreview.starting);
      out.autoplayDownMoved = nodeGraphPresetExplorerState.selectedId !== selectedAfterUp;
      out.autoplayDownPreview = nodeGraphPresetExplorerState.previewId === nodeGraphPresetExplorerState.selectedId;
      out.autoplayLiveUnchangedMove = samePatchAndUndo(beforeAuto, snapshotLive());

      const folder = nodeGraphPresetExplorerAllItems().find((row) => row.type === "folder");
      const previewBeforeFolder = nodeGraphPresetExplorerState.previewId;
      if (folder) {
        const folderRow = document.querySelector(`.node-preset-explorer-row[data-id="${CSS.escape(folder.id)}"]`);
        folderRow?.click();
        await wait(80);
        out.folderDidNotAudition = nodeGraphPresetExplorerState.previewId !== folder.id;
        out.folderExpandedOrCollapsed = true;
      } else {
        out.folderDidNotAudition = true;
        out.folderExpandedOrCollapsed = false;
      }
      void previewBeforeFolder;

      autoplayBtn.click();
      out.autoplayOff = nodeGraphPresetExplorerState.autoplay === false;
      out.autoplayStoredOff = localStorage.getItem("soemdsp-sandbox.presetExplorer.autoplay");
      out.autoplayCommitCalls = window.__commitCalls;
      out.autoplayHistoryCalls = window.__historyCalls;
      out.autoplayLiveOutputCalls = window.__liveOutputCalls.slice();

      window.setNodeGraphLiveOutputEnabled = originalPlay;
      window.commitNodeGraphPatch = originalCommit;
      window.recordNodeGraphHistory = originalHistory;

      out.titles = document.querySelectorAll("#nodePresetsPageBody [title]").length;
      out.pointers = [...document.querySelectorAll("#nodePresetsPageBody *")].filter((el) => getComputedStyle(el).cursor === "pointer").length;
      return out;
    });

    assert.ok(features.searchNames.some((name) => /init/i.test(name)), `search should find Init, got ${features.searchNames}`);
    assert.equal(features.searchClearedConfirm, true);
    assert.equal(features.factory.source, "factory");
    assert.ok(features.factory.names.every((name) => name === "Folder" || name === "Factory"), JSON.stringify(features.factory.names));
    assert.equal(features.factory.stored, "factory");
    assert.equal(features.user.source, "user");
    assert.ok(features.user.names.every((name) => name === "User"), `user switch ${JSON.stringify(features.user.names)}`);
    assert.equal(features.both.source, "both");
    assert.ok(features.savedPresetOk, features.savedPreset);
    assert.ok(features.userAfterSave.includes("Explorer Demo.json"), JSON.stringify(features.userAfterSave));
    assert.match(features.savedVariation, /Saved variation 1/i);
    assert.deepEqual(features.variationNames, ["1"]);
    assert.equal(features.confirmLoad, "Confirm Load");
    assert.equal(features.confirmType, "load");
    assert.match(features.loaded, /Loaded /i, features.loaded);
    assert.equal(features.liveRow, true);
    assert.equal(features.historyGrew, true, "Load should create an undo point");
    assert.equal(features.loadButtonAfter, "Load");
    assert.equal(features.factorySaveLabel, "Save as user preset");
    assert.equal(features.factoryRemoveDisabled, true);
    assert.equal(features.factoryRenameDisabled, true);
    assert.equal(features.confirmClearedOnSelect, true);
    assert.equal(features.loadLabelAfterSelect, "Load");
    assert.match(features.renamedVariation, /Renamed to Warm/i);
    assert.deepEqual(features.variationNamesAfterRename, ["Warm"]);
    assert.match(features.removedVariation, /Removed Warm/i);
    assert.match(features.renamedPreset, /Renamed to Explorer Demo 2/i);
    assert.ok(features.userAfterRename.includes("Explorer Demo 2.json"), JSON.stringify(features.userAfterRename));
    assert.match(features.removedPreset, /Removed Explorer Demo 2/i);
    assert.equal(features.loadOnlySaveHidden, true);
    assert.equal(features.loadOnlyRemoveHidden, true);
    assert.equal(features.loadOnlyRenameHidden, true);
    assert.equal(features.loadOnlyLoadVisible, true);
    assert.equal(features.loadOnlyPlayVisible, true);
    assert.equal(features.auditionPlayFound, true, "a preview button should be visible");
    assert.equal(features.previewJsonStartEqual, true, `live JSON changed on preview start: ${features.previewStatusStart}`);
    assert.equal(features.previewHistoryStartEqual, true, "undo stack changed on preview start");
    assert.equal(features.previewLiveUnchangedStart, true, "live patch identity changed on preview start");
    assert.equal(features.previewSelectedUnchanged, true, "selection must stay put during preview");
    assert.equal(features.previewLiveIdUnchanged, true, "live mark must stay put during preview");
    assert.equal(features.previewDidNotLoad, true, "preview must not load, commit, or arm live output");
    assert.equal(features.auditionConfirmCleared, true);
    assert.equal(features.previewStarted, true, `preview did not start: ${features.previewStatusStart}`);
    assert.equal(features.previewRow, true);
    assert.match(String(features.previewStatusStart), /Previewing /i);
    assert.equal(features.previewStopped, true, `preview did not stop: ${features.previewStatusStop}`);
    assert.equal(features.previewLiveUnchangedStop, true, "live patch changed when preview stopped");
    assert.equal(features.builderStoppedAfterPreview, true, "builder must remain stopped when preview stops");
    assert.equal(features.previewSwapped, true, `preview did not swap: ${features.previewStatusSwap}`);
    assert.equal(features.previewLiveUnchangedSwap, true, "live patch changed when preview swapped");
    assert.equal(features.previewJsonSwapEqual, true, "live JSON changed when preview swapped");
    assert.equal(features.previewFinalStopped, true);
    assert.equal(features.previewLiveUnchangedFinal, true, "live patch changed after preview stop");
    assert.equal(features.previewJsonFinalEqual, true, "live JSON was not byte-identical after preview");
    assert.equal(features.previewCommitCalls, 0);
    assert.equal(features.previewHistoryCalls, 0);
    assert.deepEqual(features.previewLiveOutputCalls, []);
    assert.equal(features.autoplayControls, true, "Autoplay and up/down buttons should exist");
    assert.equal(features.autoplayStartedOff, true);
    assert.equal(features.autoplayOn, true);
    assert.equal(features.autoplayStoredOn, "true");
    assert.equal(features.autoplayClickA, true, `autoplay row click did not preview: ${features.autoplayStatusA}`);
    assert.equal(features.autoplayClickB, true, `autoplay second click did not switch preview: ${features.autoplayStatusB}`);
    assert.equal(features.autoplayLiveUnchangedClicks, true, "live patch or undo changed on autoplay clicks");
    assert.equal(features.autoplayUpMoved, true, "up did not move the selection");
    assert.equal(features.autoplayUpPreview, true, "up did not preview the new selection");
    assert.equal(features.autoplayDownMoved, true, "down did not move the selection");
    assert.equal(features.autoplayDownPreview, true, "down did not preview the new selection");
    assert.equal(features.autoplayLiveUnchangedMove, true, "live patch or undo changed on up/down");
    assert.equal(features.folderDidNotAudition, true, "folder click must not start a preview");
    assert.equal(features.autoplayOff, true);
    assert.equal(features.autoplayStoredOff, "false", "stored autoplay false must be kept as a value");
    assert.equal(features.autoplayCommitCalls, 0);
    assert.equal(features.autoplayHistoryCalls, 0);
    assert.deepEqual(features.autoplayLiveOutputCalls, []);
    assert.equal(features.titles, 0);
    assert.equal(features.pointers, 0);
    assert.equal(errors.length, 0, `page errors: ${errors.join("\n")}`);
    console.log("ok  explorer page features");
  } finally {
    await browser.close();
  }
} finally {
  server.kill("SIGTERM");
  try { await new Promise((r) => setTimeout(r, 300)); } catch {}
  if (server.exitCode == null) server.kill("SIGKILL");
}
console.log("ok  test_preset_explorer");
