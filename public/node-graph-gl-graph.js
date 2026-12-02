// GB-1: cables and grid in one screen-space GL batch.
// Camera changes only reproject a cached polyline list. Look is approximate on purpose.

const nodeGraphGlGraphState = {
  canvas: null,
  dotsCanvas: null,
  // { rgba: number[4], xy: Float32Array, dots: {x,y,rgba,square}[] } world pixels
  wires: [],
  plates: [],
  displays: [],
  chrome: { titles: [], labels: [], jacks: [], sliders: [], keys: [], graphs: [] },
  screen: new Float32Array(0),
  // null = the workspace camera. Set only while nodeGraphGlGraphPresentTile runs this same pass
  // for a perform / layout canvas whole-module tile: { host, ids, zoom, cam, toWorld }.
  view: null,
};

// Client -> graph point for the pass being built (workspace zoom surface, or the tile's zoom-1 module).
function nodeGraphGlGraphToWorld(clientX, clientY) {
  const view = nodeGraphGlGraphState.view;
  return view ? view.toWorld(clientX, clientY) : nodeGraphClientToZoomSurfacePoint(clientX, clientY);
}

function nodeGraphGlGraphZoom() {
  const view = nodeGraphGlGraphState.view;
  if (view) return view.zoom;
  return typeof nodeGraphZoom === "function" ? nodeGraphZoom() : 1;
}

function nodeGraphGlGraphGeometry(id) {
  const view = nodeGraphGlGraphState.view;
  if (!view) return typeof nodeGraphModuleGeometryGet === "function" ? nodeGraphModuleGeometryGet(id) : null;
  if (!view.ids.has(id) || typeof nodeGraphModuleGeometryPublishFromDom !== "function") return null;
  return nodeGraphModuleGeometryPublishFromDom(id, { toSurface: view.toWorld, store: false });
}

function nodeGraphGlGraphEnsureCanvas(host, key, id, className, beforeSelector) {
  let canvas = nodeGraphGlGraphState[key];
  if (!canvas || !canvas.isConnected) {
    canvas = document.createElement("canvas");
    canvas.id = id;
    canvas.className = className;
    canvas.setAttribute("aria-hidden", "true");
    const before = beforeSelector ? host.querySelector(beforeSelector) : null;
    if (before) host.insertBefore(canvas, before);
    else host.append(canvas);
    nodeGraphGlGraphState[key] = canvas;
  }
  return canvas;
}

function nodeGraphGlGraphCssColor(color) {
  const hex = String(color || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
    const n = Number.parseInt(hex.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
  }
  return [0.75, 0.82, 0.9, 1];
}

function nodeGraphGlGraphParseCssColor(color, fallback) {
  const text = String(color || "").trim();
  const hex = nodeGraphGlGraphCssColor(text);
  if (/^#[0-9a-fA-F]{6}$/.test(text)) return hex;
  const rgb = text.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+)(%?))?/);
  if (rgb) {
    let alpha = 1;
    if (rgb[4] != null && rgb[4] !== "") {
      alpha = rgb[5] === "%" ? Number(rgb[4]) / 100 : Number(rgb[4]);
      if (alpha > 1) alpha /= 255;
    }
    return [
      Number(rgb[1]) / 255,
      Number(rgb[2]) / 255,
      Number(rgb[3]) / 255,
      Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1,
    ];
  }
  // Computed styles come back as color(srgb r g b [/ a]) for colours given in modern syntax (components 0..1).
  const srgb = text.match(/^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)/);
  if (srgb) {
    let alpha = 1;
    if (srgb[4] != null && srgb[4] !== "") alpha = srgb[5] === "%" ? Number(srgb[4]) / 100 : Number(srgb[4]);
    return [
      Math.max(0, Math.min(1, Number(srgb[1]))),
      Math.max(0, Math.min(1, Number(srgb[2]))),
      Math.max(0, Math.min(1, Number(srgb[3]))),
      Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1,
    ];
  }
  return fallback;
}

function nodeGraphGlGraphPortConnected(moduleEl, port) {
  const name = String(port || "");
  if (moduleEl && name && typeof CSS !== "undefined" && CSS.escape) {
    const esc = CSS.escape(name);
    const el = moduleEl.querySelector(
      `.node-port[data-port="${esc}"], .node-param-port[data-port="${esc}"]`,
    );
    return Boolean(el?.classList.contains("connected-port"));
  }
  return false;
}

function nodeGraphGlGraphPortBrightness(moduleEl, port) {
  const connected = nodeGraphGlGraphPortConnected(moduleEl, port);
  const raw = getComputedStyle(moduleEl || document.documentElement).getPropertyValue(
    connected ? "--node-port-used-brightness" : "--node-port-unused-brightness",
  );
  let amount = Number.parseFloat(raw);
  if (!Number.isFinite(amount)) return connected ? 0.85 : 0.68;
  if (String(raw).includes("%") || amount > 1) amount /= 100;
  return Math.max(0, Math.min(1, amount));
}

// Layout pixels inside the module, before the camera transform. Same space as
// the plate box, so the display and the stroke share one pixel grid.
function nodeGraphGlGraphLayoutBox(el, moduleEl) {
  if (typeof nodeGraphModuleLayoutBox === "function") {
    const laid = nodeGraphModuleLayoutBox(el, moduleEl);
    if (!laid || !(laid.w > 1) || !(laid.h > 1)) return null;
    return laid;
  }
  return null;
}

/* inserted by incremental-plates patch — start */
const NODE_GRAPH_GL_MESH_MAX_FLOATS = 8 * 1024 * 1024;

function nodeGraphGlGraphPlateIdList(options) {
  if (options == null) return null;
  if (typeof options === "string") return [options];
  if (Array.isArray(options)) return options.map((id) => String(id || "")).filter(Boolean);
  if (typeof options !== "object") return null;
  if (!Object.prototype.hasOwnProperty.call(options, "ids")) return null;
  const raw = options.ids;
  if (raw == null) return [];
  if (typeof raw === "string") return raw ? [raw] : [];
  if (Array.isArray(raw) || raw instanceof Set) {
    const out = [];
    raw.forEach((id) => {
      const s = String(id || "");
      if (s) out.push(s);
    });
    return out;
  }
  const s = String(raw || "");
  return s ? [s] : [];
}

function nodeGraphGlGraphFallbackPlateBox(id, geo) {
  const box = geo?.box;
  if (box && box.w > 1 && box.h > 1) return box;
  const plates = nodeGraphGlGraphState.plates || [];
  for (let i = 0; i < plates.length; i += 1) {
    if (plates[i].id === id && plates[i].w > 1 && plates[i].h > 1) {
      return { x: plates[i].x, y: plates[i].y, w: plates[i].w, h: plates[i].h };
    }
  }
  const cache = typeof nodeGraphGlGraphChromeCache !== "undefined" ? nodeGraphGlGraphChromeCache.get(id) : null;
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
  const x = Number(cache?.ox);
  const y = Number(cache?.oy);
  const w = Number(el?._viewportCullW);
  const h = Number(el?._viewportCullH);
  if (Number.isFinite(x) && Number.isFinite(y) && w > 1 && h > 1) return { x, y, w, h };
  return null;
}

function nodeGraphGlGraphCollectPlateAndDisplays(node) {
  const id = String(node?.id || "");
  if (!id) return null;
  const geo = nodeGraphGlGraphGeometry(id);
  const box = nodeGraphGlGraphFallbackPlateBox(id, geo);
  if (!box || !(box.w > 1) || !(box.h > 1)) return null;
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
  // hidden / viewport-asleep (display:none) still has a cached box; keep the plate.
  if (!el || !el.isConnected || el.classList.contains("removed")) return null;
  if (el.getAttribute("data-hide-module-frame") === "1") return null;
  const textBody = el.querySelector(":scope > .node-text-box-body");
  const style = getComputedStyle(el);
  let fill = nodeGraphGlGraphParseCssColor(
    style.getPropertyValue("--node-module-fill"),
    [0.09, 0.1, 0.12, 1],
  );
  let onTop = false;
  if (textBody) {
    const layout = typeof normalizeNodeGraphTextBoxLayout === "function"
      ? normalizeNodeGraphTextBoxLayout(node?.layout)
      : node?.layout || {};
    onTop = layout.showOnTop === true;
    const bg = nodeGraphGlGraphParseCssColor(
      style.getPropertyValue("--node-text-box-bg-color") || layout.backgroundColor,
      [0.008, 0.016, 0.027, 1],
    );
    const alpha = Number.isFinite(Number(layout.backgroundAlpha))
      ? Math.max(0, Math.min(1, Number(layout.backgroundAlpha)))
      : Number.parseFloat(style.getPropertyValue("--node-text-box-bg-alpha")) || 0.78;
    fill = [bg[0], bg[1], bg[2], alpha];
  }
  const plate = {
    id,
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    fill,
    selected: el.classList.contains("selected"),
    textBox: Boolean(textBody),
    onTop,
  };
  const displays = [];
  if (!el.classList.contains("oscilloscope-hidden") && !el.classList.contains("face-track-omitted")) {
    const canvases = el.querySelectorAll(NODE_GRAPH_DISPLAY_FACE_SELECTOR);
    for (let c = 0; c < canvases.length; c += 1) {
      const face = canvases[c];
      const page = face.closest("[data-music-player-page]");
      if (page?.hidden || face.closest("[hidden]")) continue;
      if (face.classList.contains("node-round-shape-canvas")) continue;
      const laid = nodeGraphGlGraphLayoutBox(face, el);
      if (!laid) continue;
      if ((!(face.width > 1) || !(face.height > 1)) && typeof nodeGraphDisplayCanvasSizeCss === "function") {
        nodeGraphDisplayCanvasSizeCss(face, laid.w, laid.h);
      }
      displays.push({
        canvas: face,
        id,
        x: box.x + laid.x,
        y: box.y + laid.y,
        w: laid.w,
        h: laid.h,
        output: String(node?.type || "") === "output",
      });
    }
  }
  return { plate, displays };
}

/**
 * Rebuild plate, display-canvas and chrome records.
 * No-arg / no `ids`: full rebuild (identical to the previous no-arg behaviour).
 * `{ ids }` (or `nodeGraphGlGraphAddPlates(ids)`): rebuild only those modules and
 * patch the cached mesh in place when that is safe. Falls back to a full rebuild
 * if an id is unknown, the mesh cannot be patched, unrequested overlap groups
 * would merge or split, a requested plate is an on-top text box, the tile/view
 * path is active, or a buffer would exceed NODE_GRAPH_GL_MESH_MAX_FLOATS.
 * Heatmap lights for newly added plates wait until the next full present.
 */
function nodeGraphGlGraphRebuildPlates(options) {
  const ids = nodeGraphGlGraphPlateIdList(options);
  if (ids) {
    if (!ids.length) return;
    if (nodeGraphGlGraphRebuildPlatesIncremental(ids)) return;
    // Incremental failed. A full rebuild invalidates the cached GPU mesh
    // (~200-300ms present). Callers that really need a complete recapture
    // pass no ids, or forceFull: true (load / commit capture).
    if (!options || options.forceFull !== true) return;
  }
  nodeGraphGlGraphRebuildPlatesFull();
}

function nodeGraphGlGraphAddPlates(ids) {
  nodeGraphGlGraphRebuildPlates({ ids });
}

function nodeGraphGlGraphRebuildPlatesFull() {
  const plates = [];
  const displays = [];
  const nodes = nodeGraphModuleStackNodes(nodeGraphMvp?.patch);
  for (let i = 0; i < nodes.length; i += 1) {
    const rec = nodeGraphGlGraphCollectPlateAndDisplays(nodes[i]);
    if (!rec) continue;
    plates.push(rec.plate);
    for (let d = 0; d < rec.displays.length; d += 1) displays.push(rec.displays[d]);
  }
  nodeGraphGlGraphState.plates = plates;
  nodeGraphGlGraphState.displays = displays;
  nodeGraphGlGraphState.stack = nodeGraphGlGraphStackGroups(plates, displays);
  nodeGraphGlGraphRebuildChrome();
  // Records changed; the cached GPU mesh is stale. Camera-only Present
  // replays only when gen matches, so drop it here and rebuild once.
  nodeGraphGlGraphInvalidateMesh("rebuild-plates-full");
}

function nodeGraphGlGraphMeshPlateIds() {
  const ids = new Set();
  const layers = nodeGraphGlGraphState.mesh?.plateGroupLayers || [];
  for (let i = 0; i < layers.length; i += 1) {
    const list = layers[i]?.ids || [];
    for (let j = 0; j < list.length; j += 1) ids.add(list[j]);
  }
  return ids;
}

function nodeGraphGlGraphEnsureRecordedPlatesInMesh() {
  const state = nodeGraphGlGraphState;
  const nodes = nodeGraphModuleStackNodes(nodeGraphMvp?.patch);
  const plated = new Set((state.plates || []).map((p) => p.id));
  const missingIds = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const id = String(nodes[i]?.id || "");
    if (!id || plated.has(id)) continue;
    const geo = nodeGraphGlGraphGeometry(id);
    const box = nodeGraphGlGraphFallbackPlateBox(id, geo);
    // Patch nodes with no box cannot be plated; do not take that as a reason
    // to RebuildPlatesFull, which invalidates the mesh and forces a full
    // present on every camera frame (the 200-300ms wheel zoom-out cost).
    if (box && box.w > 1 && box.h > 1) missingIds.push(id);
  }
  if ((!Array.isArray(state.plates) || !state.plates.length) && nodes.length) {
    nodeGraphGlGraphRebuildPlatesFull();
    return false;
  }
  if (missingIds.length) {
    if (!nodeGraphGlGraphRebuildPlatesIncremental(missingIds)) {
      // Keep a valid mesh so the camera path can still replay it.
      return Boolean(state.mesh && state.mesh.gen === state.gen);
    }
  }
  const mesh = state.mesh;
  if (!mesh || mesh.gen !== state.gen) return false;
  const meshed = nodeGraphGlGraphMeshPlateIds();
  const unmeshedIds = [];
  for (let i = 0; i < (state.plates || []).length; i += 1) {
    const id = state.plates[i].id;
    if (id && !meshed.has(String(id))) unmeshedIds.push(id);
  }
  if (!unmeshedIds.length) return true;
  if (!nodeGraphGlGraphRebuildPlatesIncremental(unmeshedIds)) {
    return Boolean(state.mesh && state.mesh.gen === state.gen);
  }
  return true;
}

function nodeGraphGlGraphNotePresent(path, extra = {}) {
  const state = nodeGraphGlGraphState;
  const mesh = state.mesh;
  let meshIds = 0;
  const layers = mesh?.plateGroupLayers || [];
  for (let i = 0; i < layers.length; i += 1) meshIds += (layers[i]?.ids || []).length;
  let fail = "";
  if (path === "replay" && extra.ok === false) {
    if (!mesh) fail = "no-mesh";
    else if (mesh.gen !== state.gen) fail = "gen-mismatch";
    else if (state.view) fail = "view-pass";
    else if (!state.canvas) fail = "no-canvas";
    else if (mesh.w !== state.canvas.width || mesh.h !== state.canvas.height) fail = "canvas-size";
    else fail = "replay-false";
  }
  const counts = state.presentCounts || (state.presentCounts = {
    replay: 0, replayFail: 0, full: 0, fails: {}, replayFailDuringCamera: 0, fullDuringCamera: 0,
  });
  const cam = typeof nodeGraphViewCamera === "object" ? nodeGraphViewCamera : null;
  const duringCamera = Boolean(
    (typeof nodeGraphViewTextQualitySettled === "function" && !nodeGraphViewTextQualitySettled())
    || (typeof nodeGraphMvp === "object" && (nodeGraphMvp?.workspacePanning
      || nodeGraphMvp?.smoothZoomDragging
      || nodeGraphMvp?.workspacePinchZooming))
    || cam?.dirty
  );
  if (path === "replay" && extra.ok !== false) counts.replay += 1;
  else if (path === "replay") {
    counts.replayFail += 1;
    counts.fails[fail || "replay-false"] = (counts.fails[fail || "replay-false"] || 0) + 1;
    if (duringCamera) counts.replayFailDuringCamera += 1;
  } else {
    counts.full += 1;
    if (duringCamera) counts.fullDuringCamera += 1;
  }
  state.lastPresent = {
    t: (typeof performance !== "undefined" && performance.now) ? +performance.now().toFixed(1) : Date.now(),
    path,
    ok: extra.ok !== false,
    fail,
    counts,
    gesturing: Boolean(extra.gesturing),
    canvasW: extra.canvasW || state.canvas?.width || 0,
    canvasH: extra.canvasH || state.canvas?.height || 0,
    meshW: mesh?.w || 0,
    meshH: mesh?.h || 0,
    meshGen: mesh?.gen || 0,
    gen: state.gen || 0,
    plates: (state.plates || []).length,
    meshIds,
  };
}

function nodeGraphGlGraphInvalidateMesh(reason) {
  const state = nodeGraphGlGraphState;
  const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  const cam = typeof nodeGraphViewCamera === "object" ? nodeGraphViewCamera : null;
  const duringCamera = Boolean(
    (typeof nodeGraphViewTextQualitySettled === "function" && !nodeGraphViewTextQualitySettled())
    || (typeof nodeGraphMvp === "object" && (nodeGraphMvp?.workspacePanning
      || nodeGraphMvp?.smoothZoomDragging
      || nodeGraphMvp?.workspacePinchZooming))
    || cam?.dirty
  );
  const why = String(reason || "unspecified");
  const rec = { t: +now.toFixed(1), reason: why, duringCamera };
  state.lastInvalidate = rec;
  const log = state.invalidateLog || (state.invalidateLog = []);
  log.push(rec);
  if (log.length > 120) log.shift();
  const counts = state.invalidateCounts || (state.invalidateCounts = {});
  counts[why] = (counts[why] || 0) + 1;
  if (duringCamera) counts.duringCamera = (counts.duringCamera || 0) + 1;
  else counts.duringIdle = (counts.duringIdle || 0) + 1;
  state.mesh = null;
}

function nodeGraphGlGraphMeshOverCapacity(batch) {
  if (!batch) return true;
  const cap = NODE_GRAPH_GL_MESH_MAX_FLOATS;
  const sizeOf = (part) => (part?.data?.length || 0)
    + (part?.tdata?.length || 0)
    + (part?.over?.length || 0)
    + (part?.gdata?.length || 0);
  let sum = sizeOf(batch);
  if (sum > cap) return true;
  const layers = batch.layers || [];
  for (let i = 0; i < layers.length; i += 1) {
    sum += sizeOf(layers[i]);
    if (sum > cap) return true;
  }
  return false;
}

function nodeGraphGlGraphRebuildPlatesIncremental(ids) {
  if (nodeGraphGlGraphState.view) return false;
  const nodes = nodeGraphModuleStackNodes(nodeGraphMvp?.patch);
  const known = new Set();
  const byId = new Map();
  for (let i = 0; i < nodes.length; i += 1) {
    const id = String(nodes[i]?.id || "");
    if (!id) continue;
    known.add(id);
    byId.set(id, nodes[i]);
  }
  const wanted = [];
  const seen = new Set();
  for (let i = 0; i < ids.length; i += 1) {
    const id = String(ids[i] || "");
    if (!id || seen.has(id)) continue;
    if (!known.has(id)) return false;
    seen.add(id);
    wanted.push(id);
  }
  if (!wanted.length) return true;
  const wantSet = new Set(wanted);
  const state = nodeGraphGlGraphState;
  if (!Array.isArray(state.plates) || !state.chrome?.byId) return false;

  const keptPlates = [];
  for (let i = 0; i < state.plates.length; i += 1) {
    if (!wantSet.has(state.plates[i].id)) keptPlates.push(state.plates[i]);
  }
  const keptDisplays = [];
  for (let i = 0; i < (state.displays || []).length; i += 1) {
    if (!wantSet.has(state.displays[i].id)) keptDisplays.push(state.displays[i]);
  }
  const added = [];
  for (let i = 0; i < wanted.length; i += 1) {
    const rec = nodeGraphGlGraphCollectPlateAndDisplays(byId.get(wanted[i]));
    if (!rec) continue;
    added.push(rec);
  }
  const order = new Map();
  for (let i = 0; i < nodes.length; i += 1) {
    const id = String(nodes[i]?.id || "");
    if (id) order.set(id, i);
  }
  const plates = keptPlates.concat(added.map((rec) => rec.plate));
  const displays = keptDisplays.concat(added.flatMap((rec) => rec.displays));
  plates.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  displays.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  const stack = nodeGraphGlGraphStackGroups(plates, displays);
  if (!nodeGraphGlGraphMergeChromeForIds(wantSet, byId, nodes)) return false;

  const prevGroups = (state.mesh?.plateGroupLayers || []).map((g) => g.ids.slice());
  const canPatch = nodeGraphGlGraphCanPatchPlateMesh(prevGroups, stack.groups, wantSet, added);
  state.plates = plates;
  state.displays = displays;
  state.stack = stack;
  if (!canPatch) {
    nodeGraphGlGraphInvalidateMesh("incremental-cannot-patch");
    return false;
  }
  if (!nodeGraphGlGraphPatchPlateMesh(stack.groups, wantSet)) {
    nodeGraphGlGraphInvalidateMesh("incremental-patch-failed");
    return false;
  }
  return true;
}

function nodeGraphGlGraphCanPatchPlateMesh(prevIds, newGroups, wantSet, added) {
  const mesh = nodeGraphGlGraphState.mesh;
  const canvas = nodeGraphGlGraphState.canvas;
  if (!mesh || mesh.gen !== nodeGraphGlGraphState.gen || !mesh.cam) return false;
  if (!canvas || mesh.w !== canvas.width || mesh.h !== canvas.height) return false;
  if (!mesh.batches?.[0]?.keepMesh || !Array.isArray(mesh.plateGroupLayers)) return false;
  if (mesh.plateGroupLayers.length === 0 && (mesh.batches[0].layers || []).length > 0) return false;
  if (added.some((rec) => rec.plate.onTop)) return false;
  if ((nodeGraphGlGraphState.plates || []).some((p) => wantSet.has(p.id) && p.onTop)) return false;
  const sameIds = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);
  // Unrequested plates must stay in the same stack order. New plates may join a
  // non-overlapping group in the CPU stack; their layers are appended, which is
  // visually equivalent when they do not overlap. A change in unrequested order
  // (or a missing unrequested plate) is not safe.
  const prevFlat = [];
  for (let i = 0; i < prevIds.length; i += 1) {
    for (let j = 0; j < prevIds[i].length; j += 1) {
      if (!wantSet.has(prevIds[i][j])) prevFlat.push(prevIds[i][j]);
    }
  }
  const nextFlat = [];
  for (let i = 0; i < newGroups.length; i += 1) {
    const plates = newGroups[i].plates;
    for (let j = 0; j < plates.length; j += 1) {
      if (!wantSet.has(plates[j].id)) nextFlat.push(plates[j].id);
    }
  }
  return sameIds(prevFlat, nextFlat);
}

function nodeGraphGlGraphPatchPlateMesh(newGroups, wantSet) {
  const mesh = nodeGraphGlGraphState.mesh;
  const batch = mesh.batches[0];
  if (!batch || typeof nodeGraphGlLinesLayer !== "function") return false;
  const ctx = nodeGraphGlGraphIncrementalDrawCtx(mesh);
  if (!ctx || typeof nodeGraphGlGraphDrawStackGroup !== "function") return false;
  if (!batch.layers) batch.layers = [];
  const startLen = batch.layers.length;
  const meshed = new Set();
  for (let i = 0; i < mesh.plateGroupLayers.length; i += 1) {
    const ids = mesh.plateGroupLayers[i].ids;
    for (let j = 0; j < ids.length; j += 1) meshed.add(ids[j]);
  }
  const newIds = [];
  wantSet.forEach((id) => { if (!meshed.has(id)) newIds.push(id); });
  if (!newIds.length) {
    // Already in the cached mesh: keep the buffers. Chrome and geometry for
    // these ids are updated on the CPU; a mid-gesture present can replay.
    return true;
  }
  const newIdSet = new Set(newIds);
  const drawn = [];
  const atlasGen = nodeGraphGlGraphTextAtlasGen();
  try {
    ctx.pictures = (mesh.pictures || []).slice();
    batch.textPixelated = ctx.pixelated;
    for (let i = 0; i < newGroups.length; i += 1) {
      const plates = newGroups[i].plates.filter((p) => newIdSet.has(p.id));
      if (!plates.length) continue;
      const displays = (newGroups[i].displays || []).filter((d) => newIdSet.has(d.id));
      const group = { plates, displays };
      const before = batch.layers.length;
      nodeGraphGlGraphDrawStackGroup(batch, group, ctx);
      if (nodeGraphGlGraphMeshOverCapacity(batch)) throw new Error("mesh capacity");
      drawn.push({
        ids: plates.map((p) => p.id),
        layers: batch.layers.slice(before, batch.layers.length),
      });
    }
    batch.layers.length = startLen;
    // Same as RepaintMeshedPlates: the rest of the mesh would keep dead text.
    if (nodeGraphGlGraphTextAtlasGen() !== atlasGen) throw new Error("glyph atlas retired");
    const prefixStart = mesh.plateGroupLayers.length ? mesh.plateGroupLayers[0].layerStart : 0;
    const suffixEnd = mesh.plateGroupLayers.length
      ? mesh.plateGroupLayers[mesh.plateGroupLayers.length - 1].layerEnd
      : startLen;
    const prefix = batch.layers.slice(0, prefixStart);
    const mid = batch.layers.slice(prefixStart, suffixEnd);
    const suffix = batch.layers.slice(suffixEnd, startLen);
    const nextLayers = prefix.concat(mid);
    const nextRanges = mesh.plateGroupLayers.map((g) => ({
      ids: g.ids.slice(),
      layerStart: g.layerStart,
      layerEnd: g.layerEnd,
    }));
    for (let i = 0; i < drawn.length; i += 1) {
      const start = nextLayers.length;
      nextLayers.push(...drawn[i].layers);
      nextRanges.push({ ids: drawn[i].ids, layerStart: start, layerEnd: nextLayers.length });
    }
    nextLayers.push(...suffix);
    batch.layers = nextLayers;
    mesh.plateGroupLayers = nextRanges;
    mesh.pictures = ctx.pictures;
    if (ctx.inks) mesh.inks = ctx.inks;
  } catch (err) {
    batch.layers.length = startLen;
    return false;
  }
  return true;
}


function nodeGraphGlGraphNodeIdFromEl(el) {
  if (el == null) return "";
  if (typeof el === "string" || typeof el === "number") return String(el);
  return String(el.closest?.(".dsp-node")?.dataset?.node || el.dataset?.node || "");
}

function nodeGraphGlGraphNoteSliderTravel(input, travel, extras) {
  const readout = extras?.readout || input?.closest?.("label")?.querySelector?.(".node-slider-readout") || null;
  const id = nodeGraphGlGraphNodeIdFromEl(input) || nodeGraphGlGraphNodeIdFromEl(readout);
  const param = String(input?.dataset?.param || input?.name || extras?.param || "");
  if (!id && !param) return;
  const rec = {
    id,
    param,
    travel: Number(travel),
    valueText: String(extras?.valueText ?? readout?.querySelector?.(".node-slider-readout-value")?.textContent ?? ""),
  };
  if (extras && Number.isFinite(extras.handleStart)) rec.handleStart = extras.handleStart;
  if (extras && Number.isFinite(extras.handleEnd)) rec.handleEnd = extras.handleEnd;
  const map = nodeGraphGlGraphState.sliderTravel || (nodeGraphGlGraphState.sliderTravel = new Map());
  map.set(`${id}::${param}`, rec);
}

function nodeGraphGlGraphSliderTravelSnapshot(id, param) {
  const map = nodeGraphGlGraphState.sliderTravel;
  const out = [];
  if (!map) return out;
  const wantId = id != null && id !== "" ? String(id) : null;
  const wantParam = param != null && param !== "" ? String(param) : null;
  map.forEach((rec) => {
    if (wantId && rec.id !== wantId) return;
    if (wantParam && rec.param !== wantParam) return;
    out.push({ ...rec });
  });
  return out;
}

function nodeGraphGlGraphNoteValueChrome(idOrEl) {
  const id = nodeGraphGlGraphNodeIdFromEl(idOrEl);
  if (!id) return;
  const dirty = nodeGraphGlGraphState.valueChromeDirty || (nodeGraphGlGraphState.valueChromeDirty = new Set());
  dirty.add(id);
}

function nodeGraphGlGraphTakeValueChromeDirty() {
  const dirty = nodeGraphGlGraphState.valueChromeDirty;
  if (!dirty || !dirty.size) return [];
  const ids = [...dirty];
  dirty.clear();
  return ids;
}

function nodeGraphGlGraphGroupForPlateRange(ids) {
  const idList = (ids || []).map(String);
  const groups = nodeGraphGlGraphState.stack?.groups || [];
  for (let i = 0; i < groups.length; i += 1) {
    const plates = groups[i].plates || [];
    if (plates.length !== idList.length) continue;
    let same = true;
    for (let j = 0; j < plates.length; j += 1) {
      if (String(plates[j].id) !== idList[j]) { same = false; break; }
    }
    if (same) return groups[i];
  }
  const byId = new Map();
  for (const plate of (nodeGraphGlGraphState.plates || [])) byId.set(String(plate.id), plate);
  const plates = [];
  for (const id of idList) {
    const plate = byId.get(id);
    if (!plate) return null;
    plates.push(plate);
  }
  const want = new Set(idList);
  const displays = (nodeGraphGlGraphState.displays || []).filter((d) => want.has(String(d.id)));
  return { plates, displays };
}

// Redraw the plate-group layer ranges that contain any of `ids`, leaving the
// rest of the cached mesh in place. Slider fills, handles, stacked text,
// toggle captions, and seed readouts are drawn from live DOM values.
//
// options.strict (the lazy sharpen job): a stack that would draw any text with a
// fallback atlas (its exact size is not baked yet) is NOT swapped in. The
// record only queues the sizes; the old picture keeps drawing, and the job bakes
// them and records the stack again. Each piece of text then changes once, from
// the old atlas to the exact one, instead of old -> fallback -> exact.
// Returns "fallback" for that case (truthy only for non-strict callers' sake:
// check with ===), true when swapped, false when the caller must full-present.
function nodeGraphGlGraphRepaintMeshedPlates(ids, options = null) {
  const state = nodeGraphGlGraphState;
  const mesh = state.mesh;
  if (!mesh || mesh.gen !== state.gen) return false;
  const want = new Set((ids || []).map(String).filter(Boolean));
  if (!want.size) return true;
  const batch = mesh.batches?.[0];
  if (!batch?.layers || !Array.isArray(mesh.plateGroupLayers) || typeof nodeGraphGlLinesLayer !== "function") {
    return false;
  }
  const ctx = nodeGraphGlGraphIncrementalDrawCtx(mesh);
  if (!ctx || typeof nodeGraphGlGraphDrawStackGroup !== "function") return false;
  const ranges = mesh.plateGroupLayers;
  if (!ranges.length) return false;
  const prefixStart = ranges[0].layerStart;
  const suffixEnd = ranges[ranges.length - 1].layerEnd;
  const startLen = batch.layers.length;
  const prefix = batch.layers.slice(0, prefixStart);
  const suffix = batch.layers.slice(suffixEnd);
  const nextRanges = [];
  const mid = [];
  const atlasGen = nodeGraphGlGraphTextAtlasGen();
  const strict = options?.strict === true && typeof nodeGraphGlLinesTextAtlasStats === "function";
  const fallbacks0 = strict ? nodeGraphGlLinesTextAtlasStats().fallbacks : 0;
  try {
    ctx.pictures = (mesh.pictures || []).slice();
    batch.textPixelated = ctx.pixelated;
    for (let i = 0; i < ranges.length; i += 1) {
      const range = ranges[i];
      const hits = range.ids.some((id) => want.has(String(id)));
      if (!hits) {
        const start = prefix.length + mid.length;
        mid.push(...batch.layers.slice(range.layerStart, range.layerEnd));
        nextRanges.push({
          ids: range.ids.slice(),
          layerStart: start,
          layerEnd: prefix.length + mid.length,
        });
        continue;
      }
      const group = nodeGraphGlGraphGroupForPlateRange(range.ids);
      if (!group) throw new Error("missing plate group");
      const before = batch.layers.length;
      nodeGraphGlGraphDrawStackGroup(batch, group, ctx);
      if (nodeGraphGlGraphMeshOverCapacity(batch)) throw new Error("mesh capacity");
      const drawn = batch.layers.slice(before, batch.layers.length);
      batch.layers.length = before;
      const start = prefix.length + mid.length;
      mid.push(...drawn);
      nextRanges.push({
        ids: range.ids.slice(),
        layerStart: start,
        layerEnd: prefix.length + mid.length,
      });
    }
    // A retired atlas leaves the kept ranges pointing at a deleted texture:
    // let the caller fall through to a full present.
    if (nodeGraphGlGraphTextAtlasGen() !== atlasGen) throw new Error("glyph atlas retired");
    if (strict && nodeGraphGlLinesTextAtlasStats().fallbacks !== fallbacks0) {
      batch.layers.length = startLen;
      return "fallback";
    }
    batch.layers = prefix.concat(mid, suffix);
    mesh.plateGroupLayers = nextRanges;
    mesh.pictures = ctx.pictures;
    if (ctx.inks) mesh.inks = ctx.inks;
  } catch (err) {
    batch.layers.length = startLen;
    return false;
  }
  const counts = state.presentCounts || (state.presentCounts = {
    replay: 0, replayFail: 0, full: 0, fails: {}, replayFailDuringCamera: 0, fullDuringCamera: 0, valueChromeRepaint: 0,
  });
  counts.valueChromeRepaint = (counts.valueChromeRepaint || 0) + 1;
  state.lastValueChromeRepaint = { t: (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(), ids: [...want] };
  return true;
}


function nodeGraphGlGraphIncrementalDrawCtx(mesh) {
  const host = document.getElementById("nodeGraphWorkspace");
  if (!host || !nodeGraphGlGraphState.plateStyle) return null;
  const zoom = nodeGraphGlGraphZoom();
  const plateStyle = nodeGraphGlGraphState.plateStyle;
  const borderIdle = nodeGraphGlGraphParseCssColor(
    plateStyle.getPropertyValue("--node-module-idle-stroke"),
    [0.631, 0.608, 0.608, 0.9],
  );
  const borderOn = nodeGraphGlGraphParseCssColor(
    plateStyle.getPropertyValue("--node-module-selected-stroke"),
    [0.95, 0.86, 0.45, 1],
  );
  const chromeAll = nodeGraphGlGraphState.chrome;
  const ambientDark = typeof nodeGraphRoomAmbientDark === "function"
    ? Math.max(0, Math.min(1, nodeGraphRoomAmbientDark())) : 0;
  return {
    toX: (x) => x,
    toY: (y) => y,
    layoutZoom: 1,
    cssW: Math.max(1, host.clientWidth || 1),
    cssH: Math.max(1, host.clientHeight || 1),
    zoom,
    plateStyle,
    borderOn,
    borderIdle,
    chromeById: chromeAll?.byId || null,
    chromeAll,
    captionsById: nodeGraphGlGraphElementsById(document, ".node-plugin-momentary-button, .node-plugin-toggle-button"),
    shapesById: nodeGraphGlGraphElementsById(document, ".node-round-shape-display"),
    ambientDark,
    pixelated: zoom > 2.5,
    gesturing: false,
    frameCamera: mesh.cam || nodeGraphGlGraphState.frameCamera,
    inks: mesh.inks || new Map(),
    pictures: mesh.pictures ? mesh.pictures.slice() : [],
    // no-poll-2 / stage-2: dots stay with the module record. Incremental
    // presents used to pass an empty map, so a module that entered the
    // mesh mid-session lost its jack dots until the next full present.
    endsByNode: nodeGraphGlGraphState.endsByNode instanceof Map
      ? nodeGraphGlGraphState.endsByNode
      : new Map(),
    dotBake: nodeGraphGlGraphState.dotBake || null,
    wireFeather: 2,
  };
}

function nodeGraphGlGraphMergeChromeForIds(wantSet, byId) {
  const chrome = nodeGraphGlGraphState.chrome;
  if (!chrome || !Array.isArray(NODE_GRAPH_CHROME_LISTS)) return false;
  const host = document.getElementById("nodeGraphWorkspace");
  let diameter = 0;
  if (host) {
    const probe = host.querySelector(":scope > .node-port-diameter-probe");
    if (probe) diameter = Number.parseFloat(getComputedStyle(probe).width) || 0;
  }
  diameter = diameter || 14;
  const radius = diameter * 0.5;
  const buckets = {};
  for (const name of NODE_GRAPH_CHROME_LISTS) {
    chrome[name] = (chrome[name] || []).filter((item) => !wantSet.has(String(item?.id || "")));
    buckets[name] = chrome[name];
  }
  for (const id of wantSet) {
    const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
    nodeGraphGlGraphFillChromeForNode(id, el, byId.get(id), buckets, radius);
  }
  chrome.bakePx = nodeGraphGlGraphChromeBakePx(chrome);
  chrome.byId = nodeGraphGlGraphChromeById(chrome);
  chrome.constraints = nodeGraphGlGraphCollectConstraintBoxes();
  return true;
}

/* inserted by incremental-plates patch — end */


// Plates closer than this (zoom-1 px) count as overlapping: jacks and the
// stroke reach past the plate box.
const NODE_GRAPH_STACK_OVERLAP_PAD = 12;
// Cap on modules per draw group: a group is the unit the incremental paths
// (value chrome, lazy text sharpen) re-record, so one huge group made a
// "one module" repaint cost a whole-scene record (43 ms on 85 modules).
// 6: repaint ~3 ms, camera replay +0.7 ms on that patch (85 modules: 1 -> 15 groups).
const NODE_GRAPH_STACK_GROUP_MAX = 6;

/**
 * The one ordered list (docs/DISPLAY_COMPOSITE_LAYERING_PLAN.md 4.2): layer,
 * then module, then its parts (plate, chrome, parameter face, displays, display
 * ink). Arrange is one implicit layer (0); plates arrive in module stack order
 * (node.z from Module Settings > Layer, else patch.nodes order); nothing
 * raises on click. Circuit-builder modules have no blend (Canvas tiles do).
 * Consecutive modules that do not overlap share one draw group, so a patch
 * without overlap costs about the same draw calls as one flat pass.
 * "Show on top" Text Boxes stay a post-pass on the veil batch.
 */
function nodeGraphGlGraphStackGroups(plates, displays) {
  const entries = [];
  const byId = new Map();
  for (let i = 0; i < plates.length; i += 1) {
    const plate = plates[i];
    if (plate.onTop) continue;
    const entry = { layer: 0, z: entries.length, blend: "alpha", plate, displays: [] };
    entries.push(entry);
    byId.set(plate.id, entry);
  }
  for (let i = 0; i < displays.length; i += 1) byId.get(displays[i].id)?.displays.push(displays[i]);
  entries.sort((a, b) => a.layer - b.layer || a.z - b.z);
  const pad = NODE_GRAPH_STACK_OVERLAP_PAD;
  const hits = (a, b) => a.x - pad < b.x + b.w && b.x - pad < a.x + a.w
    && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;
  const groups = [];
  let group = null;
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const plate = entry.plate;
    if (!group || group.layer !== entry.layer || group.blend !== entry.blend
      || group.plates.length >= NODE_GRAPH_STACK_GROUP_MAX
      || group.plates.some((other) => hits(plate, other))) {
      group = { layer: entry.layer, blend: entry.blend, plates: [], displays: [] };
      groups.push(group);
    }
    group.plates.push(plate);
    for (let d = 0; d < entry.displays.length; d += 1) group.displays.push(entry.displays[d]);
  }
  return { entries, groups };
}

/**
 * A face quad's pinned filter, the flags its CSS image-rendering used to
 * carry: "nearest" (.display-canvas-pixelated or inline pixelated, e.g.
 * pixel density < 1) at every zoom; "smooth" (.display-canvas-smooth from
 * pinSmoothWhenOff, or inline auto: Matrix / Asciiscope Sharp) at every
 * zoom; "" = nearest only above 2.5x zoom.
 */
function nodeGraphGlGraphFacePin(canvas) {
  const list = canvas?.classList;
  const inline = canvas?.style?.imageRendering || "";
  if (list?.contains("display-canvas-pixelated") || inline === "pixelated") return "nearest";
  if (list?.contains("display-canvas-smooth") || inline === "auto") return "smooth";
  return "";
}

/** Nearest filter for a face quad: its pin, else `over` (past the 2.5x threshold). */
function nodeGraphGlGraphFaceNearest(canvas, over) {
  const pin = nodeGraphGlGraphFacePin(canvas);
  return pin ? pin === "nearest" : Boolean(over);
}

// Display meets the plate edge. The stroke is the band outside that edge.
function nodeGraphGlGraphDisplayScreenRect(face, toX, toY, zoom) {
  return nodeGraphGlGraphScreenRect(face.id, face, toX, toY, zoom);
}

function nodeGraphGlGraphCssPx(el, name) {
  const raw = el?.style?.getPropertyValue?.(name) || "";
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : 0;
}

function nodeGraphGlGraphClientWorldBox(el) {
  if (!el || typeof nodeGraphClientToZoomSurfacePoint !== "function") return null;
  const rect = el.getBoundingClientRect();
  if (!(rect.width > 1) || !(rect.height > 1)) return null;
  const tl = nodeGraphGlGraphToWorld(rect.left, rect.top);
  const br = nodeGraphGlGraphToWorld(rect.right, rect.bottom);
  const w = br.x - tl.x;
  const h = br.y - tl.y;
  if (!(w > 0.5) || !(h > 0.5)) return null;
  return { x: tl.x, y: tl.y, w, h };
}

function nodeGraphGlGraphWorldBox(el) {
  if (!el) return null;
  // Tiles map through the face's client rect. The workspace uses layout pixels.
  if (nodeGraphGlGraphState.view) return nodeGraphGlGraphClientWorldBox(el);
  const moduleEl = el.classList?.contains("dsp-node") ? el : el.closest?.(".dsp-node");
  if (!moduleEl || typeof nodeGraphModuleLayoutBox !== "function") return nodeGraphGlGraphClientWorldBox(el);
  const origin = nodeGraphModuleLayoutBox(moduleEl);
  if (!origin) return null;
  if (el === moduleEl) return origin;
  const laid = nodeGraphModuleLayoutBox(el, moduleEl);
  if (!laid) return null;
  return { x: origin.x + laid.x, y: origin.y + laid.y, w: laid.w, h: laid.h };
}

// Project a layout box and snap any edge that sits on the plate to the plate's pixel.
function nodeGraphGlGraphScreenRect(id, world, toX, toY, zoom) {
  let x = toX(world.x);
  let y = toY(world.y);
  let x2 = toX(world.x + world.w);
  let y2 = toY(world.y + world.h);
  const plates = nodeGraphGlGraphState.plates;
  let plate = null;
  for (let i = 0; i < plates.length; i += 1) {
    if (plates[i].id === id) {
      plate = plates[i];
      break;
    }
  }
  if (!plate) return { x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y) };
  const minX = Math.round(toX(plate.x));
  const minY = Math.round(toY(plate.y));
  const maxX = minX + Math.max(1, Math.round(plate.w * zoom));
  const maxY = minY + Math.max(1, Math.round(plate.h * zoom));
  if (world.x - plate.x <= 1) x = minX;
  if (plate.x + plate.w - (world.x + world.w) <= 1) x2 = maxX;
  if (world.y - plate.y <= 1) y = minY;
  if (plate.y + plate.h - (world.y + world.h) <= 1) y2 = maxY;
  x = Math.max(x, minX);
  y = Math.max(y, minY);
  x2 = Math.min(x2, maxX);
  y2 = Math.min(y2, maxY);
  return { x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y) };
}

function nodeGraphGlGraphTextAnchor(el, box) {
  const align = String(getComputedStyle(el).textAlign || "left");
  if (align === "right" || align === "end") {
    return { align: "right", x: box.x + box.w };
  }
  if (align === "center") {
    return { align: "center", x: box.x + box.w * 0.5 };
  }
  return { align: "left", x: box.x };
}

function nodeGraphGlGraphCollectChromeForNode(id, el, node, buckets, radius) {
  const titles = buckets.titles;
  const labels = buckets.labels;
  const jacks = buckets.jacks;
  const sliders = buckets.sliders;
  const seeds = buckets.seeds;
  const keys = buckets.keys;
  const keypads = buckets.keypads;
  const keyboards = buckets.keyboards;
  const graphs = buckets.graphs;
  const headerButtons = buckets.headerButtons;
  const pills = buckets.pills;
    const title = el.classList.contains("title-hidden")
      ? null
      : el.querySelector(".node-header-title");
    const titleRow = title
      ? (el.querySelector(".node-header-title-row") || title)
      : null;
    const titleBox = titleRow && !titleRow.hidden && !titleRow.closest("[hidden]")
      ? nodeGraphGlGraphWorldBox(titleRow)
      : null;
    if (title && titleBox) {
      titles.push({
        id,
        el: title,
        box: titleBox,
        x: titleBox.x + titleBox.w * 0.5,
        y: titleBox.y + titleBox.h * 0.5,
        h: titleBox.h,
        fill: nodeGraphGlGraphParseCssColor(
          getComputedStyle(el).getPropertyValue("--node-module-title-fill"),
          [0.012, 0.004, 0.075, 1],
        ),
      });
    }
    const ioLabels = el.querySelectorAll(".node-io-label");
    for (let n = 0; n < ioLabels.length; n += 1) {
      const box = nodeGraphGlGraphWorldBox(ioLabels[n]);
      if (!box) continue;
      const output = Boolean(ioLabels[n].closest(".node-io-row.output, .node-io-column.output"));
      const labelPort = ioLabels[n].closest(".node-io-row")?.querySelector(".node-port")?.dataset?.port || "";
      if (labelPort && nodeGraphGlGraphIoPillPoint(id, labelPort, output ? "output" : "input")) continue;
      const align = output ? "right" : "left";
      const fontPx = Number.parseFloat(getComputedStyle(ioLabels[n]).fontSize) || 13;
      labels.push({
        id,
        el: ioLabels[n],
        box,
        x: align === "right" ? box.x + box.w : box.x,
        y: box.y + box.h * 0.5,
        fontPx,
        align,
      });
    }
    const geo = nodeGraphGlGraphGeometry(id);
    const pins = []
      .concat(geo?.ports || [])
      .concat(geo?.paramJacks || []);
    for (let p = 0; p < pins.length; p += 1) {
      const pin = pins[p];
      if (!pin || pin.visible === false) continue;
      const px = Number(pin.x);
      const py = Number(pin.y);
      if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
      const io = pin.io || (pin.kind === "output" ? "output" : pin.kind || "input");
      const port = pin.port || pin.key || "";
      if (pin.port && nodeGraphGlGraphIoPillPoint(id, port, io)) continue;
      const color = typeof nodeGraphPortWireColor === "function"
        ? nodeGraphPortWireColor(id, port, io)
        : "";
      const key = `${Math.round(px)}:${Math.round(py)}`;
      if (jacks.some((jack) => jack.key === key)) continue;
      const rgba = nodeGraphGlGraphParseCssColor(color, nodeGraphGlGraphCssColor(color));
      rgba[3] *= nodeGraphGlGraphPortBrightness(el, port);
      const lit = nodeGraphGlGraphPortConnected(el, port);
      const squareJack = typeof nodeGraphWireJackIsSquare === "function"
        && nodeGraphWireJackIsSquare(id, port, io);
      jacks.push({
        key,
        id,
        port,
        io,
        kind: pin.kind || "",
        signal: Boolean(pin.port),
        x: px,
        y: py,
        r: radius,
        square: squareJack,
        rail: !pin.port && typeof nodeGraphModuleRailOwnsParam === "function"
          && nodeGraphModuleRailOwnsParam(id, pin.key),
        inwardRight: io !== "output",
        inlet: true,
        lit,
        rgba,
      });
    }
    // A pill is drawn like a jack: a cutout with a dot in it. The pseudo-jack gives the cutout. Its count is kept for the
    // one-jack click (node-graph-io-view.js) but is not drawn.
    const pushPill = (pill) => {
      pills.push(pill);
      jacks.push({
        key: `pill:${id}:${pill.io}`, id, port: "__pill", io: pill.io, kind: "pill", signal: false,
        x: pill.x, y: pill.y, r: radius, square: false, rail: false, inwardRight: pill.io !== "output",
        inlet: true, lit: Boolean(pill.connected), pill: true, rgba: [0.45, 0.62, 1, 1],
      });
    };
    const sides = nodeGraphGlGraphIoPills(id);
    if (sides) {
      for (const io of ["input", "output"]) {
        const side = sides[io];
        if (side) pushPill({ id, io, x: side.x, y: side.y, r: radius, count: side.count, connected: side.connected });
      }
    }
    const readouts = el.querySelectorAll(".node-slider-readout");
    for (let s = 0; s < readouts.length; s += 1) {
      const readout = readouts[s];
      const box = nodeGraphGlGraphWorldBox(readout);
      if (!box) continue;
      const input = readout.closest("label")?.querySelector("input[type='range']") || null;
      const valueEl = readout.querySelector(".node-slider-readout-value");
      const labelEl = readout.querySelector(".node-slider-readout-label");
      const unitEl = readout.querySelector(".node-slider-readout-unit");
      const valueBox = nodeGraphGlGraphWorldBox(valueEl);
      const labelBox = nodeGraphGlGraphWorldBox(labelEl);
      const unitBox = nodeGraphGlGraphWorldBox(unitEl);
      const row = readout.closest(".node-parameter-row");
      const rowBox = nodeGraphGlGraphWorldBox(row);
      if (readout.closest(".node-seed-control, .node-parameter-row-seed")) {
        continue;
      }
      sliders.push({
        id,
        readout,
        input,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        hitX: rowBox ? rowBox.x : box.x,
        hitY: rowBox ? rowBox.y : box.y,
        hitW: rowBox ? rowBox.w : box.w,
        hitH: rowBox ? rowBox.h : box.h,
        valueEl,
        valueBox,
        valueAnchor: valueEl && valueBox ? nodeGraphGlGraphTextAnchor(valueEl, valueBox) : null,
        labelEl,
        labelBox,
        labelAnchor: labelEl && labelBox ? nodeGraphGlGraphTextAnchor(labelEl, labelBox) : null,
        unitEl,
        unitBox,
        unitAnchor: unitEl && unitBox ? nodeGraphGlGraphTextAnchor(unitEl, unitBox) : null,
        // 2+ sliders side by side in one param-band row: vertical handle.
        vertical: nodeGraphGlGraphSliderSharesRow(readout, row),
        // Text metrics read once here (ZP-5); presents never call getComputedStyle.
        ...nodeGraphGlGraphSliderTextMetrics(labelEl, valueEl, unitEl),
      });
    }
    const seedControls = el.querySelectorAll(".node-seed-control");
    for (let se = 0; se < seedControls.length; se += 1) {
      const control = seedControls[se];
      const box = nodeGraphGlGraphWorldBox(control);
      if (!box) continue;
      const valueEl = control.querySelector(".node-slider-readout-value");
      const dice = control.querySelector(".node-seed-btn-dice");
      const plus = control.querySelector(".node-seed-btn-plus");
      const minus = control.querySelector(".node-seed-btn-minus");
      seeds.push({
        id,
        control,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        valueEl,
        valueBox: nodeGraphGlGraphWorldBox(valueEl),
        readoutBox: nodeGraphGlGraphWorldBox(control.querySelector(".node-slider-readout")),
        valuePx: Number.parseFloat(valueEl ? getComputedStyle(valueEl).fontSize : "") || 0,
        dice,
        plus,
        minus,
        diceBox: nodeGraphGlGraphWorldBox(dice),
        plusBox: nodeGraphGlGraphWorldBox(plus),
        minusBox: nodeGraphGlGraphWorldBox(minus),
        hover: (dice?.matches?.(":hover") && "dice")
          || (plus?.matches?.(":hover") && "plus")
          || (minus?.matches?.(":hover") && "minus")
          || "",
      });
    }
    const keypadFace = el.querySelector(".node-keypad-face");
    const keypadFaceBox = keypadFace ? nodeGraphGlGraphWorldBox(keypadFace) : null;
    if (keypadFaceBox) {
      keypads.push({ id, face: keypadFace, x: keypadFaceBox.x, y: keypadFaceBox.y, w: keypadFaceBox.w, h: keypadFaceBox.h });
    }
    const keypadKeys = el.querySelectorAll(".node-keypad-key");
    for (let k = 0; k < keypadKeys.length; k += 1) {
      const key = keypadKeys[k];
      const keyBox = nodeGraphGlGraphWorldBox(key);
      if (!keyBox) continue;
      keys.push({
        id,
        el: key,
        face: keypadFace,
        slot: String(key.dataset.slot ?? ""),
        x: keyBox.x,
        y: keyBox.y,
        w: keyBox.w,
        h: keyBox.h,
        label: String(key.querySelector(".node-keypad-key-label")?.textContent || "").trim(),
      });
    }
    // Piano Keyboard: no key elements; keyboard-face-gl.js draws its key model
    // into this surface box (rects from the same layout as the hit test).
    const keyboardSurface = el.querySelector(".node-keyboard-module .node-keyboard-surface");
    const keyboardBox = keyboardSurface ? nodeGraphGlGraphWorldBox(keyboardSurface) : null;
    if (keyboardBox) {
      keyboards.push({ id, surface: keyboardSurface, x: keyboardBox.x, y: keyboardBox.y, w: keyboardBox.w, h: keyboardBox.h });
    }
    if (typeof nodeGraphGridKeyboardCollectChrome === "function") nodeGraphGridKeyboardCollectChrome(id, el, keyboards);
    const graphFace = el.querySelector(".node-module-graph-display");
    const graphBox = nodeGraphGlGraphWorldBox(graphFace);
    if (graphBox) {
      graphs.push({ id, x: graphBox.x, y: graphBox.y, w: graphBox.w, h: graphBox.h });
    }
    const headerEls = el.querySelectorAll(
      ".node-drag-handle, .node-display-settings-button, .node-metaparameter-button, .node-action-button, .node-bypass-button, .node-execution-order-badge",
    );
    for (let h = 0; h < headerEls.length; h += 1) {
      const box = nodeGraphGlGraphWorldBox(headerEls[h]);
      if (box) headerButtons.push({ id, el: headerEls[h], box });
    }
}

function nodeGraphGlGraphRebuildChrome() {
  const titles = [];
  const labels = [];
  const jacks = [];
  const sliders = [];
  const seeds = [];
  const keys = [];
  const keypads = [];
  const keyboards = [];
  const graphs = [];
  const headerButtons = [];
  const pills = [];
  const host = document.getElementById("nodeGraphWorkspace");
  // --node-port-diameter is a calc()/round() expression, so read the resolved pixel size from a probe element.
  let diameter = 0;
  if (host) {
    let probe = host.querySelector(":scope > .node-port-diameter-probe");
    if (!probe) {
      probe = document.createElement("div");
      probe.className = "node-port-diameter-probe";
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:var(--node-port-diameter);height:0;";
      host.append(probe);
    }
    diameter = Number.parseFloat(getComputedStyle(probe).width) || 0;
  }
  diameter = diameter || 14;
  const radius = diameter * 0.5;
  // Back to front, like the plates: the hit test walks each list from the end.
  const nodes = nodeGraphModuleStackNodes(nodeGraphMvp?.patch);
  const buckets = { titles, labels, jacks, sliders, seeds, keys, keypads, keyboards, graphs, headerButtons, pills };
  for (let i = 0; i < nodes.length; i += 1) {
    const id = String(nodes[i]?.id || "");
    if (nodeGraphGlGraphState.view && !nodeGraphGlGraphState.view.ids.has(id)) continue;
    const el = id && typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
    nodeGraphGlGraphFillChromeForNode(id, el, nodes[i], buckets, radius);
  }
  const root = document.documentElement;
  const ghostHost = host || root;
  nodeGraphGlGraphState.chrome = {
    titles, labels, jacks, sliders, seeds, keys, keypads, keyboards, graphs, headerButtons, pills,
    // Read once per rebuild, not per present.
    seedLine: typeof nodeGraphGlLinesCss === "function"
      ? nodeGraphGlLinesCss(getComputedStyle(root).getPropertyValue("--line") || "#3a4248")
      : [0.23, 0.26, 0.28, 1],
    ghostFill: typeof nodeGraphGlLinesCss === "function"
      ? nodeGraphGlLinesCss(getComputedStyle(ghostHost).getPropertyValue("--node-slider-ghost-color") || "hsl(262 100% 76% / 0.38)")
      : [0.78, 0.55, 1, 0.38],
    bakePx: 0,
    constraints: nodeGraphGlGraphCollectConstraintBoxes(),
  };
  nodeGraphGlGraphState.chrome.bakePx = nodeGraphGlGraphChromeBakePx(nodeGraphGlGraphState.chrome);
  nodeGraphGlGraphState.chrome.byId = nodeGraphGlGraphChromeById(nodeGraphGlGraphState.chrome);
}

const NODE_GRAPH_CHROME_LISTS = [
  "titles", "labels", "jacks", "sliders", "seeds", "keys", "keypads", "keyboards", "graphs", "headerButtons", "pills",
];

// Stage 2: per-module chrome in world units, captured when the module is
// laid out and replayed when it is display:none / viewport-asleep. The
// GL picture must not depend on a live HTML measurement (WorldBox of a
// culled module is null). Updated on layout, move, patch commit (the
// rebuild that already follows those events) — never on a timer.
const nodeGraphGlGraphChromeCache = new Map();

function nodeGraphGlGraphChromeModuleOrigin(id, el) {
  if (el && typeof nodeGraphModuleLayoutBox === "function" && !el.classList.contains("viewport-asleep") && !el.hidden) {
    const laid = nodeGraphModuleLayoutBox(el);
    if (laid && laid.w > 1 && laid.h > 1) return laid;
  }
  const box = typeof nodeGraphGlGraphGeometry === "function" ? nodeGraphGlGraphGeometry(id)?.box : null;
  return box && box.w > 1 && box.h > 1 ? box : null;
}

function nodeGraphGlGraphChromeModuleLaidOut(el) {
  if (!el || !el.isConnected || el.hidden) return false;
  if (el.classList.contains("viewport-asleep") || el.classList.contains("removed")) return false;
  if (typeof nodeGraphModuleLayoutBox !== "function") return false;
  const laid = nodeGraphModuleLayoutBox(el);
  return Boolean(laid && laid.w > 1 && laid.h > 1);
}

function nodeGraphGlGraphChromeShiftBox(box, dx, dy) {
  if (!box) return box;
  return { x: box.x + dx, y: box.y + dy, w: box.w, h: box.h };
}

function nodeGraphGlGraphChromeShiftItem(item, dx, dy) {
  if (!item) return item;
  const out = { ...item };
  if (Number.isFinite(out.x)) out.x += dx;
  if (Number.isFinite(out.y)) out.y += dy;
  if (Number.isFinite(out.hitX)) out.hitX += dx;
  if (Number.isFinite(out.hitY)) out.hitY += dy;
  if (item.box) out.box = nodeGraphGlGraphChromeShiftBox(item.box, dx, dy);
  if (item.valueBox) out.valueBox = nodeGraphGlGraphChromeShiftBox(item.valueBox, dx, dy);
  if (item.labelBox) out.labelBox = nodeGraphGlGraphChromeShiftBox(item.labelBox, dx, dy);
  if (item.unitBox) out.unitBox = nodeGraphGlGraphChromeShiftBox(item.unitBox, dx, dy);
  if (item.readoutBox) out.readoutBox = nodeGraphGlGraphChromeShiftBox(item.readoutBox, dx, dy);
  if (item.diceBox) out.diceBox = nodeGraphGlGraphChromeShiftBox(item.diceBox, dx, dy);
  if (item.plusBox) out.plusBox = nodeGraphGlGraphChromeShiftBox(item.plusBox, dx, dy);
  if (item.minusBox) out.minusBox = nodeGraphGlGraphChromeShiftBox(item.minusBox, dx, dy);
  if (item.valueAnchor) out.valueAnchor = { ...item.valueAnchor, x: item.valueAnchor.x + dx };
  if (item.labelAnchor) out.labelAnchor = { ...item.labelAnchor, x: item.labelAnchor.x + dx };
  if (item.unitAnchor) out.unitAnchor = { ...item.unitAnchor, x: item.unitAnchor.x + dx };
  if (Array.isArray(item.rgba)) out.rgba = item.rgba.slice();
  return out;
}

function nodeGraphGlGraphChromeCacheStore(id, buckets, from, origin) {
  if (!origin) return;
  const prev = nodeGraphGlGraphChromeCache.get(id);
  const lists = {};
  let keptPrev = false;
  for (const name of NODE_GRAPH_CHROME_LISTS) {
    const list = buckets[name] || [];
    const start = from[name] || 0;
    const items = [];
    for (let i = start; i < list.length; i += 1) items.push(nodeGraphGlGraphChromeShiftItem(list[i], 0, 0));
    const old = prev?.lists?.[name] || [];
    // An incomplete layout pass (module just woken, face sliders still
    // display:none, ports not published yet) must not replace a richer record.
    // That was wiping labels and jacks on clock / combResonator / stepGraph /
    // pluckEnvelope between commit and the first cull, so they popped in ~700ms
    // later when HTML woke and remesured.
    if (items.length < old.length) {
      lists[name] = old;
      keptPrev = true;
    } else {
      lists[name] = items;
    }
  }
  const ox = keptPrev && prev && Number.isFinite(prev.ox) ? prev.ox : origin.x;
  const oy = keptPrev && prev && Number.isFinite(prev.oy) ? prev.oy : origin.y;
  nodeGraphGlGraphChromeCache.set(id, { ox, oy, lists });
}

function nodeGraphGlGraphReplayChromeCache(id, buckets) {
  const rec = nodeGraphGlGraphChromeCache.get(id);
  if (!rec) return false;
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
  const origin = nodeGraphGlGraphChromeModuleOrigin(id, el);
  const dx = origin ? origin.x - rec.ox : 0;
  const dy = origin ? origin.y - rec.oy : 0;
  for (const name of NODE_GRAPH_CHROME_LISTS) {
    const list = rec.lists[name] || [];
    for (let i = 0; i < list.length; i += 1) {
      buckets[name].push(nodeGraphGlGraphChromeShiftItem(list[i], dx, dy));
    }
  }
  return true;
}

// Measure when the HTML is laid out; otherwise replay the last world-unit
// description. Tiles use a different surface and are not stored.
function nodeGraphGlGraphFillChromeForNode(id, el, node, buckets, radius) {
  if (!id) return;
  if (nodeGraphGlGraphState.view) {
    if (!el || !el.isConnected || el.hidden) return;
    nodeGraphGlGraphCollectChromeForNode(id, el, node, buckets, radius);
    return;
  }
  if (nodeGraphGlGraphChromeModuleLaidOut(el)) {
    const from = {};
    for (const name of NODE_GRAPH_CHROME_LISTS) from[name] = (buckets[name] || []).length;
    nodeGraphGlGraphCollectChromeForNode(id, el, node, buckets, radius);
    const origin = nodeGraphGlGraphChromeModuleOrigin(id, el);
    nodeGraphGlGraphChromeCacheStore(id, buckets, from, origin);
    return;
  }
  nodeGraphGlGraphReplayChromeCache(id, buckets);
}

function nodeGraphGlGraphChromeCacheTranslate(nodeId, dx, dy) {
  const id = String(nodeId || "");
  if (!id || !Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return;
  nodeGraphGlGraphState.moduleMoveEpoch = (nodeGraphGlGraphState.moduleMoveEpoch || 0) + 1;
  const rec = nodeGraphGlGraphChromeCache.get(id);
  if (rec) {
    rec.ox += dx;
    rec.oy += dy;
    for (const name of NODE_GRAPH_CHROME_LISTS) {
      const list = rec.lists[name] || [];
      for (let i = 0; i < list.length; i += 1) rec.lists[name][i] = nodeGraphGlGraphChromeShiftItem(list[i], dx, dy);
    }
  }
  const chrome = nodeGraphGlGraphState.chrome;
  if (chrome) {
    for (const name of NODE_GRAPH_CHROME_LISTS) {
      const list = chrome[name] || [];
      for (let i = 0; i < list.length; i += 1) {
        if (String(list[i]?.id || "") === id) {
          const shifted = nodeGraphGlGraphChromeShiftItem(list[i], dx, dy);
          const keep = list[i];
          for (const key of Object.keys(shifted)) keep[key] = shifted[key];
        }
      }
    }
  }
  const ends = nodeGraphGlGraphState.endsByNode;
  const own = ends instanceof Map ? ends.get(id) : null;
  if (own) {
    for (let i = 0; i < own.length; i += 1) {
      if (Number.isFinite(own[i].x)) own[i].x += dx;
      if (Number.isFinite(own[i].y)) own[i].y += dy;
    }
  }
}

function nodeGraphGlGraphChromeCacheInvalidate(nodeId) {
  const id = String(nodeId || "");
  if (!id) {
    nodeGraphGlGraphChromeCache.clear();
    return;
  }
  nodeGraphGlGraphChromeCache.delete(id);
}


function nodeGraphGlGraphChromePart(chrome) {
  const part = { seedLine: chrome.seedLine, ghostFill: chrome.ghostFill, bakePx: chrome.bakePx, constraints: [] };
  for (const name of NODE_GRAPH_CHROME_LISTS) part[name] = [];
  return part;
}

// Each module's chrome on its own, so the present draws it in that module's
// slot of the ordered list (docs/DISPLAY_COMPOSITE_LAYERING_PLAN.md 4.2).
function nodeGraphGlGraphChromeById(chrome) {
  const byId = new Map();
  byId.empty = nodeGraphGlGraphChromePart(chrome);
  for (const name of NODE_GRAPH_CHROME_LISTS) {
    const list = chrome[name] || [];
    for (let i = 0; i < list.length; i += 1) {
      const id = String(list[i]?.id || "");
      let part = byId.get(id);
      if (!part) {
        part = nodeGraphGlGraphChromePart(chrome);
        byId.set(id, part);
      }
      part[name].push(list[i]);
    }
  }
  return byId;
}

// ZP-6: constraint badge boxes are world boxes read at rebuild. The badges
// are drawn into the veil batch, so they ride the cached mesh mid-gesture.
function nodeGraphGlGraphCollectConstraintBoxes() {
  const out = [];
  const nodes = document.querySelectorAll(".node-graph-workspace [data-node-constraint]");
  for (let i = 0; i < nodes.length; i += 1) {
    const el = nodes[i];
    if (el.closest(".node-layout-canvas-tile, .node-screen-solo-stage")) continue;
    const keys = String(el.dataset.nodeConstraint || "").split(/\s+/).filter(Boolean);
    if (!keys.length) continue;
    const box = nodeGraphGlGraphWorldBox(el);
    if (box) out.push({ box, keys });
  }
  return out;
}

function nodeGraphGlGraphSliderTextMetrics(labelEl, valueEl, unitEl) {
  const px = (el) => Number.parseFloat(el ? getComputedStyle(el).fontSize : "") || 0;
  const out = { labelPx: px(labelEl), valuePx: px(valueEl), unitPx: 0, unitInk: null };
  if (unitEl) {
    const unitStyle = getComputedStyle(unitEl);
    out.unitPx = Number.parseFloat(unitStyle.fontSize) || 0;
    out.unitInk = nodeGraphGlGraphParseCssColor(
      unitStyle.getPropertyValue("--node-slider-unit-color"),
      [127 / 255, 199 / 255, 217 / 255, 1],
    );
  }
  return out;
}

// ZP-5: one glyph bake size per rebuild, from zoom-1 text sizes. The camera
// scales the atlas (nearest above 2.5x); zooming never re-bakes it.
const NODE_GRAPH_GL_TEXT_BAKE_FLOOR = 64;
function nodeGraphGlGraphChromeBakePx(chrome) {
  let maxPx = NODE_GRAPH_GL_TEXT_BAKE_FLOOR;
  for (const title of chrome.titles || []) {
    const chars = Math.max(1, String(title.el?.textContent || "").trim().length);
    maxPx = Math.max(maxPx, Math.min((title.h || 16) * 0.62, (title.box?.w || 16) / chars / 0.62));
  }
  const buttonNodes = (nodeGraphGlGraphState.view?.host || document)
    .querySelectorAll(".node-plugin-momentary-button, .node-plugin-toggle-button");
  for (let i = 0; i < buttonNodes.length; i += 1) {
    const box = nodeGraphGlGraphWorldBox(buttonNodes[i]);
    if (box) maxPx = Math.max(maxPx, Math.min(box.h * 0.42, box.w * 0.5));
  }
  for (const label of chrome.labels || []) maxPx = Math.max(maxPx, label.fontPx || 13);
  for (const slider of chrome.sliders || []) {
    maxPx = Math.max(maxPx, slider.labelPx || 0, slider.valuePx || 0, slider.unitPx || 0);
  }
  return Math.max(16, Math.min(384, Math.round(maxPx)));
}

function nodeGraphGlGraphTextOpts(opts) {
  const emojiPx = nodeGraphGlGraphState.emojiPx;
  if (emojiPx > 0) opts.emojiPx = emojiPx;
  return opts;
}

function nodeGraphGlGraphSettleTextBake() {
  const chrome = nodeGraphGlGraphState.chrome || {};
  let px = chrome.bakePx || NODE_GRAPH_GL_TEXT_BAKE_FLOOR;
  // Tiles only raise the shared bake, so several tiles never rebake against each other.
  if (nodeGraphGlGraphState.view) px = Math.max(px, nodeGraphGlGraphState.emojiPx || 0);
  // After zoom stops: raise the atlas to the on-screen size so zoomed-in
  // titles and labels are sharp. Zooming out keeps the floor (scaled down).
  const zoom = typeof nodeGraphGlGraphZoom === "function" ? nodeGraphGlGraphZoom() : (nodeGraphMvp?.zoom || 1);
  // On-screen scale of one world px: zoom x the canvas device scale.
  const wsHost = nodeGraphGlGraphState.view ? null : document.getElementById("nodeGraphWorkspace");
  const dev = wsHost && wsHost.clientWidth > 0
    ? nodeGraphGlGraphDeviceScale(wsHost.clientWidth, Math.max(1, wsHost.clientHeight))
    : 1;
  const screenScale = zoom * dev;
  if (screenScale > 1) px = Math.max(px, Math.round(px * screenScale));
  px = Math.max(16, Math.min(384, Math.round(px)));
  nodeGraphGlGraphState.emojiPx = px;
  let changed = typeof nodeGraphGlLinesSetGlyphBakePx === "function"
    ? nodeGraphGlLinesSetGlyphBakePx(px) === true
    : false;
  // Camera text is baked per size at the on-screen size: a settled zoom that
  // differs from the scale the mesh was recorded at needs a text remesh.
  const recorded = nodeGraphGlGraphState.textRecordScale || 0;
  // -1: the last record drew fallback atlases (not sharp at any scale yet).
  if (recorded !== 0 && Math.abs(recorded - screenScale) > 1e-4 * screenScale) changed = true;
  if (changed) {
    // Workspace: never a synchronous remesh here (that full record + atlas
    // bakes blocked the first pan after a zoom). The sharpen job bakes the
    // new sizes a little per frame and re-records module by module; the old
    // mesh keeps drawing until each module is swapped. Tiles keep the remesh.
    if (nodeGraphGlGraphState.view) nodeGraphGlGraphState.textBakeDirty = true;
    else nodeGraphGlGraphSharpenRequest();
  }
  const prev = nodeGraphGlGraphState.lastTextBake;
  // A no-op at the same size must not erase a just-successful change
  // (Present also calls this on a settled zoom during the remesh).
  if (!changed && prev && prev.px === px) return false;
  nodeGraphGlGraphState.lastTextBake = {
    px,
    changed,
    zoom,
    t: (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(),
  };
  return changed;
}

function nodeGraphGlGraphOutside(x, y, w, h, cssW, cssH, pad = 48) {
  if (nodeGraphGlGraphState.frameCamera) return false;
  return x + w < -pad || y + h < -pad || x > cssW + pad || y > cssH + pad;
}

function nodeGraphGlGraphDrawSliderGhost(batch, readout, x, y, h, zoom, hideGhost, ghostFill) {
  if (hideGhost || !readout?.classList.contains("has-ghost-slider")) return;
  const start = nodeGraphGlGraphCssPx(readout, "--ghost-start");
  const end = nodeGraphGlGraphCssPx(readout, "--ghost-end");
  if (!(end > start)) return;
  nodeGraphGlLinesRect(batch, x + start * zoom, y, (end - start) * zoom, h, ghostFill);
}

/**
 * True when this slider's parameter row sits on one line with another visible
 * parameter row (any module's packed param band). Those draw vertical. A row
 * alone on its line, and choice controls, stay horizontal.
 */
function nodeGraphGlGraphSliderSharesRow(readout, row) {
  if (!readout || !row?.parentElement) return false;
  if (readout.classList.contains("displays-choices") || readout.classList.contains("choices-divided")) return false;
  const top = row.offsetTop;
  const height = row.offsetHeight;
  if (!(height > 0)) return false;
  let onLine = 0;
  for (const sibling of row.parentElement.children) {
    if (!sibling.classList?.contains("node-parameter-row") || sibling.hidden || !(sibling.offsetHeight > 0)) continue;
    if (Math.abs(sibling.offsetTop - top) < Math.max(1, height * 0.5)) onLine += 1;
    if (onLine >= 2) return true;
  }
  return false;
}

/**
 * Vertical param-band slider text: Clock's face-cell layout
 * (node-graph-module-face.js, vertical "cell"): centred lines, label 12.6 px,
 * value 13.8 px, unit as large as the value in the unit ink, 14 px apart.
 * A cell at least 52 px tall stacks Label / Value / Unit (a unitless cell
 * centres Label / Value; a two-word value too wide wraps onto the unit line);
 * a shorter cell draws Label above Value with the unit after the value.
 */
function nodeGraphGlGraphDrawSliderStackedText(batch, slider, x, y, w, h, zoom, labelInk, valueInk, unitInk) {
  const label = String(slider.labelEl?.textContent || "").replace(/\s+/g, " ").trim();
  let text = String(slider.valueEl?.textContent || "").replace(/\s+/g, " ").trim();
  let unit = slider.unitEl && !slider.unitEl.classList.contains("is-empty")
    ? String(slider.unitEl.textContent || "").replace(/\s+/g, " ").trim()
    : "";
  if (slider.input && typeof nodeGraphModuleFaceValueParts === "function") {
    const parts = nodeGraphModuleFaceValueParts(slider.input);
    text = String(parts.text ?? text);
    unit = String(parts.unit || "");
  }
  const z = zoom;
  const cx = x + w * 0.5;
  const maxWidth = Math.max(1, w - 4 * z);
  const put = (str, cy, px, rgba) => {
    if (!str) return;
    nodeGraphGlLinesText(batch, str, cx, cy, nodeGraphGlGraphTextOpts({
      px: Math.max(4, px * z), rgba, align: "center", baseline: "middle", weight: 400, maxWidth,
    }));
  };
  const cellH = h / Math.max(1e-6, z);
  const cw = w / Math.max(1e-6, z);
  const step = 14 * z;
  const cy = y + h * 0.5;
  if (cellH >= 52) {
    const sp = text.indexOf(" ");
    const wraps = !unit && sp > 0 && text.length * 7.6 > cw - 4;
    if (!unit && !wraps) {
      put(label, cy - step * 0.5, 12.6, labelInk);
      put(text, cy + step * 0.5, 13.8, valueInk);
      return;
    }
    put(label, cy - step, 12.6, labelInk);
    if (wraps) {
      put(text.slice(0, sp), cy, 13.8, valueInk);
      put(text.slice(sp + 1), cy + step, 13.8, valueInk);
    } else {
      put(text, cy, 13.8, valueInk);
      put(unit, cy + step, 13.8, unitInk);
    }
    return;
  }
  put(label, cy - 7 * z, 12.6, labelInk);
  put(unit ? `${text} ${unit}` : text, cy + 7 * z, 13.8, valueInk);
}

/** Travel 0..1 of a slider value (thumb base, or a given domain value). */
function nodeGraphGlGraphSliderTravel(input, value) {
  if (!input || typeof nodeSliderTravelFromValue !== "function") return NaN;
  const t = Number(nodeSliderTravelFromValue(input, value));
  return Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : NaN;
}

/**
 * Vertical param-band slider: a fill, no grab handle, the same geometry as the
 * vertical face cells (node-graph-module-face.js): unipolar fills from the
 * bottom up to the value, bipolar fills out from the middle (the mid value's
 * travel) to the value. The MOD ghost is a translucent fill of the same
 * geometry at the modulated value, drawn over the real fill.
 */
function nodeGraphGlGraphDrawSliderFillVertical(batch, readout, input, x, y, w, h, hideGhost, fill, ghostFill) {
  if (!(w > 0) || !(h > 0) || !input) return;
  const domainRaw = Number(input.dataset?.domainValue);
  const t = nodeGraphGlGraphSliderTravel(input, Number.isFinite(domainRaw) ? domainRaw : Number(input.value));
  if (!Number.isFinite(t)) return;
  nodeGraphGlGraphNoteSliderTravel(input, t);
  const bipolar = input.dataset?.bipolar === "true";
  let mid = 0.5;
  if (bipolar) {
    const midValue = Number(input.dataset?.mid);
    const midTravel = Number.isFinite(midValue) ? nodeGraphGlGraphSliderTravel(input, midValue) : NaN;
    if (Number.isFinite(midTravel)) mid = midTravel;
  }
  const span = (travel) => (bipolar
    ? { top: 1 - Math.max(mid, travel), size: Math.abs(travel - mid) }
    : { top: 1 - travel, size: travel });
  const real = span(t);
  if (real.size > 0) nodeGraphGlLinesRect(batch, x, y + real.top * h, w, real.size * h, fill);
  if (hideGhost || !readout?.classList.contains("has-ghost-slider")) return;
  // The value moved this frame: the ghost is the rectangle it covered (the span the ghost sync stored), from its lowest to
  // its highest value.
  const minRaw = Number(input.dataset?.ghostDomainMin);
  const maxRaw = Number(input.dataset?.ghostDomainMax);
  if (Number.isFinite(minRaw) && Number.isFinite(maxRaw) && maxRaw > minRaw) {
    const tLo = nodeGraphGlGraphSliderTravel(input, minRaw);
    const tHi = nodeGraphGlGraphSliderTravel(input, maxRaw);
    if (Number.isFinite(tLo) && Number.isFinite(tHi) && tHi > tLo) {
      nodeGraphGlLinesRect(batch, x, y + (1 - tHi) * h, w, (tHi - tLo) * h, ghostFill);
      return;
    }
  }
  const sentRaw = Number(input.dataset?.sentDomainValue);
  const tg = Number.isFinite(sentRaw) ? nodeGraphGlGraphSliderTravel(input, sentRaw) : NaN;
  if (!Number.isFinite(tg)) return;
  const ghost = span(tg);
  if (ghost.size > 0) nodeGraphGlLinesRect(batch, x, y + ghost.top * h, w, ghost.size * h, ghostFill);
}

// Wraparound handle: the part that would leave the track is clipped, and that
// same width is drawn on the opposite edge. Matches --portal-left-width /
// --portal-right-width from syncNodeSliderPortalHandle.
function nodeGraphGlGraphDrawSliderHandle(batch, readout, x, y, h, zoom, layoutW, fill) {
  const valueStart = nodeGraphGlGraphCssPx(readout, "--value-start");
  const valueEnd = nodeGraphGlGraphCssPx(readout, "--value-end");
  if (!(valueEnd > valueStart) || !(layoutW > 0)) return;
  const handleInput = readout?.closest?.("label")?.querySelector?.("input[type='range']") || readout;
  nodeGraphGlGraphNoteSliderTravel(handleInput, (valueStart + valueEnd) * 0.5 / layoutW, {
    handleStart: valueStart,
    handleEnd: valueEnd,
    readout,
  });
  const wrap = readout?.classList?.contains("wraparound-slider");
  const start = wrap ? Math.max(0, valueStart) : valueStart;
  const end = wrap ? Math.min(layoutW, valueEnd) : valueEnd;
  if (end > start) {
    nodeGraphGlLinesRect(batch, x + start * zoom, y, (end - start) * zoom, h, fill);
  }
  if (!wrap) return;
  const portalLeft = nodeGraphGlGraphCssPx(readout, "--portal-left-width");
  const portalRight = nodeGraphGlGraphCssPx(readout, "--portal-right-width");
  if (portalLeft > 0) {
    nodeGraphGlLinesRect(batch, x, y, Math.min(layoutW, portalLeft) * zoom, h, fill);
  }
  if (portalRight > 0) {
    const width = Math.min(layoutW, portalRight);
    nodeGraphGlLinesRect(batch, x + (layoutW - width) * zoom, y, width * zoom, h, fill);
  }
}

function nodeGraphGlGraphWrapTextBoxLine(text, maxW, px, family, weight) {
  const str = String(text ?? "");
  const measure = (s) => (typeof nodeGraphGlLinesMeasureText === "function"
    ? nodeGraphGlLinesMeasureText(s, px, family, weight)
    : s.length * px * 0.58);
  if (!str) return [""];
  if (!(maxW > 8) || measure(str) <= maxW) return [str];
  const out = [];
  let line = "";
  for (const ch of str) {
    const next = line + ch;
    if (line && measure(next) > maxW) {
      out.push(line);
      line = ch === " " ? "" : ch;
    } else {
      line = next;
    }
  }
  if (line) out.push(line);
  return out.length ? out : [""];
}

function nodeGraphGlGraphDrawTextBox(batch, plate, toX, toY, zoom, cssW, cssH) {
  if (!batch || !plate?.textBox) return;
  const x = toX(plate.x);
  const y = toY(plate.y);
  const w = plate.w * zoom;
  const h = plate.h * zoom;
  if (nodeGraphGlGraphOutside(x, y, w, h, cssW, cssH)) return;
  const node = typeof nodeGraphPatchNode === "function" ? nodeGraphPatchNode(plate.id) : null;
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(plate.id) : null;
  const field = el?.querySelector?.(".node-text-box-input");
  if (field && (document.activeElement === field || field.contains(document.activeElement))) {
    return;
  }
  const layout = typeof normalizeNodeGraphTextBoxLayout === "function"
    ? normalizeNodeGraphTextBoxLayout(node?.layout)
    : node?.layout || {};
  const text = String(layout.text ?? "");
  if (!text && layout.backgroundAlpha === 0) return;
  const grid = Number.parseFloat(
    getComputedStyle(document.getElementById("nodeGraphWorkspace") || document.documentElement)
      .getPropertyValue("--node-grid-size"),
  ) || 28;
  const family = typeof nodeGraphTextBoxFontFamily === "function"
    ? nodeGraphTextBoxFontFamily(layout.font)
    : "Cascadia Mono, Consolas, monospace";
  const weight = Math.max(100, Math.min(900, Number(layout.textWeight) || 400));
  const px = Math.max(6, grid * 0.36 * ((Number(layout.textSizePercent) || 100) / 100) * zoom);
  const lineH = Math.max(0.5, Number(layout.lineHeight) || 1.2);
  const newH = Math.max(0.5, Number(layout.newLineHeight) || lineH);
  const align = layout.horizontalAlign === "left" || layout.horizontalAlign === "right"
    ? layout.horizontalAlign
    : "center";
  const ink = nodeGraphGlGraphParseCssColor(layout.textColor, [0.95, 0.94, 0.92, 1]);
  const paragraphs = String(text).split("\n");
  const lines = [];
  for (let p = 0; p < paragraphs.length; p += 1) {
    const wrapped = nodeGraphGlGraphWrapTextBoxLine(paragraphs[p], w, px, family, weight);
    for (let i = 0; i < wrapped.length; i += 1) {
      lines.push({ text: wrapped[i], gap: i === 0 && p > 0 ? newH : lineH });
    }
  }
  const t = ((Number(layout.verticalAlignPercent) || 50) - 50) / 50;
  const offset = t * h * 2;
  let yy = y + offset + px * 0.5;
  const ax = align === "left" ? x : (align === "right" ? x + w : x + w * 0.5);
  if (typeof nodeGraphGlLinesText !== "function") return;
  for (let i = 0; i < lines.length; i += 1) {
    if (i) yy += px * lines[i].gap;
    if (yy < y - px || yy > y + h + px) continue;
    nodeGraphGlLinesText(batch, lines[i].text, ax, yy, nodeGraphGlGraphTextOpts({
      px,
      rgba: ink,
      align,
      baseline: "middle",
      weight,
      family,
      maxWidth: w,
    }));
  }
}

// UI Dev "lighting: jacks": a connected jack's ring light (1 = its own colour, full strength) and an
// unconnected jack's (how far its colour shows over the workspace background). syncNodeUiDevLightingLevels
// sets them from their definitions; these are only the values before it runs.
var nodeGraphJackActiveLight = 1;
var nodeGraphJackInactiveLight = 0.55;
// A jack below full light keeps at least this much of its colour's own saturation (HSV), so a dim red
// jack still reads red and a dim blue one blue (a white jack stays grey).
const NODE_JACK_MIN_SATURATION = 0.8;

// The workspace background under the plates right now (it darkens with the room dimmer), read once a
// frame. A see-through jack showed the module's stroke light (which follows loudness) through its ring
// and the hole it cuts in the plate, so inlets / outlets brightened and dimmed with loudness. A jack
// below full light is drawn opaque instead: its ring premixed over this colour, and the hole filled
// with it (the plate shader, jack flag `backdrop`).
let nodeGraphGlGraphJackBackdropCache = null;
function nodeGraphGlGraphJackBackdrop() {
  if (nodeGraphGlGraphJackBackdropCache) return nodeGraphGlGraphJackBackdropCache;
  let rgb = [0, 0, 0];
  const el = typeof document !== "undefined" ? document.getElementById("nodeGraphWorkspace") : null;
  const css = el ? String(getComputedStyle(el).backgroundColor || "") : "";
  const srgb = css.match(/color\(\s*srgb\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)/);
  if (srgb) rgb = [Number(srgb[1]), Number(srgb[2]), Number(srgb[3])];
  else {
    const parsed = nodeGraphGlGraphParseCssColor(css, null);
    if (parsed) rgb = [parsed[0], parsed[1], parsed[2]];
  }
  nodeGraphGlGraphJackBackdropCache = rgb.map((v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0));
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => { nodeGraphGlGraphJackBackdropCache = null; });
  else nodeGraphGlGraphJackBackdropCache = null;
  return nodeGraphGlGraphJackBackdropCache || rgb;
}

// A jack ring at `light` (0..1): its own colour at 1; below, its colour shown that far over the
// workspace background, opaque, keeping at least NODE_JACK_MIN_SATURATION of the colour's saturation.
function nodeGraphGlGraphJackRing(rgba, light) {
  const a = Math.max(0, Math.min(1, Number(light) || 0));
  if (a >= 1) return [rgba[0], rgba[1], rgba[2], 1];
  const bg = nodeGraphGlGraphJackBackdrop();
  let m = [0, 1, 2].map((i) => bg[i] + (rgba[i] - bg[i]) * a);
  const hsv = (c) => {
    const hi = Math.max(c[0], c[1], c[2]);
    const lo = Math.min(c[0], c[1], c[2]);
    return { hi, lo, s: hi > 0 ? (hi - lo) / hi : 0 };
  };
  const own = hsv(rgba);
  const mixed = hsv(m);
  const floor = own.s * NODE_JACK_MIN_SATURATION;
  if (mixed.hi > 0 && mixed.s < floor && own.hi > own.lo) {
    // Same brightness (HSV value) and hue as the colour, saturation raised to the floor.
    m = [0, 1, 2].map((i) => mixed.hi * (1 - floor * (own.hi - rgba[i]) / (own.hi - own.lo)));
  }
  return [m[0], m[1], m[2], 1];
}

// A connected jack lights its stroke in its own colour. An outlet and the inlet it feeds keep their
// own colours, so a colour change along a cable shows at the jacks.
function nodeGraphGlGraphLitStroke(rgba) {
  return nodeGraphGlGraphJackRing(rgba, Math.max(0, Number(nodeGraphJackActiveLight) || 0));
}

// An unconnected jack: its colour at the "inactive jack light".
function nodeGraphGlGraphUnlitStroke(rgba) {
  return nodeGraphGlGraphJackRing(rgba, Math.max(0, Number(nodeGraphJackInactiveLight) || 0));
}

// mode: "" = the module plate; "dim" = the ambient-light darkening of that plate's body (black fill
// at alpha `dark`, no stroke: the stroke band and jack rings are left alone, so the stroke and its
// loudness animation keep full strength under the dimmer); "emit" = only the stroke (and jack rings).
// Soft light coming out of a module's stroke: one shape per module whose shader fades the light out
// smoothly from the edge (like the module lights in the heatmap, but in the stroke colour). Their colour and strength are resolved at draw time (renderer, `glow`), so they follow the
// module's stroke animation on every replayed frame.
// Module text (and the rest of a module body) stays at least this visible however dark the room is.
const NODE_TEXT_FLOOR = 0.25;
// A module face (slider wells and fills) is a weak light source: this much of its brightness holds in
// a fully dark room.
const NODE_FACE_LIGHT = 0.6;
// Pencil drawings stay at least this bright however dark the room is.
const NODE_DRAWING_FLOOR = 0.9;
// Smooth light out of a module's stroke: falloff radius in screen px, and its peak strength at the edge.
const NODE_STROKE_GLOW_REACH_PX = 16;
// The module glow (stroke light) reaches as far as a module heatmap of this spread would: 100% on the module glow spread is this.
const NODE_GLOW_BASE_SPREAD = 0.1;
const NODE_STROKE_GLOW_ALPHA = 0.85;
// Cables never go fully dark with the room: this much of them stays visible at full dark.
const NODE_CABLE_FLOOR = 0.35;
// UI Dev "lighting: wires": how much light the cables and, apart, their end dots keep in a fully dark
// room (0 = black "shadow" wires, 1 = not dimmed). syncNodeUiDevLightingLevels sets them from their
// definitions; the room floor above stays the default.
var nodeGraphWireDarkLight = NODE_CABLE_FLOOR;
var nodeGraphWireDotDarkLight = NODE_CABLE_FLOOR;
// UI Dev "lighting: wire dots": end dot brightness when lit (1 = its colour, 0 = black, >1 lifts toward white).
var nodeGraphWireDotLitLight = 1;

// Colour of a wire end dot right now: its lit brightness times the light it keeps in the room. The colour
// goes toward black (alpha kept, so a dark dot is a black dot, not a hole); above 1 it lifts toward white.
function nodeGraphGlGraphWireDotLight() {
  const lit = Number(nodeGraphWireDotLitLight);
  return Math.max(0, Number.isFinite(lit) ? lit : 1) * nodeGraphGlGraphWireLight(true);
}

function nodeGraphGlGraphWireDotRgba(rgba) {
  const light = nodeGraphGlGraphWireDotLight();
  if (!rgba || !(light > 1)) return nodeGraphGlGraphShadeRgba(rgba, light);
  const lift = Math.min(1, light - 1);
  return [rgba[0] + (1 - rgba[0]) * lift, rgba[1] + (1 - rgba[1]) * lift, rgba[2] + (1 - rgba[2]) * lift, rgba.length > 3 ? rgba[3] : 1];
}

// Brightness (0..1) a cable (dot = true: a wire end dot) keeps in the room right now. The colour goes
// toward black; the alpha is kept, so a dark cable is a shadow, not a fade-out.
function nodeGraphGlGraphWireLight(dot) {
  if (nodeGraphGlGraphState.view || typeof nodeGraphRoomAmbientDark !== "function") return 1;
  const dark = Math.max(0, Math.min(1, nodeGraphRoomAmbientDark()));
  const keep = Math.max(0, Math.min(1, Number(dot ? nodeGraphWireDotDarkLight : nodeGraphWireDarkLight)));
  return Math.max(Number.isFinite(keep) ? keep : NODE_CABLE_FLOOR, 1 - dark);
}

function nodeGraphGlGraphShadeRgba(rgba, light) {
  if (!rgba || !(light < 1)) return rgba;
  const k = Math.max(0, light);
  return [rgba[0] * k, rgba[1] * k, rgba[2] * k, rgba.length > 3 ? rgba[3] : 1];
}

function nodeGraphGlGraphDrawStrokeGlow(layer, plates, toX, toY, zoom, camera, borderOn, borderIdle) {
  if (!layer || typeof nodeGraphGlLinesModuleOutline !== "function") return;
  const look = typeof nodeGraphModulePlateLook === "function" ? nodeGraphModulePlateLook() : null;
  const reach = NODE_STROKE_GLOW_REACH_PX / (camera ? Math.max(zoom, 1e-3) : 1); // screen px -> batch units
  for (let i = 0; i < plates.length; i += 1) {
    const plate = plates[i];
    const x = Math.round(toX(plate.x));
    const y = Math.round(toY(plate.y));
    const w = Math.max(1, Math.round(plate.w * (camera ? 1 : zoom)));
    const h = Math.max(1, Math.round(plate.h * (camera ? 1 : zoom)));
    const selected = typeof nodeGraphNodeElement === "function"
      && nodeGraphNodeElement(plate.id)?.classList.contains("selected");
    const base = selected ? borderOn : borderIdle;
    const round = look
      ? [look.topRadius * (camera ? 1 : zoom), look.topShape, look.bottomRadius * (camera ? 1 : zoom), look.bottomShape, (look.strokeTopRadius ?? look.topRadius) * (camera ? 1 : zoom)]
      : null;
    // One smooth glow shape per module (mode 4): exponential falloff outside the plate.
    nodeGraphGlLinesModuleOutline(layer, x, y, w, h, reach, base, [], [0, 0, 0, 0], null, round, plate.id, selected === true, 4, NODE_STROKE_GLOW_ALPHA);
  }
}

/**
 * Jack cutouts through a module's display picture, in world units: the same hole the plate shader cuts
 * (radius minus the rim width, inner half only), so the display, plate and stroke are cut by one shape.
 */
function nodeGraphGlGraphJackHoles(jacks, plate, plateStyle, camera, device) {
  const strokeCss = Number.parseFloat(plateStyle.getPropertyValue("--node-module-idle-stroke-width")) || 1;
  const zoom = camera?.zoom > 0 ? camera.zoom : 1;
  const k = Math.max(0.0001, zoom * device);
  const rimPx = Math.max(1, Math.floor(strokeCss * k + 0.5));
  const rimWorld = rimPx / k;
  // The plate's walls snapped to whole screen pixels, as the plate shader does; a wall jack's centre is the
  // snapped wall plus one stroke width outward.
  const camX = camera?.x || 0;
  const wallMinPx = plate ? Math.ceil((plate.x - camX) * k - 0.5) : 0;
  const wallMaxPx = plate ? Math.max(Math.ceil((plate.x + plate.w - camX) * k - 0.5), wallMinPx + 1) : 0;
  const holes = [];
  for (let i = 0; i < jacks.length && holes.length < 16; i += 1) {
    const jack = jacks[i];
    if (jack.rail || !nodeGraphGlGraphIoJackShown(jack)) continue;
    const r = Math.max(0, jack.r - rimWorld);
    if (!(r > 0)) continue;
    const side = jack.io === "output" ? -1 : 1;
    let x = jack.x;
    if (plate) {
      const wallPx = side > 0 ? wallMinPx : wallMaxPx;
      if (Math.abs((x - camX) * k - wallPx) < (jack.r * k + rimPx + 1)) x = camX + (wallPx - side * rimPx) / k;
    }
    holes.push({ x, y: jack.y, r: jack.square ? -r : r, side });
  }
  return holes;
}

/** The colour of a module's display plate (black when it has none), for panels that should look part of it. */
function nodeGraphGlGraphDisplayPlateColor(id) {
  const face = (nodeGraphGlGraphState.displays || []).find((d) => d.id === id);
  const plateCss = face?.canvas?._wfGlSession?.plateCss;
  return plateCss ? nodeGraphGlGraphParseCssColor(plateCss, [0, 0, 0, 1]) : [0, 0, 0, 1];
}

/**
 * The IO strip (a one-row band at the top of the shell, between the title and the display) gets the display's
 * colour, so it reads as part of the display. [y0, y1, r, g, b, a] in world y, or null.
 */
function nodeGraphGlGraphIoStrip(id) {
  const cfg = typeof nodeGraphIoViewConfig === "function" ? nodeGraphIoViewConfig() : null;
  if (!cfg || !cfg.strip || !nodeGraphGlGraphIoOverlay(id)) return null;
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
  const pitch = nodeGraphGlGraphJackDiameter();
  const target = el?.querySelector(":scope > .node-solid-module-shell");
  const box = target && !target.hidden ? nodeGraphGlGraphWorldBox(target) : null;
  if (!box || box.h < pitch) return null;
  // One pixel longer than the strip, under the display: the display's edge is not pixel-snapped like this band, and a
  // sub-pixel gap between two black areas shows the plate colour as a thin line.
  // The strip takes the module's own display colour (a display's plate is not always pure black).
  const col = nodeGraphGlGraphDisplayPlateColor(id);
  return [box.y, box.y + pitch + 1, col[0], col[1], col[2], 1];
}

/**
 * A jack is drawn unless the IO view has jacks off; the pills (pseudo-jacks) are always drawn as cutouts. The IO view
 * only collapses the IO of modules that have the pill strip (the display layout). A module without it (Portal, Meta
 * In / Out, Voice jacks, Metamodule, Group: title + jacks only) has no pill to stand for its jacks, so it keeps them.
 */
function nodeGraphGlGraphIoJackShown(jack) {
  if (!jack) return false;
  if (jack.pill || !nodeGraphGlGraphIoJacksOff()) return true;
  // Looked up once per module per rebuild: this runs for every jack on every draw.
  const cache = nodeGraphGlGraphState.ioOverflow || (nodeGraphGlGraphState.ioOverflow = new Map());
  const key = "collapses:" + jack.id;
  if (!cache.has(key)) cache.set(key, nodeGraphGlGraphIoOverlay(jack.id));
  return !cache.get(key);
}

/** The IO view has the jack cutouts switched off (View A). */
function nodeGraphGlGraphIoJacksOff() {
  const cfg = typeof nodeGraphIoViewConfig === "function" ? nodeGraphIoViewConfig() : null;
  return Boolean(cfg && cfg.jacks === false);
}

/** Resolved jack diameter in CSS px (--node-port-diameter is a calc()/round() expression). */
function nodeGraphGlGraphJackDiameter() {
  const host = document.getElementById("nodeGraphWorkspace");
  if (!host) return 15;
  let probe = host.querySelector(":scope > .node-port-diameter-probe");
  if (!probe) {
    probe = document.createElement("div");
    probe.className = "node-port-diameter-probe";
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:var(--node-port-diameter);height:0;";
    host.append(probe);
  }
  return Number.parseFloat(getComputedStyle(probe).width) || 15;
}

/**
 * IO overflow. A wall edge that has more jacks than fit down the module (jack pitch = diameter). Returns
 * { input?, output? } with, per crowded edge, every port on that edge (x, y from the module geometry), the pitch and
 * the module's bottom. null when nothing overflows.
 */
function nodeGraphGlGraphIoOverflow(id) {
  const cache = nodeGraphGlGraphState.ioOverflow || (nodeGraphGlGraphState.ioOverflow = new Map());
  if (cache.has(id)) return cache.get(id);
  let result = null;
  const geo = nodeGraphGlGraphGeometry(id);
  if (geo?.box && Array.isArray(geo.ports) && nodeGraphGlGraphIoOverlay(id)) {
    const pitch = nodeGraphGlGraphJackDiameter();
    for (const io of ["input", "output"]) {
      const ports = geo.ports.filter((p) => p.visible !== false && p.io === io).sort((a, b) => a.y - b.y);
      if (ports.length < 2) continue;
      const top = ports[0].y - pitch / 2;
      const bottom = geo.box.y + geo.box.h;
      const capacity = Math.max(1, Math.floor((bottom - top + 0.5) / pitch));
      if (ports.length <= capacity) continue;
      result = result || {};
      result[io] = { ports, pitch, bottom };
    }
  }
  cache.set(id, result);
  return result;
}

/**
 * View B shows every jack at once: a crowded edge is always open (one panel under the module's bottom edge).
 * Returns { id, io, auto } for a crowded edge in View B, else null (View A never opens one).
 */
function nodeGraphGlGraphIoExpanded(id, io) {
  const cfg = typeof nodeGraphIoViewConfig === "function" ? nodeGraphIoViewConfig() : null;
  if (cfg && cfg.jacks && io && nodeGraphGlGraphIoOverflow(id)?.[io]) return { id, io, auto: true };
  return null;
}

/** Every open IO list: in View B every crowded edge. */
function nodeGraphGlGraphIoActiveRegions() {
  const out = [];
  const cfg = typeof nodeGraphIoViewConfig === "function" ? nodeGraphIoViewConfig() : null;
  if (!cfg || !cfg.jacks) return out;
  for (const plate of nodeGraphGlGraphState.plates || []) {
    const overflow = nodeGraphGlGraphIoOverflow(plate.id);
    if (!overflow) continue;
    for (const io of ["input", "output"]) {
      if (!overflow[io]) continue;
      const reg = nodeGraphGlGraphIoExpandedRegion(plate.id, io);
      if (reg) out.push({ ...reg, auto: true });
    }
  }
  return out;
}

/**
 * View A: the compacted IO. Each module has one pill per side (inputs left, outputs right) in the strip between the
 * title and the display. Returns { input?, output? }, each { x, y, count }; null when the view has no pills. count is
 * not shown: it only lets a side with one jack start that jack's wire on a press (node-graph-io-view.js). A module
 * whose strip cannot be measured has no pills (its cables keep to the real jacks: a position is never guessed).
 */
function nodeGraphGlGraphIoPills(id) {
  const cfg = typeof nodeGraphIoViewConfig === "function" ? nodeGraphIoViewConfig() : null;
  if (!cfg || !cfg.pills || !nodeGraphGlGraphIoOverlay(id)) return null;
  const cache = nodeGraphGlGraphState.ioOverflow || (nodeGraphGlGraphState.ioOverflow = new Map());
  const key = "pills:" + id;
  if (cache.has(key)) return cache.get(key);
  let result = null;
  const geo = nodeGraphGlGraphGeometry(id);
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
  const shell = el?.querySelector(":scope > .node-solid-module-shell");
  const shellBox = shell && !shell.hidden ? nodeGraphGlGraphWorldBox(shell) : null;
  const pitch = nodeGraphGlGraphJackDiameter();
  if (geo?.box && Array.isArray(geo.ports) && shellBox && shellBox.h >= pitch) {
    for (const io of ["input", "output"]) {
      const ports = geo.ports.filter((p) => p.visible !== false && p.io === io).sort((a, b) => a.y - b.y);
      if (!ports.length) continue;
      result = result || {};
      // Lit (its dot shows) when a jack on this side has a cable.
      // Looked up on this side's own column: a module can have an input and an output of the same name.
      const connected = ports.some((p) => Boolean(
        el?.querySelector(`.node-io-column.${io} .node-port[data-port="${CSS.escape(String(p.port))}"]`)?.classList.contains("connected-port"),
      ));
      result[io] = { x: ports[0].x, y: shellBox.y + pitch / 2, count: ports.length, connected };
    }
  }
  if (!result && !nodeGraphGlGraphState.view && el?.querySelector(".node-io-column .node-port")
    && !(geo?.box && Array.isArray(geo.ports) && geo.ports.length && shellBox)) {
    // A module that was just added is rebuilt before its layout and jack positions are published (one frame after
    // the layout). Without them it has no pills, and nothing else would rebuild it afterwards: it stayed without IO
    // until something else redrew. Remember it; nodeGraphGlGraphPillsGeometryReady rebuilds once its geometry lands.
    (nodeGraphGlGraphState.pillsPending || (nodeGraphGlGraphState.pillsPending = new Set())).add(String(id));
  }
  cache.set(key, result);
  return result;
}

/**
 * The module's geometry was just published (nodeGraphModuleGeometryPublishFromDom). When the last rebuild had to
 * leave this module without its IO pills because it could not be measured yet, rebuild once now so they appear.
 * One rebuild per frame however many modules finish together; no timer.
 */
function nodeGraphGlGraphPillsGeometryReady(id) {
  const state = nodeGraphGlGraphState;
  if (!state.pillsPending || !state.pillsPending.delete(String(id))) return;
  if (state.pillsRebuildFrame) return;
  state.pillsRebuildFrame = window.requestAnimationFrame(() => {
    state.pillsRebuildFrame = 0;
    if (typeof nodeGraphGlGraphPaint !== "function") return;
    if (typeof nodeGraphPortCenterCacheBegin === "function") nodeGraphPortCenterCacheBegin();
    try { nodeGraphGlGraphPaint({}); }
    finally { if (typeof nodeGraphPortCenterCacheEnd === "function") nodeGraphPortCenterCacheEnd(); }
  });
}

/** Where a cable to a jack that lives in a pill ends: the pill. null when the jack is drawn where it is. */
function nodeGraphGlGraphIoPillPoint(node, port, io) {
  const side = nodeGraphGlGraphIoPills(node)?.[io];
  return side ? { x: side.x, y: side.y } : null;
}

/** An open list's box and its full labels (CSS px, world units). */
function nodeGraphGlGraphIoExpandedRegion(id, io) {
  const edge = nodeGraphGlGraphIoOverflow(id)?.[io];
  if (!edge) return null;
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(id) : null;
  const side = io === "output" ? -1 : 1;
  const r = edge.pitch / 2;
  const labels = edge.ports.map((p) => {
    const row = el?.querySelector(`.node-io-column.${io} .node-port[data-port="${CSS.escape(p.port)}"]`)?.closest(".node-io-row");
    return String(row?.querySelector(".node-io-label")?.textContent || p.port).replace(/\s+/g, " ").trim();
  });
  const longest = labels.reduce((m, s) => Math.max(m, s.length), 1);
  const width = r * 2 + longest * 7.4 + r;
  const wallX = edge.ports[0].x;
  const x0 = side > 0 ? wallX : wallX - width;
  return {
    id, io, side, r, labels, ports: edge.ports, wallX, width, bottom: edge.bottom,
    x0, x1: x0 + width,
    y0: edge.ports[0].y - r,
    y1: edge.ports[edge.ports.length - 1].y + r,
  };
}

/**
 * Every jack of an open list with its full name, drawn with its module's group: modules in front of this one cover
 * it, modules behind it do not. `plates` = the plates of the group being drawn.
 */
function nodeGraphGlGraphDrawIoExpanded(batch, toX, toY, zoom, plates) {
  const ids = new Set((plates || []).map((p) => p.id));
  const regions = nodeGraphGlGraphIoActiveRegions().filter((reg) => ids.has(reg.id));
  if (!regions.length) return;
  const layer = nodeGraphGlLinesLayer(batch);
  if (!layer) return;
  for (const reg of regions) {
    const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(reg.id) : null;
    nodeGraphGlGraphDrawIoRegion(layer, reg, el, toX, toY, zoom);
  }
}

function nodeGraphGlGraphDrawIoRegion(layer, reg, el, toX, toY, zoom) {
  // An always-open edge (View B) is one panel: it starts at the top of the first jack that does not fit inside the
  // module (that row and every row below it), in the display's colour, so it reads as part of the same object. The
  // module draws the jacks above it.
  let top = reg.y0;
  if (reg.auto && Number.isFinite(reg.bottom)) {
    const first = reg.ports.find((q) => q.y + reg.r > reg.bottom + 0.5);
    if (!first) return;
    top = first.y - reg.r;
  }
  if (top >= reg.y1) return;
  const back = nodeGraphGlGraphDisplayPlateColor(reg.id);
  nodeGraphGlLinesRect(layer, toX(reg.x0), toY(top), reg.width * zoom, (reg.y1 - top) * zoom, [back[0], back[1], back[2], 1]);
  for (let i = 0; i < reg.ports.length; i += 1) {
    const p = reg.ports[i];
    if (p.y < top) continue;
    const cx = toX(p.x);
    const cy = toY(p.y);
    const r = reg.r * zoom;
    const color = typeof nodeGraphPortWireColor === "function" ? nodeGraphPortWireColor(reg.id, p.port, reg.io) : "";
    const base = nodeGraphGlGraphParseCssColor(color, nodeGraphGlGraphCssColor(color));
    const lit = nodeGraphGlGraphPortConnected(el, p.port);
    const rgba = lit ? nodeGraphGlGraphLitStroke(base) : nodeGraphGlGraphUnlitStroke(base);
    const side = reg.side;
    const arc = [];
    for (let s = 0; s <= 20; s += 1) {
      const a = -Math.PI / 2 + (Math.PI * s) / 20;
      arc.push(cx + side * (r - 0.5) * Math.cos(a), cy + (r - 0.5) * Math.sin(a));
    }
    nodeGraphGlLinesPolyline(layer, arc, Math.max(0.5, zoom * 0.5), 0.75, rgba);
    if (typeof nodeGraphGlLinesText === "function") {
      nodeGraphGlLinesText(layer, reg.labels[i], cx + side * (r + 4 * zoom), cy, nodeGraphGlGraphTextOpts({
        px: Math.max(1, 13 * zoom),
        rgba: [1, 1, 1, 1],
        align: side > 0 ? "left" : "right",
        baseline: "middle",
        weight: 400,
      }));
    }
  }
}

/** The pill's contents: a dot inside its jack cutout (the cutout itself is a pseudo-jack) when a jack on that side has a
 *  cable. No count is drawn: the cutout already says the IO is collapsed. */
function nodeGraphGlGraphDrawPill(batch, pill, toX, toY, zoom) {
  const cx = toX(pill.x);
  const cy = toY(pill.y);
  const r = pill.r * zoom;
  const accent = [0.45, 0.62, 1, 1];
  if (pill.connected) nodeGraphGlLinesDot(batch, cx, cy, r * 0.42, 0.75, accent);
}

/** Module opted in to drawing its jacks and labels over its display (definition.ioOverlay). */
function nodeGraphGlGraphIoOverlay(id) {
  const type = typeof nodeGraphPatchNode === "function" ? nodeGraphPatchNode(id)?.type : "";
  return Boolean(type && typeof nodeGraphModuleUsesLayoutB === "function" && nodeGraphModuleUsesLayoutB(type));
}

function nodeGraphGlGraphDrawPlate(batch, plate, toX, toY, zoom, cssW, cssH, plateStyle, borderOn, borderIdle, mode = "", dark = 0) {
  const x = toX(plate.x);
  const y = toY(plate.y);
  const w = plate.w * zoom;
  const h = plate.h * zoom;
  if (!batch?.camera) {
    if (x + w < 0 || y + h < 0 || x > cssW || y > cssH) return;
  }
  const strokeW = Number.parseFloat(plateStyle.getPropertyValue("--node-module-idle-stroke-width")) || 1;
  const edge = strokeW * zoom;
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  const w0 = Math.max(1, Math.round(w));
  const h0 = Math.max(1, Math.round(h));
  const selected = typeof nodeGraphNodeElement === "function"
    && nodeGraphNodeElement(plate.id)?.classList.contains("selected");
  let color = selected ? borderOn : borderIdle;
  // The dim covers the body only. Its stroke is transparent: darkening the stroke band and then
  // redrawing a translucent stroke over it left the (loudness-animated) stroke dimmed by the room.
  if (mode === "dim" || mode === "rim") color = [0, 0, 0, 0];
  // "shine": the module reflecting the mouse lamp, in its own stroke colour (strongest near the lamp).
  if (mode === "shine") color = [color[0], color[1], color[2], 0.5];
  const plateJacks = [];
  const allJacks = nodeGraphGlGraphState.chrome?.jacks || [];
  for (let j = 0; j < allJacks.length; j += 1) {
    const jack = allJacks[j];
    if (jack.id !== plate.id || jack.rail) continue;
    // The plate keeps its jack notches, so its stroke wraps each jack instead of crossing it; the display is
    // cut the same way afterwards (nodeGraphGlGraphDrawJackHalves). The IO view can switch jacks off.
    if (!nodeGraphGlGraphIoJackShown(jack)) continue;
    // Connected, or a wire is being dragged out of it right now.
    const lit = jack.lit || nodeGraphGlGraphJackDragging(jack);
    plateJacks.push({
      x: toX(jack.x),
      y: toY(jack.y),
      r: jack.r * zoom,
      // Stroke only: a connected jack draws its stroke at the active jack light, an unconnected one
      // at the inactive jack light (UI Dev "lighting: jacks").
      rgba: mode === "dim" || mode === "shine"
        ? [0, 0, 0, 0]
        : (lit ? nodeGraphGlGraphLitStroke(jack.rgba) : nodeGraphGlGraphUnlitStroke(jack.rgba)),
      square: jack.square === true,
      inlet: jack.inlet === true,
      // Below full light: the plate shader fills the hole this jack cuts in the plate with the workspace
      // background, so the module's stroke light (it follows loudness) does not show through.
      backdrop: mode === "" && (lit ? Number(nodeGraphJackActiveLight) : Number(nodeGraphJackInactiveLight)) < 1
        ? nodeGraphGlGraphJackBackdrop() : null,
    });
  }
  if (typeof nodeGraphGlLinesModuleOutline === "function") {
    const cuts = typeof nodeGraphModuleRailBorderCuts === "function" ? nodeGraphModuleRailBorderCuts(batch, plate, toX, toY, zoom) : null;
    const look = typeof nodeGraphModulePlateLook === "function" ? nodeGraphModulePlateLook() : null;
    const round = look
      ? [look.topRadius * zoom, look.topShape, look.bottomRadius * zoom, look.bottomShape, (look.strokeTopRadius ?? look.topRadius) * zoom]
      : null;
    const fill = mode === "rim" ? [0, 0, 0, 0] : mode === "dim" ? [0, 0, 0, dark]
      : (mode === "emit" ? [0, 0, 0, 0]
        : (mode === "shine" ? [color[0], color[1], color[2], 0.28] : plate.fill));
    nodeGraphGlLinesModuleOutline(batch, x0, y0, w0, h0, edge, color, plateJacks, fill, cuts, round, mode === "dim" || mode === "shine" ? "" : plate.id, selected === true, mode === "dim" ? true : (mode === "shine" ? 2 : (mode === "rim" ? 5 : false)), undefined, mode === "" ? nodeGraphGlGraphIoStrip(plate.id) : null);
  }
}

// Keypad look from the face's inline vars (nodeGraphKeypadApplyLayout and
// nodeGraphKeypadSyncLookPixels write them), falling back to keypad-ui.css.
function nodeGraphGlGraphKeypadLook(face) {
  const style = face?.style;
  const read = (name, fallback) => String(style?.getPropertyValue(name) || "").trim() || fallback;
  const color = (name, fallback) => nodeGraphGlGraphParseCssColor(read(name, fallback), nodeGraphGlGraphCssColor(fallback));
  const number = (name, fallback) => {
    const n = Number.parseFloat(read(name, ""));
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    background: color("--node-keypad-background-color", "#000000"),
    button: color("--node-keypad-button-color", "#f4f2e2"),
    hover: color("--node-keypad-hover-color", "#c7edea"),
    down: color("--node-keypad-down-color", "#ffffff"),
    text: color("--node-keypad-text-color", "#1f1f1f"),
    stroke: color("--node-keypad-stroke-color", "#e2dcc7"),
    // Fractions, not cached px: the draw sizes them from the key it draws, so a
    // Size / Width / Height drag never leaves the corners sized for the old key.
    strokeT: typeof nodeGraphKeypadClampStroke === "function"
      ? nodeGraphKeypadClampStroke(face?.dataset?.keypadStroke)
      : Math.max(0, Math.min(1, Number(face?.dataset?.keypadStroke) || 0)),
    rounding: Math.max(0, Math.min(100, Number(face?.dataset?.keypadRounding) || 0)),
    // Smootherstep edge width, CSS px (Display Settings Smoothing).
    smoothing: Number.isFinite(Number.parseFloat(face?.dataset?.keypadSmoothing))
      ? Math.max(0, Number.parseFloat(face.dataset.keypadSmoothing))
      : 1,
    textSize: Math.max(0, number("--node-keypad-text-size", 0.87708066581306)),
    weight: number("--node-keypad-text-weight", 900),
    family: read("--node-keypad-font", "\"Thasadith\", sans-serif"),
  };
}

function nodeGraphGlGraphDrawOver(batch, draw) {
  if (!batch) return;
  batch._over = true;
  draw();
  batch._over = false;
}

function nodeGraphGlGraphSeedCell(el, toX, toY, zoom) {
  const box = nodeGraphGlGraphWorldBox(el);
  if (!box) return null;
  return { x: toX(box.x), y: toY(box.y), w: box.w * zoom, h: box.h * zoom };
}

function nodeGraphGlGraphDrawSeedBar(batch, cx, cy, w, h, ink) {
  nodeGraphGlLinesRect(batch, cx - w * 0.5, cy - h * 0.5, w, h, ink);
}

function nodeGraphGlGraphDrawSeedDie(batch, cell, ink) {
  const side = Math.min(cell.w, cell.h) * 0.62;
  const stroke = Math.max(1, Math.min(cell.w, cell.h) * 0.07);
  const x = cell.x + (cell.w - side) * 0.5;
  const y = cell.y + (cell.h - side) * 0.5;
  nodeGraphGlLinesRect(batch, x, y, side, stroke, ink);
  nodeGraphGlLinesRect(batch, x, y + side - stroke, side, stroke, ink);
  nodeGraphGlLinesRect(batch, x, y, stroke, side, ink);
  nodeGraphGlLinesRect(batch, x + side - stroke, y, stroke, side, ink);
  const r = side * 0.08;
  const pips = [
    [0.24, 0.24], [0.76, 0.24], [0.5, 0.5], [0.24, 0.76], [0.76, 0.76],
  ];
  if (typeof nodeGraphGlLinesDot !== "function") return;
  for (let i = 0; i < pips.length; i += 1) {
    nodeGraphGlLinesDot(batch, x + side * pips[i][0], y + side * pips[i][1], r, 0.7, ink);
  }
}

function nodeGraphGlGraphDrawSeeds(batch, toX, toY, zoom, cssW, cssH) {
  const seeds = nodeGraphGlGraphState.chrome?.seeds || [];
  if (!seeds.length) return;
  const line = nodeGraphGlGraphState.chrome?.seedLine || [0.23, 0.26, 0.28, 1];
  // World boxes come from the rebuild (no layout reads per present).
  const cell = (box) => (box ? { x: toX(box.x), y: toY(box.y), w: box.w * zoom, h: box.h * zoom } : null);
  for (let i = 0; i < seeds.length; i += 1) {
    const seed = seeds[i];
    const host = cell(seed);
    if (!host || nodeGraphGlGraphOutside(host.x, host.y, host.w, host.h, cssW, cssH)) continue;
    const valueEl = seed.valueEl;
    const { dice, plus, minus } = seed;
    const valueCell = cell(seed.readoutBox);
    const diceCell = cell(seed.diceBox);
    const plusCell = cell(seed.plusBox);
    const minusCell = cell(seed.minusBox);
    const hoverCell = (dice?.matches?.(":hover") && diceCell)
      || (plus?.matches?.(":hover") && plusCell)
      || (minus?.matches?.(":hover") && minusCell)
      || null;
    const text = String(valueEl?.textContent || "").replace(/\s+/g, " ").trim();
    // The seed fit writes an inline size per value; else the rebuild's computed size.
    const cssPx = Number.parseFloat(valueEl?.style?.fontSize || "") || seed.valuePx || 0;
    nodeGraphGlGraphDrawSeedWidget(batch, { host, value: valueCell, dice: diceCell, plus: plusCell, minus: minusCell }, text, zoom, { hoverCell, cssPx, line });
  }
}

/**
 * The one seed widget: [code][die][+][-] (screen px cells). Every seed /
 * random control draws through this (param rows and hand-written faces).
 */
function nodeGraphGlGraphDrawSeedWidget(batch, cells, text, zoom, opts = {}) {
  const ink = [0.98, 0.992, 1, 0.92];
  const well = [0.031, 0.043, 0.051, 1];
  const line = opts.line || nodeGraphGlGraphState.chrome?.seedLine || [0.23, 0.26, 0.28, 1];
  const hover = [1, 1, 1, 0.08];
  const { host, value: valueCell, dice: diceCell, plus: plusCell, minus: minusCell } = cells;
  const hoverCell = opts.hoverCell || null;
  const cssPx = opts.cssPx || 0;
  nodeGraphGlGraphDrawOver(batch, () => {
    nodeGraphGlLinesRect(batch, host.x, host.y, host.w, host.h, well);
    const stroke = Math.max(1, zoom);
    nodeGraphGlLinesRect(batch, host.x, host.y, host.w, stroke, line);
    nodeGraphGlLinesRect(batch, host.x, host.y + host.h - stroke, host.w, stroke, line);
    nodeGraphGlLinesRect(batch, host.x, host.y, stroke, host.h, line);
    nodeGraphGlLinesRect(batch, host.x + host.w - stroke, host.y, stroke, host.h, line);
    const split = (cell) => {
      if (!cell) return;
      nodeGraphGlLinesRect(batch, cell.x, cell.y, stroke, cell.h, line);
    };
    split(diceCell);
    split(plusCell);
    split(minusCell);
    if (hoverCell) {
      nodeGraphGlLinesRect(batch, hoverCell.x, hoverCell.y, hoverCell.w, hoverCell.h, hover);
    }
    if (diceCell) nodeGraphGlGraphDrawSeedDie(batch, diceCell, ink);
    const bar = (cell, cross) => {
      if (!cell) return;
      const t = Math.max(1, Math.min(cell.w, cell.h) * 0.09);
      const len = Math.min(cell.w, cell.h) * 0.62;
      const cx = cell.x + cell.w * 0.5;
      const cy = cell.y + cell.h * 0.5;
      nodeGraphGlGraphDrawSeedBar(batch, cx, cy, len, t, ink);
      if (cross) nodeGraphGlGraphDrawSeedBar(batch, cx, cy, t, len, ink);
    };
    bar(minusCell, false);
    bar(plusCell, true);
  });
  if (text && valueCell && typeof nodeGraphGlLinesText === "function") {
    const pad = Math.max(2, valueCell.h * 0.12) + 4 * zoom;
    const fillPx = Math.max(
      6,
      Math.min((valueCell.h - pad * 2) / 0.78, (valueCell.w - pad * 2) / Math.max(1, text.length) / 0.58),
    );
    nodeGraphGlLinesText(batch, text, valueCell.x + valueCell.w * 0.5, valueCell.y + valueCell.h * 0.5, nodeGraphGlGraphTextOpts({
      px: Math.max(6, Math.min(cssPx > 4 ? cssPx * zoom : fillPx, fillPx)),
      rgba: ink,
      align: "center",
      baseline: "middle",
      weight: 600,
      family: "Consolas, \"Courier New\", monospace",
    }));
  }
}

function nodeGraphGlGraphDrawLabels(batch, toX, toY, zoom, cssW, cssH) {
  const labels = nodeGraphGlGraphState.chrome?.labels || [];
  const ink = [1, 1, 1, 1];
  for (let i = 0; i < labels.length; i += 1) {
    const label = labels[i];
    let text = String(label.el?.textContent || "").replace(/\s+/g, " ").trim();
    if (typeof nodeGraphIoViewLabelText === "function") text = nodeGraphIoViewLabelText(text);
    if (!text || typeof nodeGraphGlLinesText !== "function") continue;
    const lx = toX(label.x);
    const ly = toY(label.y);
    if (nodeGraphGlGraphOutside(lx, ly, 0, 0, cssW, cssH, 480)) continue;
    nodeGraphGlLinesText(batch, text, lx, ly, nodeGraphGlGraphTextOpts({
      px: Math.max(1, (label.fontPx || 13) * zoom),
      rgba: ink,
      align: label.align,
      baseline: "middle",
      weight: 400,
    }));
  }
}

function nodeGraphGlGraphDrawChrome(batch, toX, toY, zoom, cssW, cssH, skipLabels = false) {
  const chrome = nodeGraphGlGraphState.chrome;
  if (!chrome) return;
  // Face-cell palette (node-graph-module-face.js NodeGraphFaceInk): cellFill
  // well, cellValueFill fill, label / value ink.
  const ink = [1, 1, 1, 1];
  const labelInk = [0xcf / 255, 0xdd / 255, 0xe5 / 255, 1];
  const well = [0x0e / 255, 0x11 / 255, 0x17 / 255, 1];
  const cellFill = [0x1c / 255, 0x33 / 255, 0x4c / 255, 1];
  // Position handle: the old handle's size and shape in the face palette (choiceOn).
  const valueFill = [0x1c / 255, 0x33 / 255, 0x4c / 255, 1]; // face column fill (#1c334c)
  const ghostHost = document.getElementById("nodeGraphWorkspace");
  const hideGhost = ghostHost?.classList.contains("hide-slider-position");
  const ghostFill = chrome.ghostFill || [0.78, 0.55, 1, 0.38];
  const sliders = chrome.sliders || [];
  for (let i = 0; i < sliders.length; i += 1) {
    const slider = sliders[i];
    const screen = nodeGraphGlGraphScreenRect(slider.id, {
      x: slider.x, y: slider.y, w: slider.w, h: slider.h,
    }, toX, toY, zoom);
    const x = screen.x;
    const y = screen.y;
    const w = screen.w;
    const h = screen.h;
    if (nodeGraphGlGraphOutside(x, y, w, h, cssW, cssH)) continue;
    if (slider.readout?.closest?.(".node-seed-control, .node-parameter-row-seed")) {
      continue;
    }
    nodeGraphGlGraphDrawOver(batch, () => {
      nodeGraphGlLinesRect(batch, x, y, w, h, well);
      const readout = slider.readout;
      const divided = readout?.classList?.contains("choices-divided");
      if (divided) {
        // Switch: the selected slot's handle, inset 2 px from the slot on
        // every side (no dividers) so it reads as a movable object. Placed
        // exactly against the well (same unrounded coordinates as the well
        // rect above): rounding only the handle shifted it against the well
        // at fractional positions, taking the top gap into the bottom one.
        const cell = readout.querySelector(".node-choice-debug-cell-fill");
        const fx = Number(cell?.getAttribute("x"));
        const fw = Number(cell?.getAttribute("width"));
        if (fw > 0) {
          const gap = 2 * zoom;
          const sx0 = x + Math.max(0, fx) * zoom;
          const sx1 = x + Math.min(slider.w, Math.max(0, fx) + fw) * zoom;
          const hw = sx1 - sx0 - 2 * gap;
          const hh = h - 2 * gap;
          if (hw > 0 && hh > 0) nodeGraphGlLinesRect(batch, sx0 + gap, y + gap, hw, hh, cellFill);
        }
        nodeGraphGlGraphDrawSliderGhost(batch, readout, x, y, h, zoom, hideGhost, ghostFill);
        return;
      }
      if (slider.vertical) {
        nodeGraphGlGraphDrawSliderFillVertical(batch, readout, slider.input, x, y, w, h, hideGhost, valueFill, ghostFill);
        return;
      }
      // Generic slider: position handle only, on the face-cell well.
      // Wraparound clips it to the track and draws the overflow on the other edge.
      nodeGraphGlGraphDrawSliderHandle(batch, readout, x, y, h, zoom, slider.w, valueFill);
      nodeGraphGlGraphDrawSliderGhost(batch, readout, x, y, h, zoom, hideGhost, ghostFill);
    });
    if (slider.readout?.closest?.(".node-parameter-row.f-jack-owns-frequency")) {
      nodeGraphGlGraphDrawOver(batch, () => nodeGraphModuleFaceDrawOwnedStripes(batch, x, y, w, h, zoom));
    }
    if (slider.readout?.closest?.(".node-parameter-row.node-face-param-inactive")) {
      const stripe = typeof NODE_GRAPH_FACE_INACTIVE_STRIPE_CSS === "string"
        ? NODE_GRAPH_FACE_INACTIVE_STRIPE_CSS
        : "rgba(150, 160, 180, 0.22)";
      nodeGraphGlGraphDrawOver(batch, () => nodeGraphModuleFaceDrawOwnedStripes(batch, x, y, w, h, zoom, stripe));
    }
    // Gradient stop editing (HP-24, node-graph-gradient-page.js marks the input): a solid amber outline, static.
    if (slider.input?.dataset?.gradientEdit === "1") {
      const t = 2;
      const amber = [1, 0xd2 / 255, 0x4a / 255, 1];
      nodeGraphGlGraphDrawOver(batch, () => {
        nodeGraphGlLinesRect(batch, x, y, w, t, amber);
        nodeGraphGlLinesRect(batch, x, y + h - t, w, t, amber);
        nodeGraphGlLinesRect(batch, x, y, t, h, amber);
        nodeGraphGlLinesRect(batch, x + w - t, y, t, h, amber);
      });
    }
    if (slider.vertical && typeof nodeGraphGlLinesText === "function") {
      nodeGraphGlGraphDrawSliderStackedText(batch, slider, x, y, w, h, zoom, labelInk, ink, slider.unitInk || [127 / 255, 199 / 255, 217 / 255, 1]);
      continue;
    }
    if (typeof nodeGraphGlLinesText === "function") {
      const labelText = String(slider.labelEl?.textContent || "").replace(/\s+/g, " ").trim();
      const valueText = String(slider.valueEl?.textContent || "").replace(/\s+/g, " ").trim();
      if (labelText && slider.labelBox && slider.labelAnchor) {
        nodeGraphGlLinesText(
          batch,
          labelText,
          toX(slider.labelAnchor.x),
          toY(slider.labelBox.y + slider.labelBox.h * 0.5),
          nodeGraphGlGraphTextOpts({
            px: Math.max(8, (slider.labelPx || 12.6) * zoom),
            rgba: labelInk,
            align: slider.labelAnchor.align,
            baseline: "middle",
            weight: 400,
          }),
        );
      }
      if (valueText && slider.valueBox && slider.valueAnchor) {
        nodeGraphGlLinesText(
          batch,
          valueText,
          toX(slider.valueAnchor.x),
          toY(slider.valueBox.y + slider.valueBox.h * 0.5),
          nodeGraphGlGraphTextOpts({
            px: Math.max(8, (slider.valuePx || 13.8) * zoom),
            rgba: ink,
            align: slider.valueAnchor.align,
            baseline: "middle",
            weight: 400,
          }),
        );
      }
      const unitText = String(slider.unitEl?.textContent || "").replace(/\s+/g, " ").trim();
      if (unitText && slider.unitBox && slider.unitAnchor && !slider.unitEl.classList.contains("is-empty")) {
        const unitInk = slider.unitInk || [127 / 255, 199 / 255, 217 / 255, 1];
        nodeGraphGlLinesText(
          batch,
          unitText,
          toX(slider.unitAnchor.x),
          toY(slider.unitBox.y + slider.unitBox.h * 0.5),
          nodeGraphGlGraphTextOpts({
            px: Math.max(8, (slider.unitPx || 11) * zoom),
            rgba: unitInk,
            align: slider.unitAnchor.align,
            baseline: "middle",
            weight: 400,
          }),
        );
      }
    }
  }
  nodeGraphGlGraphDrawSeeds(batch, toX, toY, zoom, cssW, cssH);
  if (!skipLabels) nodeGraphGlGraphDrawLabels(batch, toX, toY, zoom, cssW, cssH);
  const titles = chrome.titles || [];
  for (let i = 0; i < titles.length; i += 1) {
    const title = titles[i];
    if (title.fill && title.box && typeof nodeGraphGlLinesRect === "function") {
      const screen = nodeGraphGlGraphScreenRect(title.id, title.box, toX, toY, zoom);
      const bx = screen.x;
      const by = screen.y;
      const bw = screen.w;
      const bh = screen.h;
      nodeGraphGlGraphDrawOver(batch, () => {
        nodeGraphGlLinesRect(batch, bx, by, bw, bh, title.fill);
      });
    }
    if (title.el?.dataset?.titleEditing === "1") continue;
    const text = String(title.el?.textContent || "").replace(/\s+/g, " ").trim();
    if (!text || typeof nodeGraphGlLinesText !== "function") continue;
    const tx = toX(title.x);
    const ty = toY(title.y);
    if (nodeGraphGlGraphOutside(tx, ty, 0, 0, cssW, cssH, 480)) continue;
    const chars = Math.max(1, text.length);
    const fit = Math.min(title.h * 0.62, (title.box?.w || title.h) / chars / 0.62);
    const room = Math.max(8, ((title.box?.w || 0) - 12) * zoom);
    nodeGraphGlLinesText(batch, text, tx, ty, nodeGraphGlGraphTextOpts({
      px: Math.max(8, fit * zoom),
      maxWidth: room,
      rgba: [1, 1, 1, 1],
      align: "center",
      baseline: "middle",
      weight: 400,
    }));
  }
  // Keypad: the DOM face is transparent in GL mode, so its Display Settings
  // (keypad-ui.css vars set inline by nodeGraphKeypadApplyLayout) draw here.
  const keypadList = chrome.keypads || [];
  for (let i = 0; i < keypadList.length; i += 1) {
    const pad = keypadList[i];
    const x = toX(pad.x);
    const y = toY(pad.y);
    const w = pad.w * zoom;
    const h = pad.h * zoom;
    if (nodeGraphGlGraphOutside(x, y, w, h, cssW, cssH)) continue;
    const look = nodeGraphGlGraphKeypadLook(pad.face);
    nodeGraphGlGraphDrawOver(batch, () => nodeGraphGlLinesRect(batch, x, y, w, h, look.background));
  }
  const keyList = chrome.keys || [];
  for (let i = 0; i < keyList.length; i += 1) {
    const key = keyList[i];
    if (key.face?.classList?.contains("is-empty")) continue;
    const x = toX(key.x);
    const y = toY(key.y);
    const w = key.w * zoom;
    const h = key.h * zoom;
    if (nodeGraphGlGraphOutside(x, y, w, h, cssW, cssH)) continue;
    const look = nodeGraphGlGraphKeypadLook(key.face);
    const cls = key.el?.classList;
    const down = cls?.contains("is-down") || cls?.contains("is-active");
    const hover = !down && (cls?.contains("is-hover")
      || (key.face?.dataset.keypadHoverSlot ?? null) === key.slot);
    const fill = down ? look.down : (hover ? look.hover : look.button);
    // keypad-ui.js nodeGraphKeypadSyncLookPixels, from this key's own size.
    const halfMin = Math.min(key.w, key.h) * 0.5;
    const stroke = Math.round(look.strokeT * halfMin) * zoom;
    const radius = Math.round((look.rounding / 100) * halfMin) * zoom;
    // One SDF box: the stroke sits inside the edge and shares the corner
    // curve with the fill, smootherstep edges (gl-line-renderer round rect).
    nodeGraphGlLinesRoundRect(batch, x, y, w, h, {
      radius, stroke, feather: look.smoothing, fill, strokeRgba: look.stroke,
    });
    if (key.label && typeof nodeGraphGlLinesText === "function") {
      // keypad-ui.css: font-size = text-size * min(100cqw, 100cqh) of the key's content box.
      const px = look.textSize * Math.max(0, Math.min(w, h) - stroke * 2);
      if (px >= 1) {
        nodeGraphGlLinesText(batch, key.label, x + w * 0.5, y + h * 0.5, nodeGraphGlGraphTextOpts({
          px,
          rgba: look.text,
          align: "center",
          baseline: "middle",
          weight: look.weight,
          family: look.family,
        }));
      }
    }
  }
  // Keyboard faces share state-driven GL paint, including Grid Keyboard pads.
  const keyboardList = chrome.keyboards || [];
  for (let i = 0; i < keyboardList.length; i += 1) {
    const kb = keyboardList[i];
    const x = toX(kb.x);
    const y = toY(kb.y);
    const w = kb.w * zoom;
    const h = kb.h * zoom;
    if (nodeGraphGlGraphOutside(x, y, w, h, cssW, cssH)) continue;
    const draw = kb.draw || (typeof nodeGraphKeyboardGlDraw === "function" ? nodeGraphKeyboardGlDraw : null);
    if (draw) draw(batch, kb.surface, x, y, w, h);
  }
  // Step / Smooth Graph faces are display canvases (node-graph-graph-face-gl.js),
  // composited with the module's other displays; chrome.graphs is hit-only.
}

function nodeGraphGlGraphPlateVeiled(plate) {
  const el = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(plate.id) : null;
  return Boolean(el && (el.classList.contains("bypassed")
    || el.querySelector(":scope > .node-module-under-construction")));
}

/** Veils over the bypassed / under-construction plates of `plates` (layer is made only when one is veiled). */
function nodeGraphGlGraphDrawVeils(target, plates, toX, toY, zoom) {
  if (!target || typeof nodeGraphGlLinesVeil !== "function") return;
  let layer = null;
  for (let i = 0; i < plates.length; i += 1) {
    const plate = plates[i];
    if (!nodeGraphGlGraphPlateVeiled(plate)) continue;
    layer = layer || nodeGraphGlLinesLayer(target);
    if (!layer) return;
    nodeGraphGlLinesVeil(layer, toX(plate.x), toY(plate.y), plate.w * zoom, plate.h * zoom, (typeof nodeGraphUnderConstructionSpacing === "number" ? nodeGraphUnderConstructionSpacing : 67) * zoom);
  }
}

/** Module id -> elements matching selector, from one query per present. */
function nodeGraphGlGraphElementsById(root, selector) {
  const byId = new Map();
  const found = root.querySelectorAll(selector);
  for (let i = 0; i < found.length; i += 1) {
    const id = String(found[i].closest(".dsp-node")?.dataset?.node || "");
    if (!id) continue;
    let list = byId.get(id);
    if (!list) {
      list = [];
      byId.set(id, list);
    }
    list.push(found[i]);
  }
  return byId;
}

function nodeGraphGlGraphDrawButtonCaptions(batch, toX, toY, zoom, cssW, cssH, buttons) {
  if (!batch || typeof nodeGraphGlLinesText !== "function") return;
  for (let i = 0; i < buttons.length; i += 1) {
    const button = buttons[i];
    const caption = String(button.dataset.glCaption || "").replace(/\s+/g, " ").trim();
    if (!caption) continue;
    const box = nodeGraphGlGraphWorldBox(button);
    if (!box) continue;
    const x = toX(box.x);
    const y = toY(box.y);
    const w = box.w * zoom;
    const h = box.h * zoom;
    if (nodeGraphGlGraphOutside(x, y, w, h, cssW, cssH, 480)) continue;
    const px = Math.min(h * 0.42, w * 0.5);
    nodeGraphGlLinesText(batch, caption, x + w * 0.5, y + h * 0.5, nodeGraphGlGraphTextOpts({
      px: Math.max(8, px),
      maxWidth: Math.max(8, w * 0.86),
      rgba: nodeGraphGlGraphCssColor(button.dataset.glCaptionColor || "#ffffff"),
      align: "center",
      baseline: "middle",
      weight: 400,
    }));
  }
}

// Cable cubics are sampled split-and-prune (soemdsp AdaptiveCache, in 2D on
// t): halve a t span while its midpoint sits farther than tolerance / 4 from
// the chord, then drop points within tolerance of a straight run
// (Ramer-Douglas-Peucker). The cubic is point-symmetric, so its midpoint lies
// on the end-to-end line: the first split is forced into
// NODE_GRAPH_WIRE_CURVE_SPANS even spans. NODE_GRAPH_WIRE_CURVE_DEPTH halvings
// per span cap the count (8 << 8 = 2048 pieces before pruning).
const NODE_GRAPH_WIRE_CURVE_SPANS = 8;
const NODE_GRAPH_WIRE_CURVE_DEPTH = 8;

/** Ramer-Douglas-Peucker on a flat xy list: keep points farther than tolerance from the run. */
function nodeGraphGlGraphPrune(pts, tolerance) {
  const n = pts.length / 2;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack = [0, n - 1];
  while (stack.length) {
    const j = stack.pop();
    const i = stack.pop();
    const x0 = pts[i * 2];
    const y0 = pts[i * 2 + 1];
    const dx = pts[j * 2] - x0;
    const dy = pts[j * 2 + 1] - y0;
    const len2 = dx * dx + dy * dy;
    let far = tolerance;
    let at = -1;
    for (let k = i + 1; k < j; k += 1) {
      const px = pts[k * 2] - x0;
      const py = pts[k * 2 + 1] - y0;
      const t = len2 > 0 ? Math.max(0, Math.min(1, (px * dx + py * dy) / len2)) : 0;
      const d = Math.hypot(px - dx * t, py - dy * t);
      if (d > far) {
        far = d;
        at = k;
      }
    }
    if (at >= 0) {
      keep[at] = 1;
      stack.push(i, at, at, j);
    }
  }
  let count = 0;
  for (let k = 0; k < n; k += 1) count += keep[k];
  const xy = new Float32Array(count * 2);
  for (let k = 0, o = 0; k < n; k += 1) {
    if (!keep[k]) continue;
    xy[o] = pts[k * 2];
    xy[o + 1] = pts[k * 2 + 1];
    o += 2;
  }
  return xy;
}

/** Cable cubic as a polyline within `tolerance` world px of the true curve. */
function nodeGraphGlGraphCubic(ax, ay, bx, by, tolerance, departSign = 1) {
  // Wire curve 0..1 (normalized, finite): 0 is a straight line, not a fallback to full curve.
  const curve = typeof nodeGraphWireCurve === "function" ? nodeGraphWireCurve() : 1;
  const span = Math.min(
    96,
    (Math.abs(bx - ax) * 0.48 + Math.abs(by - ay) * 0.12) * curve,
  );
  // Outlets leave to the right. Inlets leave to the left, out of the module.
  const sign = departSign < 0 ? -1 : 1;
  const c1x = ax + sign * span;
  const c1y = ay;
  const c2x = bx - sign * span;
  const c2y = by;
  const cx = (t) => {
    const u = 1 - t;
    return u * u * u * ax + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * bx;
  };
  const cy = (t) => {
    const u = 1 - t;
    return u * u * u * ay + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * by;
  };
  const split = tolerance * 0.25;
  const pts = [ax, ay];
  const sample = (t0, x0, y0, t1, x1, y1, depth) => {
    const tm = (t0 + t1) * 0.5;
    const xm = cx(tm);
    const ym = cy(tm);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const off = len > 0 ? Math.abs((xm - x0) * dy - (ym - y0) * dx) / len : Math.hypot(xm - x0, ym - y0);
    if (depth > 0 && off > split) {
      sample(t0, x0, y0, tm, xm, ym, depth - 1);
      sample(tm, xm, ym, t1, x1, y1, depth - 1);
    } else {
      pts.push(x1, y1);
    }
  };
  const n = NODE_GRAPH_WIRE_CURVE_SPANS;
  for (let i = 0; i < n; i += 1) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    sample(t0, cx(t0), cy(t0), t1, i + 1 === n ? bx : cx(t1), i + 1 === n ? by : cy(t1), NODE_GRAPH_WIRE_CURVE_DEPTH);
  }
  return nodeGraphGlGraphPrune(pts, tolerance);
}

/**
 * Cable auto-routing for modules in a horizontal row. A cable whose straight path would pass behind another module of
 * its row leaves its jack, rises to a lane above the row, runs across, drops into the gap before its target and enters
 * the jack. Lanes and drops are spaced apart so cables from one module to several in the row stay separate:
 *   - a longer cable takes a higher lane (nested, so cables from one source do not cross),
 *   - cables leaving one module turn up at staggered x (a lower jack turns up farther right),
 *   - cables dropping into one gap are staggered (a lower jack drops farther left).
 * Returns Map("s<i>" signal / "m<i>" modulation cable -> Float32Array of points) for the cables that need a route; the rest stay curves.
 */
const NODE_GRAPH_ROUTE_LANE0 = 9;     // lane 0 above the row's top edge (world px)
const NODE_GRAPH_ROUTE_LANE_PITCH = 6; // between lanes
const NODE_GRAPH_ROUTE_PITCH = 3.5;    // between parallel verticals in a gap
const NODE_GRAPH_ROUTE_RADIUS = 5;     // corner radius (square-ish)
// Cables avoiding each other: parallel verticals in a gap, lanes above a row and turn-up points are staggered so routed cables do
// not lie on top of one another. OFF (all cables of a route share one line, bundled in the centre); set to true to bring it back.
const NODE_GRAPH_ROUTE_SEPARATE_CABLES = false;
const NODE_GRAPH_ROUTE_SEP = NODE_GRAPH_ROUTE_SEPARATE_CABLES ? 1 : 0;

function nodeGraphGlGraphRoundedPolyline(pts, radius) {
  const out = [pts[0].x, pts[0].y];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y);
    const l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(radius, l1 / 2, l2 / 2);
    if (r < 0.5) {
      out.push(b.x, b.y);
      continue;
    }
    const sx = b.x + ((a.x - b.x) / l1) * r;
    const sy = b.y + ((a.y - b.y) / l1) * r;
    const ex = b.x + ((c.x - b.x) / l2) * r;
    const ey = b.y + ((c.y - b.y) / l2) * r;
    const steps = 8;
    for (let s = 0; s <= steps; s += 1) {
      const u = s / steps;
      const w0 = (1 - u) * (1 - u);
      const w1 = 2 * (1 - u) * u;
      const w2 = u * u;
      out.push(w0 * sx + w1 * b.x + w2 * ex, w0 * sy + w1 * b.y + w2 * ey);
    }
  }
  out.push(pts[pts.length - 1].x, pts[pts.length - 1].y);
  return new Float32Array(out);
}

/** Whether the plain curve between two jacks would run into a module (so the cable needs a route instead). */
function nodeGraphGlGraphCurveClips(plates, ax, ay, bx, by) {
  const pts = nodeGraphGlGraphCubic(ax, ay, bx, by, 0.5, 1);
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const x = pts[i];
    const y = pts[i + 1];
    for (let k = 0; k < plates.length; k += 1) {
      const q = plates[k];
      if (!q.textBox && x > q.x + 2 && x < q.x + q.w - 2 && y > q.y + 2 && y < q.y + q.h - 2) return true;
    }
  }
  return false;
}

function nodeGraphGlGraphAutoRoutes(items) {
  const routes = new Map();
  const plates = nodeGraphGlGraphState.plates || [];
  if (!items.length || plates.length < 2) return routes;
  const gapRuns = [];
  const gridW = typeof nodeGraphGridWidth === "function" ? Number(nodeGraphGridWidth()) || 28 : 28;
  const plateOf = (id) => plates.find((q) => q.id === id) || null;
  const overlapsY = (q, y0, y1) => q.y < y1 && q.y + q.h > y0;
  const cands = [];
  for (const it of items) {
    const { from, to } = it;
    const ax = Number(from.x);
    const ay = Number(from.y);
    const bx = Number(to.x);
    const by = Number(to.y);
    const src = plateOf(it.src);
    const dst = plateOf(it.dst);
    if (!src || !dst || src === dst) continue;
    // Modules side by side with no grid cell between them (0 grid spaces apart) always use a routed cable: a straight
    // run down the gap, squared off. Otherwise a curve is kept wherever it has room, and only a cable whose curve would
    // run into a module gets a route.
    const srcEdge = src.x + src.w;
    const gapW = dst.x - srcEdge;
    const adjacent = gapW >= -2 && gapW < gridW;
    if (!adjacent && !nodeGraphGlGraphCurveClips(plates, ax, ay, bx, by)) continue;
    if (gapW >= -2 && gapW <= 60) {
      const gx0 = srcEdge + gapW / 2;
      const ymin = Math.min(ay, by);
      const ymax = Math.max(ay, by);
      const blocked = plates.some((q) => !q.textBox && gx0 > q.x + 1 && gx0 < q.x + q.w - 1 && q.y < ymax && q.y + q.h > ymin);
      if (!blocked) {
        gapRuns.push({ it, ax, ay, bx, by, src, dst, srcEdge, gapW, dir: by >= ay ? 1 : -1 });
        continue;
      }
    }
    const forward = bx - ax > 24;
    let top;
    let chan = null;
    if (forward) {
      // The modules the straight path would pass behind: wholly between the two ends, in the cable's height band.
      const y0 = Math.min(ay, by) - 8;
      const y1 = Math.max(ay, by) + 8;
      const between = plates.filter((q) => q !== src && q !== dst && !q.textBox
        && q.x >= ax - 1 && q.x + q.w <= bx + 1 && overlapsY(q, y0, y1));
      if (!between.length) continue;
      top = Math.min(src.y, dst.y, ...between.map((q) => q.y));
    } else {
      // The target's jack is to the left of the source's: out to the right, along the gap between the two modules (or
      // above the row when they overlap vertically), back past the target's wall, then into the jack.
      top = Math.min(src.y, dst.y);
      if (dst.y >= src.y + src.h - 1) {
        const g = dst.y - (src.y + src.h);
        if (g < 8) continue;
        chan = src.y + src.h + g / 2;
      } else if (dst.y + dst.h <= src.y + 1) {
        const g = src.y - (dst.y + dst.h);
        if (g < 8) continue;
        chan = dst.y + dst.h + g / 2;
      } else {
        chan = top - NODE_GRAPH_ROUTE_LANE0;
      }
    }
    // The gaps: to the right of the source and to the left of the destination.
    const rightOfSrc = plates.filter((q) => q !== src && q.x >= src.x + src.w - 1 && overlapsY(q, src.y, src.y + src.h));
    const srcRight = src.x + src.w;
    const gapSrc = rightOfSrc.length ? Math.min(...rightOfSrc.map((q) => q.x)) - srcRight : 16;
    const leftOfDst = plates.filter((q) => q !== dst && q.x + q.w <= dst.x + 1 && overlapsY(q, dst.y, dst.y + dst.h));
    const gapDstLeft = leftOfDst.length ? Math.max(...leftOfDst.map((q) => q.x + q.w)) : dst.x - 16;
    cands.push({
      it, ax, ay, bx, by, src, dst, top, srcRight, gapSrc, gapDstLeft, span: bx - ax, rowKey: Math.round(top / 4),
      forward, chan,
    });
  }
  // Gap runs: cables into one module share a vertical; different modules in one gap are staggered, a farther target
  // to the left, so a cable never crosses another one's vertical.
  const gaps = new Map();
  for (const g of gapRuns) {
    const key = `${Math.round(g.srcEdge)}|${Math.round(g.dst.x)}|${g.dir}`;
    (gaps.get(key) || gaps.set(key, []).get(key)).push(g);
  }
  for (const list of gaps.values()) {
    const first = list[0];
    const dsts = [...new Map(list.map((g) => [g.dst.id, g.by])).entries()]
      .sort((p, q) => first.dir * (q[1] - p[1]))
      .map((e) => e[0]);
    const pitch = Math.min(NODE_GRAPH_ROUTE_PITCH, Math.max(1.5, (Math.max(first.gapW, 6) - 4) / Math.max(1, dsts.length)));
    for (const g of list) {
      const gx = g.srcEdge + g.gapW / 2 + (dsts.indexOf(g.dst.id) - (dsts.length - 1) / 2) * pitch * NODE_GRAPH_ROUTE_SEP;
      routes.set(g.it.key, nodeGraphGlGraphRoundedPolyline([
        { x: g.ax, y: g.ay }, { x: gx, y: g.ay }, { x: gx, y: g.by }, { x: g.bx, y: g.by },
      ], NODE_GRAPH_ROUTE_RADIUS));
    }
  }
  if (!cands.length) return routes;
  // Cables may overlap when they go to the same module, so they are bundled by destination module.
  // Lanes: per row, one lane per destination module; a farther destination takes a higher lane (nested).
  const rows = new Map();
  for (const c of cands) {
    if (!c.forward) c.lane = c.chan;
    else (rows.get(c.rowKey) || rows.set(c.rowKey, []).get(c.rowKey)).push(c);
  }
  for (const list of rows.values()) {
    const dsts = [...new Map(list.map((c) => [c.dst.id, c.dst.x])).entries()].sort((p, q) => p[1] - q[1]).map((e) => e[0]);
    for (const c of list) c.lane = c.top - NODE_GRAPH_ROUTE_LANE0 - dsts.indexOf(c.dst.id) * NODE_GRAPH_ROUTE_LANE_PITCH * NODE_GRAPH_ROUTE_SEP;
  }
  // Turn-up x per source module: one per (source, destination) bundle; a bundle from lower jacks turns up farther right.
  const bySrc = new Map();
  for (const c of cands) (bySrc.get(c.src.id) || bySrc.set(c.src.id, []).get(c.src.id)).push(c);
  for (const list of bySrc.values()) {
    const bundles = new Map();
    for (const c of list) (bundles.get(c.dst.id) || bundles.set(c.dst.id, []).get(c.dst.id)).push(c);
    const order = [...bundles.entries()]
      .map(([id, cs]) => ({ id, cs, y: cs.reduce((s, c) => s + c.ay, 0) / cs.length }))
      .sort((p, q) => p.y - q.y);
    const gap = list[0].gapSrc;
    const pitch = Math.min(NODE_GRAPH_ROUTE_PITCH, Math.max(1.5, (gap - 8) / Math.max(1, order.length)));
    order.forEach((bundle, r) => {
      for (const c of bundle.cs) {
        // Separate cables: turn up just right of the jack, each bundle a step farther. Not separating: every cable turns up in the
        // middle of the gap beside the source, on the same vertical as the straight gap runs (they are centred there too).
        c.xs = NODE_GRAPH_ROUTE_SEPARATE_CABLES
          ? Math.max(c.ax + 2, Math.min(c.srcRight + gap - 3, c.ax + 3 + r * pitch))
          : Math.max(c.ax + 2, Math.min(c.srcRight + gap - 3, c.srcRight + gap / 2));
      }
    });
  }
  // Drop x: one per destination gap (cables into one module share it).
  for (const c of cands) c.xd = c.dst.x - Math.min((c.dst.x - c.gapDstLeft) / 2, 14);
  for (const c of cands) {
    if (c.forward ? !(c.xd - c.xs > 4) : !(c.xs - c.xd > 4)) continue;
    routes.set(c.it.key, nodeGraphGlGraphRoundedPolyline([
      { x: c.ax, y: c.ay }, { x: c.xs, y: c.ay }, { x: c.xs, y: c.lane },
      { x: c.xd, y: c.lane }, { x: c.xd, y: c.by }, { x: c.bx, y: c.by },
    ], NODE_GRAPH_ROUTE_RADIUS));
  }
  return routes;
}

function nodeGraphGlGraphShape(from, to, wire, tolerance) {
  const ax = Number(from.x);
  const ay = Number(from.y);
  const bx = Number(to.x);
  const by = Number(to.y);
  let trace = null;
  if (wire && typeof nodeGraphManualTracePathOptions === "function") {
    const opts = nodeGraphManualTracePathOptions(wire, from, to);
    if (Array.isArray(opts?.tracePoints) && opts.tracePoints.length) {
      trace = opts.tracePoints;
    }
  }
  const style = typeof normalizeNodeGraphWireType === "function"
    ? normalizeNodeGraphWireType(wire?.wireType)
    : (wire?.wireType === "trace" ? "trace" : "ribbon");
  if (style === "trace") {
    const routed = typeof nodeGraphTraceOrthogonalPoints === "function"
      ? nodeGraphTraceOrthogonalPoints({ x: ax, y: ay }, trace || [], { x: bx, y: by })
      : null;
    const pts = routed && routed.length >= 2 ? routed : [{ x: ax, y: ay }, { x: bx, y: by }];
    const xy = new Float32Array(pts.length * 2);
    for (let i = 0; i < pts.length; i += 1) {
      xy[i * 2] = Number(pts[i].x);
      xy[i * 2 + 1] = Number(pts[i].y);
    }
    return xy;
  }
  const depart = Number(from?.departSign) < 0 ? -1 : 1;
  return nodeGraphGlGraphCubic(ax, ay, bx, by, tolerance, depart);
}

function nodeGraphGlGraphDragFrom(point, endpoint) {
  if (!point) return point;
  const io = endpoint?.io;
  // A jack that lives in an IO pill: the cable leaves from there, not from the real jack's position.
  const shown = endpoint?.node && (endpoint.port || endpoint.param)
    ? nodeGraphGlGraphIoPillPoint(endpoint.node, endpoint.port || endpoint.param, io === "output" ? "output" : "input")
    : null;
  if (shown) point = { x: shown.x, y: shown.y };
  if (io && io !== "output") {
    return { x: point.x, y: point.y, departSign: -1 };
  }
  return point;
}

/**
 * Whether a wire is being dragged out of this jack (a new wire, or the wires a port-connection
 * gesture holds): the jack shows the active jack light at once, not only once the wire lands.
 * Read every frame, so a cancelled drag (wireDragging cleared) is inactive again on the next draw.
 */
function nodeGraphGlGraphJackDragging(jack) {
  const state = typeof nodeGraphMvp !== "undefined" ? nodeGraphMvp : null;
  if (!state || !jack) return false;
  const match = (endpoint) => {
    if (!endpoint || String(endpoint.node ?? "") !== String(jack.id ?? "")) return false;
    const port = String(endpoint.port || endpoint.param || endpoint.graphInput || "");
    return port === String(jack.port || "") && (endpoint.io === "output") === (jack.io === "output");
  };
  const drag = state.wireDragging;
  if (drag?.active && match(drag.endpoint)) return true;
  const mode = state.portConnectionMode;
  if (mode?.cursorPoint && mode.selected && typeof mode.selected.values === "function") {
    for (const entry of mode.selected.values()) {
      if (entry?.from && match(entry.endpoint)) return true;
    }
  }
  return false;
}

/** One wire end dot (square jack or round) into `batch`. */
function nodeGraphGlGraphDrawWireEnd(batch, end, feather) {
  // UI Dev "lighting: wire dots": lit brightness, and in a dark room toward black with their own
  // light setting, alpha kept.
  const rgba = nodeGraphGlGraphWireDotRgba(end.rgba);
  if (end.square) {
    nodeGraphGlLinesRect(batch, end.x - end.reach, end.y - end.reach, end.reach * 2, end.reach * 2, rgba);
  } else {
    nodeGraphGlLinesDot(batch, end.x, end.y, end.reach, feather, rgba);
  }
}

function nodeGraphGlGraphPushWire(wires, from, to, color, zoom, wire, squareFrom, squareTo, kind, index, railFrom = false, railTo = false, toColor = "", fromNode = "", toNode = "") {
  if (!from || !to) return;
  const ax = Number(from.x);
  const ay = Number(from.y);
  const bx = Number(to.x);
  const by = Number(to.y);
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(bx) || !Number.isFinite(by)) {
    return;
  }
  // Wire colour (single source): the IN (destination) jack decides it, via
  // nodeGraphPortWireColor (mod inlet purple, ...); source colour only when
  // there is no destination colour (drag / port-connection previews). One
  // solid colour per wire, end dots included.
  // The IO view can colour a cable by the jack it leaves ("from"); modulation cables keep their own colour.
  const fromColored = kind !== "modulation" && color
    && typeof nodeGraphIoViewConfig === "function" && nodeGraphIoViewConfig().wireColor === "from";
  const rgba = nodeGraphGlGraphCssColor(fromColored ? color : (toColor || color));
  // The first cable leaving a module gives its stroke animation its colour (nodeGraphStrokeLoudColor).
  if (fromNode && nodeGraphGlGraphState.firstCable && !nodeGraphGlGraphState.firstCable.has(String(fromNode))) {
    nodeGraphGlGraphState.firstCable.set(String(fromNode), rgba);
  }
  // A module with no outgoing cable (the Output module) takes the colour of its first incoming one.
  if (toNode && nodeGraphGlGraphState.firstCableIn && !nodeGraphGlGraphState.firstCableIn.has(String(toNode))) {
    nodeGraphGlGraphState.firstCableIn.set(String(toNode), rgba);
  }
  // Every cable colour per module, out and in: Left (red) plus Right (blue) cables mix the
  // stroke light additively (nodeGraphStrokeLoudColor).
  const addCable = (map, node) => {
    if (!node || !map) return;
    const key = String(node);
    const list = map.get(key);
    if (!list) map.set(key, [rgba]);
    else if (list.length < 16) list.push(rgba);
  };
  addCable(nodeGraphGlGraphState.cablesOut, fromNode);
  addCable(nodeGraphGlGraphState.cablesIn, toNode);
  // Curve tolerance in world px: 0.2 screen px at the rebuild zoom. A cable
  // with a patch slot under UIDEV pixelate wires is baked as a zoom-1
  // picture, so it uses 0.25 world px and stays the same at every zoom.
  const baked = Boolean(kind) && Number.isInteger(index) && index >= 0
    && typeof nodeGraphPixelateWiresOnZoom === "function" && nodeGraphPixelateWiresOnZoom();
  const tolerance = baked ? 0.25 : 0.2 / Math.max(1e-3, Number(zoom) || 1);
  wires.push({
    rgba,
    kind: kind || "",
    style: typeof normalizeNodeGraphWireType === "function"
      ? normalizeNodeGraphWireType(wire?.wireType)
      : "ribbon",
    index: Number.isInteger(index) ? index : -1,
    // The port the cable leaves from: cables from one port are drawn together (one Z order), see nodeGraphGlGraphWireDrawOrder.
    srcKey: `${fromNode || ""}|${wire?.sourcePort || ""}`,
    xy: ((kind === "signal" || kind === "modulation") && nodeGraphGlGraphState.autoRoutes?.get((kind === "signal" ? "s" : "m") + index))
      || nodeGraphGlGraphShape(from, to, wire, tolerance),
    // A param wire (an end on a rail IO box) has its own width and a tiny
    // round end dot where it meets the box.
    param: railFrom === true || railTo === true,
    // node: the module whose stack draws the end dot ("" = a free end).
    dots: [
      { x: ax, y: ay, rgba, square: !railFrom && squareFrom === true, param: railFrom === true, node: String(fromNode || "") },
      { x: bx, y: by, rgba, square: !railTo && squareTo === true, param: railTo === true, node: String(toNode || "") },
    ],
  });
}

/**
 * A cable that is not drawn (an end's jack is hidden: sliders hidden, the param
 * hidden, Hide In/Out) keeps a wire dot on each of its jacks that is still
 * visible, anchored to that jack. No stroke, no patch slot, not pickable, and
 * never a dot at a hidden jack, over a module body or along the hidden path.
 * ends: [{ at, el, square, rail, node }] - at is the jack centre (null when
 * not laid out), el the jack element (checked for layout visibility).
 */
function nodeGraphGlGraphPushWireJackDots(wires, color, ends) {
  const rgba = nodeGraphGlGraphCssColor(color);
  const dots = [];
  for (const end of ends) {
    const x = Number(end?.at?.x);
    const y = Number(end?.at?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (typeof nodeGraphPortElementIsRenderableForWire === "function" && !nodeGraphPortElementIsRenderableForWire(end.el)) continue;
    dots.push({ x, y, rgba, square: !end.rail && end.square === true, param: end.rail === true, node: String(end.node || "") });
  }
  if (!dots.length) return;
  wires.push({
    rgba,
    kind: "",
    style: "ribbon",
    index: -1,
    dotOnly: true,
    xy: new Float32Array([dots[0].x, dots[0].y, dots[0].x, dots[0].y]),
    param: dots[0].param,
    dots,
  });
}

/** The jack element of a wire end, for the layout-visibility check (null = none laid out). */
/**
 * The order cables are drawn in (indices into `wires`). Cables leaving one port are one group and are drawn one after the other,
 * so another port's cable never lies between them (it would cross over some of a port's cables and under others, which reads as
 * clutter). Groups keep the order they first appear in. Modulation cables, the thin ones, are drawn after every other cable.
 */
function nodeGraphGlGraphWireDrawOrder(wires) {
  const order = [];
  for (const modulation of [false, true]) {
    const first = new Map();
    const idx = [];
    for (let i = 0; i < wires.length; i += 1) {
      const w = wires[i];
      if ((w.kind === "modulation") !== modulation) continue;
      const key = w.srcKey || `#${i}`;
      if (!first.has(key)) first.set(key, i);
      idx.push(i);
    }
    idx.sort((a, b) => (first.get(wires[a].srcKey || `#${a}`) - first.get(wires[b].srcKey || `#${b}`)) || (a - b));
    order.push(...idx);
  }
  return order;
}

function nodeGraphGlGraphWireJackEl(node, port, io) {
  if (io === "modulation") {
    const surface = typeof nodeGraphZoomSurface === "function" ? nodeGraphZoomSurface() : null;
    return typeof nodeGraphModulationPortSelector === "function"
      ? surface?.querySelector(nodeGraphModulationPortSelector(node, port)) || null
      : null;
  }
  return typeof nodeGraphPortElementForWireEndpoint === "function"
    ? nodeGraphPortElementForWireEndpoint(node, port, io) || null
    : null;
}

function nodeGraphGlGraphRebuild(options = {}) {
  if (!options.gesture) nodeGraphGlGraphState.gen = (nodeGraphGlGraphState.gen || 0) + 1;
  nodeGraphGlGraphState.firstCable = new Map();
  nodeGraphGlGraphState.firstCableIn = new Map();
  nodeGraphGlGraphState.cablesOut = new Map();
  nodeGraphGlGraphState.cablesIn = new Map();
  nodeGraphGlGraphState.ioOverflow = new Map();
  const lite = options.lite === true;
  const wires = [];
  const zoom = typeof nodeGraphZoom === "function" ? nodeGraphZoom() : 1;
  const rail = (node, param) => typeof nodeGraphModuleRailOwnsParam === "function"
    && nodeGraphModuleRailOwnsParam(node, param);
  const colorOf = (node, port, io) => (
    typeof nodeGraphPortWireColor === "function" ? nodeGraphPortWireColor(node, port, io) : ""
  );
  const square = (node, port, io) => (
    typeof nodeGraphWireJackIsSquare === "function" && nodeGraphWireJackIsSquare(node, port, io)
  );
  if (!lite && nodeGraphMvp) {
    const mode = nodeGraphMvp.portConnectionMode;
    const hiddenMovingWires = new Set(
      mode?.movingWires && Array.isArray(mode.hideWireKeys)
        ? mode.hideWireKeys
        : [],
    );
    const signalWires = nodeGraphMvp.connections || [];
    // Cables that would pass behind a module of their row take a route over the row (see nodeGraphGlGraphAutoRoutes).
    const routeItems = [];
    for (let i = 0; i < signalWires.length; i += 1) {
      const c = signalWires[i];
      if (hiddenMovingWires.has(`signal:${i}`) || c.wireType === "trace") continue;
      if (typeof nodeGraphSignalWireDestinationIsRenderable === "function" && !nodeGraphSignalWireDestinationIsRenderable(c)) continue;
      const rf = nodeGraphGlGraphIoPillPoint(c.sourceNode, c.sourcePort, "output") || nodeGraphPortCenter(c.sourceNode, c.sourcePort, "output");
      const rt = nodeGraphGlGraphIoPillPoint(c.destinationNode, c.destinationPort, "input") || nodeGraphPortCenter(c.destinationNode, c.destinationPort, "input");
      if (rf && rt) routeItems.push({ key: `s${i}`, from: rf, to: rt, src: String(c.sourceNode), dst: String(c.destinationNode) });
    }
    // Modulation cables route the same way, to their parameter jack.
    const routeMods = nodeGraphMvp.modulations || [];
    for (let i = 0; i < routeMods.length; i += 1) {
      const m = routeMods[i];
      if (hiddenMovingWires.has(`modulation:${i}`) || m.wireType === "trace") continue;
      if (typeof nodeGraphModulationWireDestinationIsRenderable === "function" && !nodeGraphModulationWireDestinationIsRenderable(m)) continue;
      const rf = nodeGraphGlGraphIoPillPoint(m.sourceNode, m.sourcePort, "output") || nodeGraphPortCenter(m.sourceNode, m.sourcePort, "output");
      const rt = typeof nodeGraphModulationPortCenter === "function" ? nodeGraphModulationPortCenter(m.destinationNode, m.destinationParam) : null;
      if (rf && rt) routeItems.push({ key: `m${i}`, from: rf, to: rt, src: String(m.sourceNode), dst: String(m.destinationNode) });
    }
    nodeGraphGlGraphState.autoRoutes = nodeGraphGlGraphAutoRoutes(routeItems);
    // Spectral chains: a cable that carries frames (the next module continues the chain) is magenta; where the chain breaks the cable
    // keeps its audio colour. Worked out on each rebuild, so it follows cable and FFT Size / Overlap edits.
    const frameCables = typeof nodeGraphSpectralChainRefresh === "function" ? nodeGraphSpectralChainRefresh() : new Set();
    const framesColor = frameCables.size && typeof nodeGraphJackChannelCssColor === "function" ? nodeGraphJackChannelCssColor("magenta") : "";
    for (let i = 0; i < signalWires.length; i += 1) {
      if (hiddenMovingWires.has(`signal:${i}`)) {
        continue;
      }
      const connection = signalWires[i];
      if (typeof nodeGraphSignalWireDestinationIsRenderable === "function"
        && !nodeGraphSignalWireDestinationIsRenderable(connection)) {
        continue;
      }
      const from = nodeGraphGlGraphIoPillPoint(connection.sourceNode, connection.sourcePort, "output")
        || nodeGraphPortCenter(connection.sourceNode, connection.sourcePort, "output");
      const to = nodeGraphGlGraphIoPillPoint(connection.destinationNode, connection.destinationPort, "input")
        || nodeGraphPortCenter(connection.destinationNode, connection.destinationPort, "input");
      const frames = framesColor && frameCables.has(nodeGraphSpectralCableKey(connection));
      const fromColor = frames ? framesColor : colorOf(connection.sourceNode, connection.sourcePort, "output");
      if (!from || !to || nodeGraphWiresHidden?.()) {
        // One end's jack is hidden: no cable, dots on the visible jacks only.
        nodeGraphGlGraphPushWireJackDots(wires, colorOf(connection.destinationNode, connection.destinationPort, "input") || fromColor, [
          { at: from, el: nodeGraphGlGraphWireJackEl(connection.sourceNode, connection.sourcePort, "output"), square: square(connection.sourceNode, connection.sourcePort, "output"), rail: rail(connection.sourceNode, connection.sourcePort), node: connection.sourceNode },
          { at: to, el: nodeGraphGlGraphWireJackEl(connection.destinationNode, connection.destinationPort, "input"), square: square(connection.destinationNode, connection.destinationPort, "input"), rail: false, node: connection.destinationNode },
        ]);
        continue;
      }
      nodeGraphGlGraphPushWire(
        wires, from, to, fromColor, zoom, connection,
        square(connection.sourceNode, connection.sourcePort, "output"),
        square(connection.destinationNode, connection.destinationPort, "input"),
        "signal",
        i,
        rail(connection.sourceNode, connection.sourcePort),
        false,
        frames ? framesColor : colorOf(connection.destinationNode, connection.destinationPort, "input"),
        connection.sourceNode,
        connection.destinationNode,
      );
    }
    const modulationWires = nodeGraphMvp.modulations || [];
    for (let i = 0; i < modulationWires.length; i += 1) {
      if (hiddenMovingWires.has(`modulation:${i}`)) {
        continue;
      }
      const modulation = modulationWires[i];
      if (typeof nodeGraphModulationWireDestinationIsRenderable === "function"
        && !nodeGraphModulationWireDestinationIsRenderable(modulation)) {
        continue;
      }
      const from = nodeGraphGlGraphIoPillPoint(modulation.sourceNode, modulation.sourcePort, "output")
        || nodeGraphPortCenter(modulation.sourceNode, modulation.sourcePort, "output");
      const to = typeof nodeGraphModulationPortCenter === "function"
        ? nodeGraphModulationPortCenter(modulation.destinationNode, modulation.destinationParam)
        : null;
      const fromColor = colorOf(modulation.sourceNode, modulation.sourcePort, "output");
      if (!from || !to || nodeGraphWiresHidden?.()) {
        // Target param row hidden (sliders hidden or the param hidden) or the
        // outlet hidden: no cable, dots on the visible jacks only.
        nodeGraphGlGraphPushWireJackDots(wires, colorOf(modulation.destinationNode, modulation.destinationParam, "modulation") || fromColor, [
          { at: from, el: nodeGraphGlGraphWireJackEl(modulation.sourceNode, modulation.sourcePort, "output"), square: square(modulation.sourceNode, modulation.sourcePort, "output"), rail: rail(modulation.sourceNode, modulation.sourcePort), node: modulation.sourceNode },
          { at: to, el: nodeGraphGlGraphWireJackEl(modulation.destinationNode, modulation.destinationParam, "modulation"), square: square(modulation.destinationNode, modulation.destinationParam, "modulation"), rail: rail(modulation.destinationNode, modulation.destinationParam), node: modulation.destinationNode },
        ]);
        continue;
      }
      nodeGraphGlGraphPushWire(
        wires, from, to, fromColor, zoom, modulation,
        square(modulation.sourceNode, modulation.sourcePort, "output"),
        square(modulation.destinationNode, modulation.destinationParam, "modulation"),
        "modulation",
        i,
        rail(modulation.sourceNode, modulation.sourcePort),
        rail(modulation.destinationNode, modulation.destinationParam),
        colorOf(modulation.destinationNode, modulation.destinationParam, "modulation"),
        modulation.sourceNode,
        modulation.destinationNode,
      );
    }
    const graphWires = nodeGraphMvp.graphConnections || [];
    for (let i = 0; i < graphWires.length; i += 1) {
      if (hiddenMovingWires.has(`graph:${i}`)) {
        continue;
      }
      const graphConnection = graphWires[i];
      const from = nodeGraphPortCenter(graphConnection.sourceNode, graphConnection.sourcePort, "output");
      const to = typeof nodeGraphGraphInputPortCenter === "function"
        ? nodeGraphGraphInputPortCenter(graphConnection.destinationNode, graphConnection.destinationGraphInput)
        : null;
      const fromColor = colorOf(graphConnection.sourceNode, graphConnection.sourcePort, "output") || "#e6d36a";
      nodeGraphGlGraphPushWire(
        wires, from, to, fromColor, zoom, graphConnection,
        square(graphConnection.sourceNode, graphConnection.sourcePort, "output"),
        false,
        "graph",
        i,
        false,
        false,
        "",
        graphConnection.sourceNode,
        graphConnection.destinationNode,
      );
    }
    const endpointColor = (endpoint) => {
      if (!endpoint) return "#ffffff";
      const port = endpoint.port || endpoint.param || endpoint.graphInput || "";
      return colorOf(endpoint.node, port, endpoint.io) || "#ffffff";
    };
    const drag = nodeGraphMvp.wireDragging;
    if (drag?.active && drag.from && drag.cursorPoint) {
      const dragColor = endpointColor(drag.endpoint);
      // Both ends take the dot the grabbed jack has once it is wired (square or round, rail size), so the wire being dragged
      // is the same size as the ones already placed.
      const dragPort = drag.endpoint?.port || drag.endpoint?.param || drag.endpoint?.graphInput || "";
      const dragSquare = square(drag.endpoint?.node, dragPort, drag.endpoint?.io);
      const dragRail = drag.endpoint?.io === "output" ? rail(drag.endpoint?.node, dragPort) : false;
      nodeGraphGlGraphPushWire(
        wires,
        nodeGraphGlGraphDragFrom(drag.from, drag.endpoint),
        drag.cursorPoint,
        dragColor,
        zoom,
        null,
        dragSquare,
        dragSquare,
        "",
        -1,
        dragRail,
        dragRail,
        "",
        drag.endpoint?.node,
      );
    }
    if (mode?.cursorPoint && mode.selected && typeof mode.selected.values === "function") {
      for (const entry of mode.selected.values()) {
        if (entry?.from) {
          const modeColor = entry.previewColor || mode.interactColor || endpointColor(entry.endpoint);
          nodeGraphGlGraphPushWire(
            wires,
            nodeGraphGlGraphDragFrom(entry.from, entry.endpoint),
            mode.cursorPoint,
            modeColor,
            zoom,
            entry.wire || entry.connectOptions || null,
            false,
            false,
            "",
            -1,
            false,
            false,
            "",
            entry.endpoint?.node,
          );
        }
      }
    }
  }
  if (!lite || !nodeGraphGlGraphState.wires.length) {
    nodeGraphGlGraphState.wires = wires;
    if (!lite && !options.gesture) nodeGraphGlGraphRebuildPlates();
  }
}

/**
 * Backing store for a GL graph canvas. The workspace canvases (deviceScale
 * true) are sized in device pixels (css x devicePixelRatio, at most 2x and
 * 4096 a side) and their CSS box is set to exactly that many device pixels,
 * so the browser never resamples them. Before this they were css-sized, and
 * the browser stretched them by the device pixel ratio: every glyph, edge and
 * line was bilinear-blurred on any display above 100%. Returns the device
 * scale (backing px per css px) that the batches and shaders take.
 */
function nodeGraphGlGraphDeviceScale(cssW, cssH) {
  const dpr = Math.max(1, Math.min(2, Number(window.devicePixelRatio) || 1));
  return Math.max(1, Math.min(dpr, 4096 / Math.max(1, cssW), 4096 / Math.max(1, cssH)));
}

function nodeGraphGlGraphFit(canvas, cssW, cssH, deviceScale = false) {
  if (!deviceScale) {
    const bw = Math.min(4096, cssW);
    const bh = Math.min(4096, cssH);
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    if (canvas._glFitStyled) { canvas.style.width = ""; canvas.style.height = ""; canvas.style.imageRendering = ""; canvas.style.left = ""; canvas.style.top = ""; canvas._glFitStyled = false; }
    return bw / cssW;
  }
  const dev = nodeGraphGlGraphDeviceScale(cssW, cssH);
  if (!(dev > 1 + 1e-6)) return nodeGraphGlGraphFit(canvas, cssW, cssH, false);
  const bw = Math.ceil(cssW * dev - 1e-6);
  const bh = Math.ceil(cssH * dev - 1e-6);
  if (canvas.width !== bw) canvas.width = bw;
  if (canvas.height !== bh) canvas.height = bh;
  const sw = `${bw / dev}px`;
  const sh = `${bh / dev}px`;
  if (canvas.style.width !== sw) canvas.style.width = sw;
  if (canvas.style.height !== sh) canvas.style.height = sh;
  // At a fractional devicePixelRatio (125% / 150% Windows scaling, browser zoom) the canvas rarely sits on a whole
  // device pixel, and the compositor then filters it bilinearly: every 1 px line in a pixel-snapped face (Sturmian
  // Grid gutters, spectrum rows) is smeared over two rows or lost. Nearest sampling keeps each texel whole, and the
  // canvas is seated just off the half-pixel tie where nearest sampling would still double and drop rows. Both only
  // while the canvas is 1:1 with the screen (backing = CSS x devicePixelRatio): when the 2x cap scales it up (a 3x
  // phone) the smooth filter stays.
  const dpr = Number(window.devicePixelRatio) || 1;
  const oneToOne = Math.abs(dev - dpr) < 1e-6;
  const render = oneToOne ? "pixelated" : "";
  if (canvas.style.imageRendering !== render) canvas.style.imageRendering = render;
  nodeGraphGlGraphSeatCanvas(canvas, oneToOne ? dpr : 0);
  canvas._glFitStyled = true;
  return dev;
}

/**
 * Seat the canvas on a whole device pixel. A host edge at an exact half device pixel (a 105 CSS px toolbar at 150%) makes
 * the compositor's nearest filter pick rows by a coin flip, doubling one 1 px line and dropping the next. Nudging the
 * canvas down / right by under one device pixel (rounded up to the 1/64 CSS px layout unit) lands the snap well clear of
 * that tie. dpr 0 clears the nudge (not 1:1 with the screen). Reads the cached workspace box, no layout read.
 */
function nodeGraphGlGraphSeatCanvas(canvas, dpr) {
  let left = 0;
  let top = 0;
  const host = canvas.parentElement;
  if (dpr > 0 && host && typeof nodeGraphWorkspaceLayoutMetrics === "function") {
    const box = nodeGraphWorkspaceLayoutMetrics(host);
    const nudge = (edge) => {
      const device = edge * dpr;
      const gap = Math.ceil(device - 1e-6) - device;
      return gap > 1e-6 ? Math.ceil((gap / dpr) * 64 - 1e-9) / 64 : 0;
    };
    left = nudge((box.left || 0) + (box.borderLeft || 0));
    top = nudge((box.top || 0) + (box.borderTop || 0));
  }
  const l = left ? `${left}px` : "";
  const t = top ? `${top}px` : "";
  if (canvas.style.left !== l) canvas.style.left = l;
  if (canvas.style.top !== t) canvas.style.top = t;
}

// UIDEV "pixelate wires on zoom" (off by default; off = the vector replay
// above, untouched). On: the patch cables are rasterized once at zoom 1
// (world px) into a 2D bake canvas, and every present / gesture replay just
// draws that picture onto the wire canvas with the live camera: smooth at or
// below 2.5x, nearest-neighbour above (the display faces' rule). Cables are
// never re-tessellated or re-baked mid-gesture. A settled present re-bakes
// only when the cable picture changes (geometry, colour, selection, widths,
// dip, rail ends) or the baked region has to move. A wire being dragged (no
// patch slot) stays a live vector stroke drawn on top of the bake. End dots
// stay vector in the module stacks, so z-order is unchanged.
// Cap: NODE_GRAPH_WIRE_BAKE_MAX px per side (the picture device size). When
// the cables span more than that, the bake covers the cap around the view
// (re-baked on settle; panning past it mid-gesture shows the edge until the
// settle). When the view itself is wider than the cap (far zoomed out), the
// bake drops below 1 px per world px, still at or above screen resolution.
const NODE_GRAPH_WIRE_BAKE_MAX = 4096;

function nodeGraphGlGraphWireBakeWanted(view, frameCamera, wireCanvas) {
  if (view || !frameCamera || !wireCanvas) return false;
  if (typeof nodeGraphPixelateWiresOnZoom !== "function" || !nodeGraphPixelateWiresOnZoom()) return false;
  // A Screen Space Shader source keeps its picture in a GPU face texture
  // (no 2D bitmap to draw the bake onto): those frames stay vector.
  return !(typeof nodeGraphSharedGlFaceTextureOnly === "function" && nodeGraphSharedGlFaceTextureOnly(wireCanvas));
}

function nodeGraphGlGraphWireBakeDrop() {
  const bake = nodeGraphGlGraphState.wireBake;
  nodeGraphGlGraphState.wireBake = null;
  if (bake?.canvas) {
    bake.canvas.width = 1;
    bake.canvas.height = 1;
  }
}

/** A wire with no patch slot (drag / port-connection preview) stays a live vector stroke. */
function nodeGraphGlGraphWireIsLive(wire) {
  return !wire.kind || !(wire.index >= 0);
}

const nodeGraphGlGraphWireBakeHashF = new Float32Array(1);
const nodeGraphGlGraphWireBakeHashU = new Uint32Array(nodeGraphGlGraphWireBakeHashF.buffer);
function nodeGraphGlGraphWireBakeMix(h, v) {
  nodeGraphGlGraphWireBakeHashF[0] = Number(v) || 0;
  return Math.imul(h ^ nodeGraphGlGraphWireBakeHashU[0], 16777619) >>> 0;
}

/**
 * Bake (or reuse) the zoom-1 cable picture. p: { cam, zoom, cssW, cssH,
 * halfWorld, traceHalf, paramHalf, feather, railEnds, railEnd, gesturing }.
 * Returns the bake, or null (nothing baked: the caller strokes vectors).
 */
function nodeGraphGlGraphWireBakeUpdate(p) {
  const st = nodeGraphGlGraphState;
  const prev = st.wireBake;
  // Stage 3: always bake the live cable picture. The old mid-gesture hold
  // deferred new wires and ends until pointer-up.
  const selected = typeof nodeGraphSelectedWireEntries === "function" ? nodeGraphSelectedWireEntries() : [];
  const list = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < st.wires.length; i += 1) {
    const wire = st.wires[i];
    if (nodeGraphGlGraphWireIsLive(wire)) continue;
    const xy = wire.xy;
    if (!xy || xy.length < 4) continue;
    const picked = selected.some((entry) =>
      (entry.kind || "signal") === wire.kind && Number(entry.index) === wire.index,
    );
    list.push({ wire, picked });
    for (let q = 0; q < xy.length; q += 2) {
      const x = xy[q];
      const y = xy[q + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  // Same Z order as the vector path: cables from one port together, modulation cables last.
  {
    const rank = new Map(nodeGraphGlGraphWireDrawOrder(st.wires).map((idx, pos) => [st.wires[idx], pos]));
    list.sort((a, b) => (rank.get(a.wire) ?? 0) - (rank.get(b.wire) ?? 0));
  }
  if (!list.length || !Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
    nodeGraphGlGraphWireBakeDrop();
    return null;
  }
  const edge = Math.ceil(Math.max(p.halfWorld, p.traceHalf, p.paramHalf) + p.feather + 4);
  const bx0 = Math.floor(x0) - edge;
  const by0 = Math.floor(y0) - edge;
  const bx1 = Math.ceil(x1) + edge;
  const by1 = Math.ceil(y1) + edge;
  const max = NODE_GRAPH_WIRE_BAKE_MAX;
  let scale = 1;
  let rx0 = bx0;
  let ry0 = by0;
  let rx1 = bx1;
  let ry1 = by1;
  if (bx1 - bx0 > max || by1 - by0 > max) {
    const viewW = p.cssW / p.zoom;
    const viewH = p.cssH / p.zoom;
    scale = Math.min(1, max / viewW, max / viewH);
    const span = Math.floor(max / scale);
    const fit = (lo, hi, centre) => {
      if (hi - lo <= span) return [lo, hi];
      const a = Math.max(lo, Math.min(Math.floor(centre - span * 0.5), hi - span));
      return [a, a + span];
    };
    [rx0, rx1] = fit(bx0, bx1, p.cam.x + viewW * 0.5);
    [ry0, ry1] = fit(by0, by1, p.cam.y + viewH * 0.5);
  }
  const pw = Math.max(1, Math.min(max, Math.ceil((rx1 - rx0) * scale)));
  const ph = Math.max(1, Math.min(max, Math.ceil((ry1 - ry0) * scale)));
  const mix = nodeGraphGlGraphWireBakeMix;
  let h = 2166136261;
  for (const v of [rx0, ry0, pw, ph, scale, p.halfWorld, p.traceHalf, p.paramHalf, p.feather,
    st.wireDip ?? 0.35, st.wireDipWidth ?? 0.5, list.length, p.railEnds.length, nodeGraphGlGraphWireLight(false)]) h = mix(h, v);
  for (let i = 0; i < p.railEnds.length; i += 1) {
    h = mix(h, p.railEnds[i].x);
    h = mix(h, p.railEnds[i].y);
  }
  for (let i = 0; i < list.length; i += 1) {
    const { wire, picked } = list[i];
    h = mix(h, picked ? 1 : 0);
    h = mix(h, wire.param ? 1 : 0);
    h = mix(h, wire.style === "trace" ? 1 : 0);
    const c = wire.rgba || [];
    for (let k = 0; k < 4; k += 1) h = mix(h, c[k]);
    const xy = wire.xy;
    h = mix(h, xy.length);
    for (let q = 0; q < xy.length; q += 1) h = mix(h, xy[q]);
  }
  if (prev?.canvas && prev.sig === h) return prev;
  const canvas = prev?.canvas || document.createElement("canvas");
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  const batch = typeof nodeGraphGlLinesBegin === "function"
    ? nodeGraphGlLinesBegin(canvas, [0, 0, 0, 0], { scale: 1, transparent: true, camera: { x: rx0, y: ry0, zoom: scale } })
    : null;
  if (!batch) {
    nodeGraphGlGraphWireBakeDrop();
    return null;
  }
  nodeGraphGlGraphWireBakeStroke(batch, list, p);
  if (nodeGraphGlLinesEnd(batch, "alpha") === false) {
    nodeGraphGlGraphWireBakeDrop();
    return null;
  }
  st.wireBake = { canvas, x: rx0, y: ry0, w: pw / scale, h: ph / scale, scale, sig: h };
  return st.wireBake;
}

/** Same strokes as the vector path, in zoom-1 world px (camera uniform). list: [{ wire, picked }]. */
function nodeGraphGlGraphWireBakeStroke(batch, list, p) {
  const st = nodeGraphGlGraphState;
  const light = nodeGraphGlGraphWireLight(false);
  for (let i = 0; i < list.length; i += 1) {
    const { wire, picked } = list[i];
    const style = wire.style === "trace" ? "trace" : "ribbon";
    const stroke = style === "trace" ? p.traceHalf : (wire.param ? p.paramHalf : p.halfWorld);
    const feather = style === "trace" ? 0 : p.feather;
    const rgba = nodeGraphGlGraphShadeRgba(picked ? [0.95, 0.86, 0.45, 1] : wire.rgba, light);
    let pts = wire.xy;
    if (wire.param && p.railEnds.length) {
      pts = Float32Array.from(pts);
      for (const ix of [0, pts.length - 2]) {
        const e = p.railEnd(pts[ix], pts[ix + 1]);
        if (e) { pts[ix] = e.x; pts[ix + 1] = e.y; }
      }
    }
    if (style === "trace") {
      nodeGraphGlLinesPolyline(batch, pts, stroke, feather, rgba, "ortho");
    } else if (typeof nodeGraphGlLinesRibbon !== "function") {
      nodeGraphGlLinesPolyline(batch, pts, stroke, feather, rgba, "butt");
    } else {
      nodeGraphGlLinesRibbon(batch, pts, stroke, feather, rgba, wire.param && !picked ? (st.wireDip ?? 0.35) : 0, st.wireDipWidth ?? 0.5);
    }
  }
}

function nodeGraphGlGraphWireLiveBakeDrop() {
  const bake = nodeGraphGlGraphState.wireLiveBake;
  nodeGraphGlGraphState.wireLiveBake = null;
  if (bake?.canvas) {
    bake.canvas.width = 1;
    bake.canvas.height = 1;
  }
}

/**
 * Live wires (drag / port-connection preview) under UIDEV pixelate wires:
 * rasterized at zoom 1 into their own small picture every present, so a
 * cable being dragged gets the same pixels as the baked ones instead of a
 * smooth vector stroke. Drawn on top of the patch-cable bake. Same p as
 * nodeGraphGlGraphWireBakeUpdate. Returns the picture, or null (none live).
 */
function nodeGraphGlGraphWireLiveBakeUpdate(p) {
  const st = nodeGraphGlGraphState;
  const list = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < st.wires.length; i += 1) {
    const wire = st.wires[i];
    if (!nodeGraphGlGraphWireIsLive(wire)) continue;
    if (wire.dotOnly) continue;
    const xy = wire.xy;
    if (!xy || xy.length < 4) continue;
    list.push({ wire, picked: false });
    for (let q = 0; q < xy.length; q += 2) {
      const x = xy[q];
      const y = xy[q + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  // Same Z order as the vector path: cables from one port together, modulation cables last.
  {
    const rank = new Map(nodeGraphGlGraphWireDrawOrder(st.wires).map((idx, pos) => [st.wires[idx], pos]));
    list.sort((a, b) => (rank.get(a.wire) ?? 0) - (rank.get(b.wire) ?? 0));
  }
  if (!list.length || !Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
    nodeGraphGlGraphWireLiveBakeDrop();
    return null;
  }
  const edge = Math.ceil(Math.max(p.halfWorld, p.traceHalf, p.paramHalf) + p.feather + 4);
  const max = NODE_GRAPH_WIRE_BAKE_MAX;
  const rx0 = Math.floor(x0) - edge;
  const ry0 = Math.floor(y0) - edge;
  const spanW = Math.ceil(x1) + edge - rx0;
  const spanH = Math.ceil(y1) + edge - ry0;
  // Same rule as the patch bake: 1 px per world px, below that only when
  // the cable is longer than the cap.
  const scale = Math.min(1, max / Math.max(1, spanW), max / Math.max(1, spanH));
  const pw = Math.max(1, Math.min(max, Math.ceil(spanW * scale)));
  const ph = Math.max(1, Math.min(max, Math.ceil(spanH * scale)));
  const canvas = st.wireLiveBake?.canvas || document.createElement("canvas");
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  const batch = typeof nodeGraphGlLinesBegin === "function"
    ? nodeGraphGlLinesBegin(canvas, [0, 0, 0, 0], { scale: 1, transparent: true, camera: { x: rx0, y: ry0, zoom: scale } })
    : null;
  if (!batch) {
    nodeGraphGlGraphWireLiveBakeDrop();
    return null;
  }
  nodeGraphGlGraphWireBakeStroke(batch, list, p);
  if (nodeGraphGlLinesEnd(batch, "alpha") === false) {
    nodeGraphGlGraphWireLiveBakeDrop();
    return null;
  }
  st.wireLiveBake = { canvas, x: rx0, y: ry0, w: pw / scale, h: ph / scale, scale };
  return st.wireLiveBake;
}

// UIDEV "pixelate wire dots on zoom" (off by default; off = the live vector
// end dots below, untouched). On: each module's wire end dots are baked at
// zoom 1 (world px) into that module's own small picture, and the picture is
// drawn as an image quad in that module's stack layer (where the vector dots
// were), so a module in front still covers the dots of the one behind. Its
// filter follows the module pictures (nearest above 2.5x, set at replay).
// Never re-baked mid-gesture; a settled present re-bakes only the modules
// whose dots changed (position, size, colour, selection, square/round).
// Dots of a live wire (drag / port-connection preview) and free ends stay
// vector. Independent of "pixelate wires on zoom".
function nodeGraphGlGraphDotBakeWanted(view, frameCamera) {
  if (view || !frameCamera) return false;
  return typeof nodeGraphPixelateWireDotsOnZoom === "function" && nodeGraphPixelateWireDotsOnZoom();
}

function nodeGraphGlGraphDotBakeDrop() {
  const bake = nodeGraphGlGraphState.dotBake;
  nodeGraphGlGraphState.dotBake = null;
  if (!bake) return;
  for (const entry of bake.byNode.values()) {
    entry.canvas.width = 1;
    entry.canvas.height = 1;
  }
}

/**
 * Bake (or reuse) every stacked module's end dots. p: { stackedIds, railEnds,
 * railEnd, dotWorld, paramDotWorld, feather, gesturing }. Returns the bake
 * ({ byNode: id -> { canvas, x, y, w, h, sig } }), or null (vector dots).
 */
function nodeGraphGlGraphDotBakeUpdate(p) {
  const st = nodeGraphGlGraphState;
  const prev = st.dotBake;
  // Stage 3: always bake live jack dots. The old mid-gesture hold deferred them.
  const selected = typeof nodeGraphSelectedWireEntries === "function" ? nodeGraphSelectedWireEntries() : [];
  const selectedRgba = [0.95, 0.86, 0.45, 1];
  const perNode = new Map();
  for (let i = 0; i < st.wires.length; i += 1) {
    const wire = st.wires[i];
    if (nodeGraphGlGraphWireIsLive(wire)) continue;
    if (!wire.xy || wire.xy.length < 4) continue;
    const picked = selected.some((entry) =>
      (entry.kind || "signal") === wire.kind && Number(entry.index) === wire.index,
    );
    const dots = wire.dots || [];
    for (let d = 0; d < dots.length; d += 1) {
      const dot = dots[d];
      if (!dot.node || !p.stackedIds.has(dot.node)) continue;
      let x = dot.x;
      let y = dot.y;
      const snapEnd = dot.param && p.railEnds.length ? p.railEnd(x, y) : null;
      if (snapEnd) { x = snapEnd.x; y = snapEnd.y; }
      const reach = dot.param ? p.paramDotWorld : p.dotWorld;
      if (!(reach > 0) || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      let own = perNode.get(dot.node);
      if (!own) perNode.set(dot.node, (own = []));
      own.push({ x, y, reach, rgba: picked ? selectedRgba : dot.rgba, square: dot.square });
    }
  }
  const mix = nodeGraphGlGraphWireBakeMix;
  const max = NODE_GRAPH_WIRE_BAKE_MAX;
  const byNode = new Map();
  let failed = false;
  for (const [id, ends] of perNode) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const e of ends) {
      if (e.x - e.reach < x0) x0 = e.x - e.reach;
      if (e.y - e.reach < y0) y0 = e.y - e.reach;
      if (e.x + e.reach > x1) x1 = e.x + e.reach;
      if (e.y + e.reach > y1) y1 = e.y + e.reach;
    }
    const edge = Math.ceil(p.feather + 2);
    const rx0 = Math.floor(x0) - edge;
    const ry0 = Math.floor(y0) - edge;
    const pw = Math.max(1, Math.min(max, Math.ceil(x1) + edge - rx0));
    const ph = Math.max(1, Math.min(max, Math.ceil(y1) + edge - ry0));
    let h = 2166136261;
    for (const v of [rx0, ry0, pw, ph, p.feather, ends.length, nodeGraphGlGraphWireDotLight()]) h = mix(h, v);
    for (const e of ends) {
      h = mix(h, e.x);
      h = mix(h, e.y);
      h = mix(h, e.reach);
      h = mix(h, e.square ? 1 : 0);
      const c = e.rgba || [];
      for (let k = 0; k < 4; k += 1) h = mix(h, c[k]);
    }
    const old = prev?.byNode.get(id);
    if (old && old.sig === h) {
      byNode.set(id, old);
      continue;
    }
    const canvas = old?.canvas || document.createElement("canvas");
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    const batch = typeof nodeGraphGlLinesBegin === "function"
      ? nodeGraphGlLinesBegin(canvas, [0, 0, 0, 0], { scale: 1, transparent: true, camera: { x: rx0, y: ry0, zoom: 1 } })
      : null;
    if (!batch) {
      failed = true;
      break;
    }
    for (const e of ends) nodeGraphGlGraphDrawWireEnd(batch, e, p.feather);
    // "max": straight coverage, same as the free-end dot canvas, so the
    // image quad composites like the vector dot (no dark fringe).
    if (nodeGraphGlLinesEnd(batch, "max") === false) {
      failed = true;
      break;
    }
    // New picture: a fresh key makes the cached texture re-upload once.
    st.dotBakeSerial = (st.dotBakeSerial || 0) + 1;
    canvas.src = `wiredots:${st.dotBakeSerial}`;
    byNode.set(id, { canvas, x: rx0, y: ry0, w: pw, h: ph, sig: h });
  }
  if (failed) {
    nodeGraphGlGraphDotBakeDrop();
    return null;
  }
  if (prev) {
    for (const [id, entry] of prev.byNode) {
      if (byNode.get(id) === entry) continue;
      if (byNode.get(id)?.canvas === entry.canvas) continue;
      entry.canvas.width = 1;
      entry.canvas.height = 1;
    }
  }
  st.dotBake = { byNode };
  return st.dotBake;
}

/** The baked cables, under whatever the wire batch just presented (live drag strokes stay on top). */
function nodeGraphGlGraphWireBakeDraw(wireCanvas, cam, zoom, backing) {
  const bake = nodeGraphGlGraphState.wireBake;
  const live = nodeGraphGlGraphState.wireLiveBake;
  if ((!bake?.canvas && !live?.canvas) || !wireCanvas || !cam || !(zoom > 0)) return;
  if (typeof nodeGraphSharedGlFaceTextureOnly === "function" && nodeGraphSharedGlFaceTextureOnly(wireCanvas)) return;
  const ctx = wireCanvas.getContext("2d");
  if (!ctx) return;
  const k = zoom * (backing > 0 ? backing : 1);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  // Same filter rule as the module pictures: nearest-neighbour above 2.5x.
  ctx.imageSmoothingEnabled = !(zoom > 2.5);
  if (bake?.canvas) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.drawImage(bake.canvas, (bake.x - cam.x) * k, (bake.y - cam.y) * k, bake.w * k, bake.h * k);
  }
  // A cable being dragged: its own zoom-1 picture, on top of the patch cables.
  if (live?.canvas) {
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(live.canvas, (live.x - cam.x) * k, (live.y - cam.y) * k, live.w * k, live.h * k);
  }
  ctx.restore();
}

function nodeGraphGlGraphConstraintMarksAllowed() {
  const body = document.body;
  if (!body || body.classList.contains("node-screen-solo-active")) return false;
  if (body.classList.contains("keyboard-debug-hidden") && !body.classList.contains("constraint-guide-visible")) {
    return false;
  }
  return true;
}

const NODE_GRAPH_CONSTRAINT_INK = {
  cpu: [240 / 255, 179 / 255, 95 / 255, 1],
  ram: [95 / 255, 199 / 255, 238 / 255, 1],
  gpu: [192 / 255, 131 / 255, 255 / 255, 1],
};

function nodeGraphGlGraphDrawConstraintBadges(batch, toX, toY, zoom, cssW, cssH) {
  if (!batch || !nodeGraphGlGraphConstraintMarksAllowed()) return;
  const marks = nodeGraphGlGraphState.chrome?.constraints || [];
  const bodyClasses = document.body.classList;
  for (let i = 0; i < marks.length; i += 1) {
    const box = marks[i].box;
    const keys = marks[i].keys.filter((key) =>
      NODE_GRAPH_CONSTRAINT_INK[key] && bodyClasses.contains(`node-constraint-${key}-active`));
    if (!keys.length) continue;
    const s = zoom > 0 ? zoom : 1;
    let right = box.x + box.w - 4;
    for (let k = keys.length - 1; k >= 0; k -= 1) {
      const key = keys[k];
      const label = key.toUpperCase();
      const bwWorld = 10 + label.length * 6;
      const bhWorld = 12;
      right -= bwWorld;
      const ink = NODE_GRAPH_CONSTRAINT_INK[key];
      const fill = [ink[0] * 0.28 + 0.02, ink[1] * 0.28 + 0.02, ink[2] * 0.28 + 0.03, 0.94];
      const x = toX(right);
      const y = toY(box.y + 3);
      const bw = bwWorld * s;
      const bh = bhWorld * s;
      if (nodeGraphGlGraphOutside(x, y, bw, bh, cssW, cssH)) {
        right -= 2;
        continue;
      }
      nodeGraphGlLinesRect(batch, x - 1, y - 1, bw + 2, bh + 2, ink);
      nodeGraphGlLinesRect(batch, x, y, bw, bh, fill);
      if (typeof nodeGraphGlLinesText === "function") {
        nodeGraphGlLinesText(batch, label, x + bw * 0.5, y + bh * 0.5, nodeGraphGlGraphTextOpts({
          px: Math.max(8, 9 * s),
          rgba: ink,
          align: "center",
          baseline: "middle",
          weight: 700,
        }));
      }
      right -= 2;
    }
  }
}

function nodeGraphGlConstraintGuidePresent() {
  // A screen HUD, not camera content. Drawn on the same live path as the graph.
  nodeGraphGlGraphState.guideDirty = false;
  const guide = document.querySelector(".node-constraint-color-guide");
  if (!guide || typeof nodeGraphGlLinesBegin !== "function") return;
  guide.classList.add("gl-constraint-hits");
  let canvas = document.getElementById("nodeGlConstraintHud");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "nodeGlConstraintHud";
    canvas.className = "node-gl-constraint-hud";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
  }
  const hidden = !nodeGraphGlGraphConstraintMarksAllowed()
    || getComputedStyle(guide).display === "none";
  canvas.hidden = hidden;
  if (hidden) return;
  const width = Math.max(1, Math.ceil(guide.offsetWidth));
  const height = Math.max(1, Math.ceil(guide.offsetHeight));
  const host = document.getElementById("nodeGraphWorkspace");
  const hostRect = host?.getBoundingClientRect();
  const left = hostRect ? hostRect.left + Math.max(0, (hostRect.width - width) * 0.5) : 8;
  const top = hostRect ? Math.max(8, hostRect.bottom - height - 8) : 8;
  guide.style.left = `${left}px`;
  guide.style.top = `${top}px`;
  canvas.style.left = `${left}px`;
  canvas.style.top = `${top}px`;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const batch = nodeGraphGlLinesBegin(canvas, [0.012, 0.02, 0.027, 0.86], {
    scale: 1,
    transparent: true,
    camera: { x: 0, y: 0, zoom: 1 },
  });
  if (!batch) return;
  const stacks = guide.querySelectorAll(".node-constraint-stack");
  for (let i = 0; i < stacks.length; i += 1) {
    const stack = stacks[i];
    const key = stack.getAttribute("data-constraint-stack") || "cpu";
    const ink = NODE_GRAPH_CONSTRAINT_INK[key] || [1, 1, 1, 1];
    const parts = stack.querySelectorAll(".node-constraint-chip, .node-constraint-metrics");
    for (let p = 0; p < parts.length; p += 1) {
      const part = parts[p];
      if (getComputedStyle(part).display === "none") continue;
      const box = part.getBoundingClientRect();
      const x = box.left - left;
      const y = box.top - top;
      if (!(box.width > 1) || !(box.height > 1)) continue;
      const checked = Boolean(part.querySelector("input")?.checked);
      const mix = checked ? 0.42 : 0.16;
      const fill = [ink[0] * mix + 0.02, ink[1] * mix + 0.02, ink[2] * mix + 0.03, 0.92];
      nodeGraphGlLinesRect(batch, x, y, box.width, box.height, fill);
      const text = String(part.textContent || "").replace(/\s+/g, " ").trim();
      if (text && typeof nodeGraphGlLinesText === "function") {
        nodeGraphGlLinesText(batch, text, x + box.width * 0.5, y + box.height * 0.5, nodeGraphGlGraphTextOpts({
          px: 11,
          rgba: ink,
          align: "center",
          baseline: "middle",
          weight: 700,
        }));
      }
    }
  }
  nodeGraphGlLinesEnd(batch, "alpha");
}

// Replay the cached mesh with the live camera (ZP-2 / ZP-3). Face quads in it
// sample each face's GPU texture (picture-device face textures), so a replay
// shows the latest display frame with no rebuild, no CSS reads and no upload.
// layers: "all" (gesture) or "dots" (a display frame: only the dots layer holds
// face quads). Returns false when there is no valid cached mesh.
function nodeGraphGlGraphReplayMesh(layers = "all") {
  const mesh = nodeGraphGlGraphState.mesh;
  if (!mesh || mesh.gen !== nodeGraphGlGraphState.gen || nodeGraphGlGraphState.view) return false;
  const canvas = nodeGraphGlGraphState.canvas;
  if (!canvas || mesh.w !== canvas.width || mesh.h !== canvas.height) return false;
  const host = document.getElementById("nodeGraphWorkspace");
  if (!host) return false;
  const zoom = nodeGraphGlGraphZoom();
  const cam = typeof nodeGraphWireCameraViewBox === "function" ? nodeGraphWireCameraViewBox(host) : { x: 0, y: 0 };
  const frameCamera = { x: cam.x, y: cam.y, zoom };
  nodeGraphGlGraphSyncRetainedModules(mesh, frameCamera);
  // Zoom-1 pictures, nearest-neighbour above 2.5x, chosen at replay time.
  const pixelated = zoom > 2.5;
  const pictures = mesh.pictures || [];
  for (let i = 0; i < pictures.length; i += 1) {
    const pin = pictures[i].pin;
    pictures[i].nearest = pin ? pin === "nearest" : pixelated;
  }
  // mesh.batches: [plates, wires, contacts, veil, trail]. The module stacks
  // (display quads + ink) live in the plates batch; a displays-only frame
  // replays that batch alone (it clears its own canvas).
  const displaysOnly = layers === "displays";
  const to = displaysOnly ? 1 : mesh.batches.length;
  let ok = true;
  for (let i = 0; i < to; i += 1) {
    const held = mesh.batches[i];
    if (!held) continue;
    held.camera = frameCamera;
    held.textPixelated = pixelated;
    if (nodeGraphGlLinesEnd(held, held._blend || "alpha") === false) ok = false;
  }
  if (!displaysOnly && mesh.wireBake) {
    nodeGraphGlGraphWireBakeDraw(mesh.batches[1]?.canvas, frameCamera, zoom, mesh.wireScale);
  }
  if (!displaysOnly) {
    mesh.cam = { x: frameCamera.x, y: frameCamera.y, zoom };
    if (typeof nodeGraphPositionGridHtml === "function") nodeGraphPositionGridHtml();
  }
  return ok;
}

// Moving or selecting a module changes its transform/rim, not its recorded ink.
function nodeGraphGlGraphSyncRetainedModules(mesh, camera) {
  const batch = mesh?.batches?.[0];
  if (!batch?.layers || !camera) return;
  batch.camera = camera;
  const drag = nodeGraphMvp?.wireDragging;
  const endpoint = drag?.endpoint;
  const key = `${nodeGraphGlGraphState.moduleMoveEpoch || 0}|${nodeGraphGlGraphLiveKey()}|${drag?.active ? 1 : 0}:${endpoint?.node || ""}:${endpoint?.io || ""}:${endpoint?.port || endpoint?.param || ""}`;
  if (mesh.moduleStateKey === key && mesh.moduleLayers === batch.layers) return;
  mesh.moduleStateKey = key;
  mesh.moduleLayers = batch.layers;
  const order = new Map(nodeGraphModuleStackNodes(nodeGraphMvp?.patch).map((node, i) => [String(node.id), i]));
  batch.layers.sort((a, b) => (order.get(a.moduleRecord?.id) ?? -1) - (order.get(b.moduleRecord?.id) ?? -1));
  const ranges = [];
  const style = nodeGraphGlGraphState.plateStyle;
  const ink = (name, fallback) => typeof nodeGraphGlLinesCss === "function"
    ? nodeGraphGlLinesCss(style?.getPropertyValue(name) || fallback) : null;
  const selectedInk = ink("--node-module-selected-stroke", "#f2db73");
  const idleInk = ink("--node-module-idle-stroke", "#3a4248");
  const visit = (layer, id, selected, offset) => {
    for (const outline of layer.outlines || []) {
      if (outline.nodeId !== id || outline.dimShape) continue;
      if (outline.selected !== selected) {
        outline.selected = selected;
        outline.rgba = selected ? selectedInk : idleInk;
      }
      const jacks = nodeGraphGlGraphState.chrome?.byId?.get(id)?.jacks || [];
      for (const dot of outline.jacks || []) {
        const jack = jacks.find(j => Math.abs(j.x - offset.x - dot.x) < 0.1 && Math.abs(j.y - offset.y - dot.y) < 0.1);
        if (jack) dot.rgba = jack.lit || nodeGraphGlGraphJackDragging(jack)
          ? nodeGraphGlGraphLitStroke(jack.rgba) : nodeGraphGlGraphUnlitStroke(jack.rgba);
      }
    }
    for (const child of layer.layers || []) visit(child, id, selected, offset);
  };
  for (let i = 0; i < batch.layers.length; i++) {
    const layer = batch.layers[i];
    const rec = layer.moduleRecord;
    if (!rec) continue;
    const box = nodeGraphModuleGeometryGet(rec.id)?.box;
    layer.worldOffset = box ? { x: box.x - rec.x, y: box.y - rec.y } : { x: 0, y: 0 };
    visit(layer, rec.id, Boolean(nodeGraphNodeElement(rec.id)?.classList.contains("selected")), layer.worldOffset);
    ranges.push({ ids: [rec.id], layerStart: i, layerEnd: i + 1 });
  }
  if (ranges.length) mesh.plateGroupLayers = ranges;
  for (const light of batch.lights || []) {
    const box = nodeGraphModuleGeometryGet(light.id)?.box;
    if (box) { light.x = box.x; light.y = box.y; }
    const selected = Boolean(nodeGraphNodeElement(light.id)?.classList.contains("selected"));
    if (light.selected !== selected) {
      light.selected = selected;
      light.base = (selected ? selectedInk : idleInk)?.slice(0, 3) || light.base;
    }
  }
}

// Live scopes painted their face textures. Replay the batch that holds the
// module stacks (face quads). A full present would rebuild every cable and re-read CSS.
function nodeGraphGlGraphPresentDisplaysOnly() {
  if (nodeGraphGlGraphState.view) return false;
  return nodeGraphGlGraphReplayMesh("displays");
}

/**
 * True when a GPU pass composites this face and draws its frame and face
 * text at screen resolution (stage 2): a live workspace face, or one in a
 * Canvas view tile / screen solo face host. A face still shown as its own 2D
 * canvas keeps them in the picture.
 */
function nodeGraphGlGraphDisplayInkInPass(canvas) {
  return Boolean(canvas?._wfGlSession)
    && typeof nodeGraphSharedGlFaceTextureOnly === "function"
    && nodeGraphSharedGlFaceTextureOnly(canvas);
}

/**
 * Screen-resolution ink of one waterfall face, over its picture quad at
 * (x, y, w, h) in the batch's units: the frame (left plate margin + fade,
 * NODE_GRAPH_WATERFALL_FRAME via nodeGraphWaterfallFramePx) and the face text
 * strip (nodeGraphFaceTextSet). Layout is the face's own pixel grid, so
 * insets match the plot box at any zoom; only the ink resolution changes.
 */
function nodeGraphGlGraphDrawDisplayInk(batch, canvas, x, y, w, h) {
  if (!batch || !nodeGraphGlGraphDisplayInkInPass(canvas)) return;
  const fw = canvas.width;
  const fh = canvas.height;
  if (!(fw > 0) || !(fh > 0) || !(w > 0) || !(h > 0)) return;
  const kx = w / fw;
  const ky = h / fh;
  const plate = nodeGraphGlGraphParseCssColor(canvas._wfGlSession.plateCss || "#000000", [0, 0, 0, 1]);
  const frame = typeof nodeGraphWaterfallFramePx === "function" ? nodeGraphWaterfallFramePx(canvas) : null;
  if (frame) {
    // Solid plate margin, then a continuous dithered fade over fadeLeft
    // (a mask; the tape is unchanged). Same helper as the module present.
    if (typeof nodeGraphWaterfallFramePresent === "function") {
      nodeGraphWaterfallFramePresent(batch, x, y, h, frame, plate, kx);
    }
  }
  const cells = canvas._faceText;
  if (!Array.isArray(cells) || !cells.length) return;
  // Face px per CSS px x ink scale, the same grid the present used.
  const ink = typeof nodeGraphGlLinesInkScale === "function" ? nodeGraphGlLinesInkScale(canvas) : 1;
  const dpr = Math.max(1, fw / Math.max(1, canvas.clientWidth || fw)) * ink;
  const px = 13 * dpr;
  const stripH = Math.min(fh, canvas._faceTextReservePx || 0);
  if (stripH > 0) {
    nodeGraphGlLinesRect(batch, x, y + (fh - stripH) * ky, w, stripH * ky, [plate[0], plate[1], plate[2], 1]);
    nodeGraphGlLinesRect(batch, x, y + (fh - stripH) * ky, w, Math.max(1, Math.round(dpr)) * ky, [0.22, 0.26, 0.33, 1]);
  }
  const family = "\"Cascadia Mono\", Consolas, \"Courier New\", monospace";
  const opts = (rgba) => nodeGraphGlGraphTextOpts({ px: px * ky, rgba, align: "left", baseline: "bottom", weight: 400, family });
  const dim = opts([0.5, 0.78, 0.85, 1]);
  const bright = opts([0.95, 0.96, 1, 1]);
  const measure = (t) => (typeof nodeGraphGlLinesMeasureText === "function"
    ? nodeGraphGlLinesMeasureText(t, px, family, 400)
    : t.length * px * 0.6);
  const baseY = y + (fh - 6 * dpr) * ky;
  const colW = fw / cells.length;
  for (let i = 0; i < cells.length; i += 1) {
    const l = String(cells[i][0]);
    const v = String(cells[i][1]);
    const gap = px * 0.45;
    const lw = measure(l);
    const fx = colW * i + Math.max(4 * dpr, (colW - (lw + gap + measure(v))) * 0.5);
    nodeGraphGlLinesText(batch, l, x + fx * kx, baseY, dim);
    nodeGraphGlLinesText(batch, v, x + (fx + lw + gap) * kx, baseY, bright);
  }
}

/** A group's display ink: face frame + text, then Output pause bars while paused. */
function nodeGraphGlGraphDrawGroupInk(ink, group, toX, toY, zoom, cssW, cssH, cameraOn) {
  if (!ink) return;
  const outputPaused = typeof nodeGraphLiveEngineIsPaused === "function" && nodeGraphLiveEngineIsPaused();
  for (let i = 0; i < group.displays.length; i += 1) {
    const face = group.displays[i];
    if (!face.canvas || !(face.w > 0) || !(face.h > 0)) continue;
    const rect = nodeGraphGlGraphDisplayScreenRect(face, toX, toY, zoom);
    if (!(rect.w > 1) || !(rect.h > 1)) continue;
    if (!cameraOn && (rect.x + rect.w < 0 || rect.y + rect.h < 0 || rect.x > cssW || rect.y > cssH)) continue;
    nodeGraphGlGraphDrawDisplayInk(ink, face.canvas, rect.x, rect.y, rect.w, rect.h);
    if (outputPaused && face.output && typeof paintNodeGraphOutputPauseBars === "function") {
      paintNodeGraphOutputPauseBars(ink, rect.w, rect.h, { x: rect.x, y: rect.y });
    }
  }
}

/**
 * Face text or frame changed (nodeGraphFaceTextSet): rewrite that group's ink
 * layer in the held mesh and replay the displays. The picture is not re-presented.
 */
function nodeGraphGlGraphDisplayInkDirty(canvas) {
  const mesh = nodeGraphGlGraphState.mesh;
  const held = mesh && mesh.gen === nodeGraphGlGraphState.gen ? mesh.inks?.get(canvas) : null;
  if (!held || !mesh.cam) {
    nodeGraphGlGraphPresentSoon();
    return;
  }
  const layer = held.layer;
  layer.n = 0;
  layer.on = 0;
  layer.tn = 0;
  layer.texts = [];
  layer.strokes = null;
  // The held mesh is in zoom-1 world px (camera uniform): identity projection.
  const same = (v) => v;
  nodeGraphGlGraphDrawGroupInk(layer, held.group, same, same, 1, mesh.w, mesh.h, true);
  nodeGraphGlGraphPresentDisplaysSoon();
}

/** The display (published zoom-1 rect, same as its quad) of module id under a world point. */
function nodeGraphGlGraphDisplayAt(id, x, y) {
  const displays = nodeGraphGlGraphState.displays || [];
  for (let i = displays.length - 1; i >= 0; i -= 1) {
    const face = displays[i];
    if (face.id === id && x >= face.x && x <= face.x + face.w && y >= face.y && y <= face.y + face.h) return face;
  }
  return null;
}

function nodeGraphGlGraphDrawStackGroup(batch, group, ctx) {
  if (!nodeGraphGlGraphState.view && batch.camera) {
    // Each module keeps its ink in its own transformable record. Moving or
    // raising one must not re-record the other modules that shared its group.
    for (const plate of group.plates) {
      const moduleLayer = nodeGraphGlLinesLayer(batch);
      if (!moduleLayer) continue;
      moduleLayer.moduleRecord = { id: String(plate.id), x: plate.x, y: plate.y };
      nodeGraphGlGraphDrawStackGroupContents(moduleLayer, {
        plates: [{ ...plate }], displays: group.displays.filter(d => d.id === plate.id).map(d => ({ ...d })),
      }, ctx);
    }
    return;
  }
  nodeGraphGlGraphDrawStackGroupContents(batch, group, ctx);
}

function nodeGraphGlGraphDrawStackGroupContents(batch, group, ctx) {
  const toX = ctx.toX;
  const toY = ctx.toY;
  const layoutZoom = ctx.layoutZoom;
  const cssW = ctx.cssW;
  const cssH = ctx.cssH;
  const zoom = ctx.zoom;
  const plateStyle = ctx.plateStyle;
  const borderOn = ctx.borderOn;
  const borderIdle = ctx.borderIdle;
  const pixelated = ctx.pixelated;
  const pictures = ctx.pictures;
  const inks = ctx.inks;
  const captionsById = ctx.captionsById;
  const shapesById = ctx.shapesById;
  const chromeAll = ctx.chromeAll;
  const chromeById = ctx.chromeById;
  const ambientDark = ctx.ambientDark;
  const endsByNode = ctx.endsByNode || new Map();
  const dotBake = ctx.dotBake;
  const wireFeather = ctx.wireFeather;
  const frameCamera = ctx.frameCamera;
  const gesturing = ctx.gesturing;
  const body = nodeGraphGlLinesLayer(batch);
  if (!body) return;
  // Ambient light layers, created now so they draw after the body: the dim and the module text
  // (routed out of the body so the dim does not double up on it). The dim skips the stroke band,
  // so the body's own stroke stays lit; no second "emit" stroke is drawn over it.
  let dimLayer = null;
  if (ambientDark > 0) {
    dimLayer = nodeGraphGlLinesLayer(batch);
    // The face (slider wells and fills) is a weak light source of its own: drawn after the dim,
    // dimmed only a little, and it does not spill onto anything.
    const faceLayer = nodeGraphGlLinesLayer(batch);
    if (faceLayer) {
      faceLayer.alphaMul = 1 - ambientDark * (1 - NODE_FACE_LIGHT);
      body.overLayer = faceLayer;
    }
    const textLayer = nodeGraphGlLinesLayer(batch);
    if (textLayer) {
      textLayer.textDark = Math.min(ambientDark, 1 - NODE_TEXT_FLOOR);
      body.textLayer = textLayer;
    }
  }
  const captions = [];
  const shapes = [];
  for (let i = 0; i < group.plates.length; i += 1) {
    const plate = group.plates[i];
    nodeGraphGlGraphState.chrome = chromeById?.get(plate.id) || chromeById?.empty || chromeAll;
    nodeGraphGlGraphDrawPlate(body, plate, toX, toY, layoutZoom, cssW, cssH, plateStyle, borderOn, borderIdle);
    nodeGraphGlGraphDrawChrome(body, toX, toY, layoutZoom, cssW, cssH, nodeGraphGlGraphIoOverlay(plate.id));
    const ownCaptions = captionsById.get(plate.id);
    if (ownCaptions) captions.push(...ownCaptions);
    const ownShapes = shapesById.get(plate.id);
    if (ownShapes) shapes.push(...ownShapes);
  }
  nodeGraphGlGraphState.chrome = chromeAll;
  if (typeof nodeGraphModuleFaceDrawAllGl === "function") {
    nodeGraphModuleFaceDrawAllGl(body, group.plates, toX, toY, layoutZoom, cssW, cssH);
  }
  if (typeof nodeGraphModuleRailsDrawGl === "function") {
    nodeGraphModuleRailsDrawGl(body, group.plates, toX, toY, layoutZoom, cssW, cssH);
  }
  // Ambient light: darken what the body drew inside the plate (plate, chrome, parameter face); the
  // stroke is outside the dim. Displays and their ink are drawn after this, so they stay lit too.
  if (ambientDark > 0) {
    if (dimLayer) {
      // The body (plate, chrome) is darkened; text and the face are lit layers drawn after this.
      for (let i = 0; i < group.plates.length; i += 1) {
        nodeGraphGlGraphState.chrome = chromeById?.get(group.plates[i].id) || chromeById?.empty || chromeAll;
        nodeGraphGlGraphDrawPlate(dimLayer, group.plates[i], toX, toY, layoutZoom, cssW, cssH, plateStyle, borderOn, borderIdle, "dim", ambientDark);
      }
      nodeGraphGlGraphState.chrome = chromeAll;
    }
  }
  if (group.displays.length) {
    // Pictures (cheap zoom-1 face textures), then their screen-res ink.
    const pics = nodeGraphGlLinesLayer(batch);
    for (let i = 0; i < group.displays.length; i += 1) {
      const face = group.displays[i];
      if (!face.canvas || !(face.w > 0) || !(face.h > 0)) continue;
      const rect = nodeGraphGlGraphDisplayScreenRect(face, toX, toY, layoutZoom);
      if (!(rect.w > 1) || !(rect.h > 1)) continue;
      if (!frameCamera && (rect.x + rect.w < 0 || rect.y + rect.h < 0 || rect.x > cssW || rect.y > cssH)) continue;
      // A face that pins its filter keeps it at every zoom.
      const pin = nodeGraphGlGraphFacePin(face.canvas);
      const hasTex = typeof nodeGraphSharedGlFaceTexture === "function"
        ? Boolean(nodeGraphSharedGlFaceTexture(face.canvas))
        : true;
      if (!hasTex && typeof nodeGraphGlLinesRect === "function") {
        // No live ink yet (dragged in while paused): still show the black screen.
        nodeGraphGlLinesRect(pics, rect.x, rect.y, rect.w, rect.h, [0, 0, 0, 1]);
        continue;
      }
      const picture = nodeGraphGlLinesImage(pics, face.canvas, rect.x, rect.y, rect.w, rect.h, {
        nearest: pin ? pin === "nearest" : pixelated,
        // Pan/zoom already froze the face pixels. Re-upload only when displays paint.
        cache: gesturing,
        alpha: 1,
      });
      if (picture) {
        picture.pin = pin;
        picture.nodeId = face.id;
        // Display Out with Mask Off lets the processed picture spill over this face's own plate (zoom-1 world px).
        const ownPlate = frameCamera ? group.plates.find((p) => p.id === face.id) : null;
        picture.plate = ownPlate ? { x: ownPlate.x, y: ownPlate.y, w: ownPlate.w, h: ownPlate.h } : null;
        picture.holes = nodeGraphGlGraphJackHoles(
          chromeById?.get(face.id)?.jacks || [],
          group.plates.find((p) => p.id === face.id) || null,
          plateStyle,
          frameCamera || { x: 0, y: 0, zoom: layoutZoom },
          batch.scale || 1,
        );
        pictures.push(picture);
      }
    }
    const ink = nodeGraphGlLinesLayer(batch);
    nodeGraphGlGraphDrawGroupInk(ink, group, toX, toY, layoutZoom, cssW, cssH, Boolean(frameCamera));
    if (inks) for (let i = 0; i < group.displays.length; i += 1) inks.set(group.displays[i].canvas, { layer: ink, group });
  }
  // View B: a dark veil over each whole module, under its jacks, labels and wire dots.
  const veilAlpha = typeof nodeGraphIoViewConfig === "function" ? Number(nodeGraphIoViewConfig().veil) || 0 : 0;
  if (veilAlpha > 0) {
    const veil = nodeGraphGlLinesLayer(batch);
    if (veil) {
      for (let i = 0; i < group.plates.length; i += 1) {
        const plate = group.plates[i];
        if (!nodeGraphGlGraphIoOverlay(plate.id)) continue;
        nodeGraphGlLinesRect(veil, toX(plate.x), toY(plate.y), plate.w * layoutZoom, plate.h * layoutZoom, [0, 0, 0, veilAlpha]);
      }
    }
  }
  // IO overlay: jacks and labels of opted-in modules, drawn over their display.
  let ioLayer = null;
  for (let i = 0; i < group.plates.length; i += 1) {
    const plate = group.plates[i];
    if (!nodeGraphGlGraphIoOverlay(plate.id)) continue;
    ioLayer = ioLayer || nodeGraphGlLinesLayer(batch);
    if (!ioLayer) break;
    nodeGraphGlGraphState.chrome = chromeById?.get(plate.id) || chromeById?.empty || chromeAll;
    nodeGraphGlGraphDrawPlate(ioLayer, plate, toX, toY, layoutZoom, cssW, cssH, plateStyle, borderOn, borderIdle, "rim");
    nodeGraphGlGraphDrawLabels(ioLayer, toX, toY, layoutZoom, cssW, cssH);
    for (const pill of nodeGraphGlGraphState.chrome?.pills || []) {
      nodeGraphGlGraphDrawPill(ioLayer, pill, toX, toY, layoutZoom);
    }
    nodeGraphGlGraphState.chrome = chromeAll;
  }
  if (endsByNode.size || dotBake) {
    // UIDEV wire dot shadows off: the dots' soft edge lands unmultiplied
    // where nothing is under it on this canvas, so it reads as part of the
    // cable below instead of a dim ring (see "straight" in gl-line-renderer).
    const dotsStraight = typeof nodeGraphWireDotShadows === "function" && !nodeGraphWireDotShadows();
    let endsLayer = null;
    const newEndsLayer = () => {
      const layer = nodeGraphGlLinesLayer(batch);
      if (layer && dotsStraight) layer.quadBlend = "straight";
      return layer;
    };
    for (let i = 0; i < group.plates.length; i += 1) {
      const bakedDots = dotBake ? dotBake.byNode.get(group.plates[i].id) : null;
      if (bakedDots) {
        // This module's baked dots, in its own stack (front modules cover them).
        endsLayer = endsLayer || newEndsLayer();
        const picture = nodeGraphGlLinesImage(endsLayer, bakedDots.canvas, bakedDots.x, bakedDots.y, bakedDots.w, bakedDots.h, {
          nearest: pixelated,
          cache: true,
          alpha: 1,
        });
        if (picture) {
          picture.pin = "";
              picture.nodeId = group.plates[i].id;
          if (dotsStraight) picture.blend = "straight";
          pictures.push(picture);
        }
      }
      const own = endsByNode.get(group.plates[i].id);
      if (!own) continue;
      endsLayer = endsLayer || newEndsLayer();
      for (let d = 0; d < own.length; d += 1) nodeGraphGlGraphDrawWireEnd(endsLayer, own[d], wireFeather);
    }
  }
  // Own layer, after the face textures: the button fill is part of the face picture, so a caption in the
  // body layer would sit under it (Toggle / Momentary showed no Off / On text).
  if (captions.length) {
    nodeGraphGlGraphDrawButtonCaptions(nodeGraphGlLinesLayer(batch) || body, toX, toY, layoutZoom, cssW, cssH, captions);
  }
  // Round shapes paint their own plate: above this group's plate fill.
  if (shapes.length) {
    nodeGraphGlGraphDrawRoundShapes(nodeGraphGlLinesLayer(batch), toX, toY, zoom, Boolean(frameCamera), shapes);
  }
  nodeGraphGlGraphDrawVeils(batch, group.plates, toX, toY, layoutZoom);
  nodeGraphGlGraphDrawIoExpanded(batch, toX, toY, layoutZoom, group.plates);
}

function nodeGraphGlGraphTextAtlasGen() {
  if (typeof nodeGraphGlLinesTextAtlasGen !== "function") return 0;
  // The workspace mesh only draws camera atlases (lazy, never deleted while
  // referenced); tiles draw the shared atlases and follow every retirement.
  return nodeGraphGlGraphState.view ? nodeGraphGlLinesTextAtlasGen() : nodeGraphGlLinesTextAtlasGen("cam");
}

// ---- lazy text sharpen (MAS-3) -------------------------------------------
// After a zoom settles, camera text has to be re-recorded at the new
// zoom x device scale with atlases baked at that size. Doing it in one go
// (Stage 6 + view-7-sharp) cost a full record plus ~18 atlas bakes in one
// task (170-200 ms on bass2) and froze a pan started right after the zoom.
// Now: records never bake a missing size (lazyText: they draw with the
// nearest live atlas and queue the size); this job, driven by
// requestAnimationFrame only while it has work, bakes one queued atlas or
// repaints one module stack at a time inside a small budget, nearest the view
// centre first. Each module swaps in place (RepaintMeshedPlates), so the old
// picture keeps drawing until its replacement is complete, and old atlas
// textures are only deleted once nothing in the mesh points at them. Any
// camera input pauses the job (viewCameraSet); the viewport settle loop
// resumes it when the camera is idle again.
const NODE_GRAPH_GL_SHARPEN_BUDGET_MS = 4;

function nodeGraphGlGraphSharpenState() {
  return nodeGraphGlGraphState.sharpen || (nodeGraphGlGraphState.sharpen = {
    want: false, raf: 0, queue: null, tries: null, scale: 0, paused: false, done: 0, steps: 0, bakes: 0, repaints: 0,
  });
}

/** zoom x device scale of the workspace canvas now (0 when unknown). */
function nodeGraphGlGraphSharpenScale() {
  const canvas = nodeGraphGlGraphState.canvas;
  const host = document.getElementById("nodeGraphWorkspace");
  if (!canvas || !host || !(host.clientWidth > 0)) return 0;
  const dev = nodeGraphGlGraphDeviceScale(host.clientWidth, Math.max(1, host.clientHeight));
  return nodeGraphGlGraphZoom() * dev;
}

/** The camera is still (no gesture, no camera change for a few frames). */
function nodeGraphGlGraphSharpenIdle() {
  if (typeof nodeGraphViewCameraIdle === "function") return nodeGraphViewCameraIdle();
  return typeof nodeGraphViewTextQualitySettled !== "function" || nodeGraphViewTextQualitySettled();
}

/** Ask for sharp text at the current scale; starts (or keeps) the job when the camera is idle. */
function nodeGraphGlGraphSharpenRequest() {
  if (nodeGraphGlGraphState.view) return;
  const sh = nodeGraphGlGraphSharpenState();
  sh.want = true;
  sh.queue = null;
  nodeGraphGlGraphSharpenResume();
}

/** Camera input: stop baking / repainting now; the viewport settle loop resumes. */
function nodeGraphGlGraphSharpenPause() {
  const sh = nodeGraphGlGraphState.sharpen;
  if (!sh || !sh.want) return;
  if (sh.raf) { cancelAnimationFrame(sh.raf); sh.raf = 0; }
  sh.queue = null;
  sh.paused = true;
}

function nodeGraphGlGraphSharpenWanted() {
  return Boolean(nodeGraphGlGraphState.sharpen?.want);
}

/**
 * A sharpen request made after the last camera frame (the record at a pan or
 * zoom end) has no viewFrame left to start the settle loop, so the job stayed
 * paused until the camera moved again. Start the loop here: it runs on
 * requestAnimationFrame only until the camera is still, then resumes the job.
 */
function nodeGraphGlGraphSharpenWaitForIdle(sh) {
  sh.paused = true;
  if (typeof scheduleNodeGraphViewTextQuality === "function") scheduleNodeGraphViewTextQuality();
}

function nodeGraphGlGraphSharpenResume() {
  const sh = nodeGraphGlGraphSharpenState();
  if (!sh.want || sh.raf) return;
  if (!nodeGraphGlGraphSharpenIdle()) { nodeGraphGlGraphSharpenWaitForIdle(sh); return; }
  sh.paused = false;
  sh.raf = requestAnimationFrame(nodeGraphGlGraphSharpenTick);
}

/** Text runs of a layer list (with nested layers). */
function nodeGraphGlGraphEachTextRun(list, fn) {
  for (let i = 0; i < list.length; i += 1) {
    const b = list[i];
    if (!b) continue;
    for (const t of b.texts || []) fn(t, b);
    if (b.layers) nodeGraphGlGraphEachTextRun(b.layers, fn);
  }
}

/**
 * Module stacks whose text is not 1:1 at scale, nearest the view centre
 * first: [{ id, d }]. A run is stale when it was recorded at another scale or
 * drew with a fallback atlas (snapScale 0 although the size can be baked).
 */
function nodeGraphGlGraphSharpenQueue(mesh, scale) {
  const batch = mesh?.batches?.[0];
  if (!batch?.layers || !Array.isArray(mesh.plateGroupLayers)) return [];
  const cam = mesh.cam || nodeGraphGlGraphState.frameCamera || { x: 0, y: 0, zoom: 1 };
  const host = document.getElementById("nodeGraphWorkspace");
  const z = cam.zoom > 0 ? cam.zoom : 1;
  const cx = (cam.x || 0) + (host?.clientWidth || 0) / z / 2;
  const cy = (cam.y || 0) + (host?.clientHeight || 0) / z / 2;
  const out = [];
  for (const range of mesh.plateGroupLayers) {
    if (!range?.ids?.length) continue;
    let stale = false;
    let px = NaN;
    let py = NaN;
    nodeGraphGlGraphEachTextRun(batch.layers.slice(range.layerStart, range.layerEnd), (t, b) => {
      if (t.color || stale) return;
      const qualityScale = t.qualityScale ?? t.snapScale;
      if (!(qualityScale > 0) || Math.abs(qualityScale - scale) > 1e-3 * scale) {
        stale = true;
        if (b.tdata && t.end > t.start) { px = b.tdata[t.start]; py = b.tdata[t.start + 1]; }
      }
    });
    if (!stale) continue;
    const d = Number.isFinite(px) ? Math.hypot(px - cx, py - cy) : 1e9;
    out.push({ id: String(range.ids[0]), d });
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}

/** Textures every kept workspace batch still draws. */
function nodeGraphGlGraphLiveTextTextures(mesh) {
  const live = new Set();
  nodeGraphGlGraphEachTextRun(mesh?.batches || [], (t) => { if (t.texture) live.add(t.texture); });
  return live;
}

function nodeGraphGlGraphSharpenTick() {
  const sh = nodeGraphGlGraphSharpenState();
  sh.raf = 0;
  const state = nodeGraphGlGraphState;
  if (!sh.want || state.view) return;
  // Moving again: defer everything left; the settle loop resumes the job.
  if (!nodeGraphGlGraphSharpenIdle()) { sh.queue = null; nodeGraphGlGraphSharpenWaitForIdle(sh); return; }
  const mesh = state.mesh;
  // No valid mesh: the next full present records at the settled scale and asks again.
  if (!mesh || mesh.gen !== state.gen || typeof nodeGraphGlLinesTextAtlasBakeNext !== "function") { sh.queue = null; return; }
  const scale = nodeGraphGlGraphSharpenScale();
  if (!(scale > 0)) return;
  if (!sh.queue || Math.abs(sh.scale - scale) > 1e-4 * scale) {
    sh.scale = scale;
    sh.queue = nodeGraphGlGraphSharpenQueue(mesh, scale);
    sh.tries = new Map();
  }
  const now = () => performance.now();
  const t0 = now();
  let repainted = false;
  let steps = 0;
  // At least one step per frame; then only while the budget lasts.
  while (steps === 0 || now() - t0 < NODE_GRAPH_GL_SHARPEN_BUDGET_MS) {
    steps += 1;
    if (nodeGraphGlLinesTextAtlasPending(scale) > 0) {
      // Chunked: a few glyphs per call within what is left of the budget.
      nodeGraphGlLinesTextAtlasBakeNext(scale, Math.max(1, NODE_GRAPH_GL_SHARPEN_BUDGET_MS - (now() - t0)));
      sh.bakes += 1;
      continue;
    }
    const next = sh.queue.shift();
    if (!next) break;
    // A record that needs a fallback atlas is discarded, so a stack swaps once,
    // straight to its exact atlas. Fitted titles need their base atlas before
    // their fit size is known, so a stack can take a few rounds; after 6 an atlas
    // that cannot bake is accepted (no endless loop).
    const tried = sh.tries.get(next.id) || 0;
    const swapped = nodeGraphGlGraphRepaintMeshedPlates([next.id], { strict: tried < 6 });
    if (swapped === "fallback") {
      sh.tries.set(next.id, tried + 1);
      sh.discarded = (sh.discarded || 0) + 1;
      sh.queue.unshift(next);
      continue;
    }
    if (!swapped) {
      // The mesh changed under us (records / capacity): a full present follows.
      sh.queue = null;
      break;
    }
    repainted = true;
    sh.repaints += 1;
    // Sizes still missing after an accepted (non-strict) repaint: bake, repaint once more.
    if (nodeGraphGlLinesTextAtlasPending(scale) > 0) {
      const n = tried + 1;
      sh.tries.set(next.id, n);
      if (n < 3) sh.queue.unshift(next);
    }
  }
  sh.steps += steps;
  if (repainted) nodeGraphGlGraphReplayMesh("all");
  if (sh.queue === null) return;
  if (sh.queue.length || nodeGraphGlLinesTextAtlasPending(scale) > 0) {
    sh.raf = requestAnimationFrame(nodeGraphGlGraphSharpenTick);
    return;
  }
  // Done: every module stack is 1:1 at this scale. Retire atlases nothing draws.
  sh.want = false;
  sh.queue = null;
  sh.done += 1;
  state.textRecordScale = scale;
  if (typeof nodeGraphGlLinesTextAtlasSweepUnreferenced === "function") {
    nodeGraphGlLinesTextAtlasSweepUnreferenced(nodeGraphGlGraphLiveTextTextures(state.mesh));
  }
}

/** A record drew with fallback atlases: sharpen once the camera is idle. */
function nodeGraphGlGraphSharpenAfterRecord() {
  if (nodeGraphGlGraphState.view || typeof nodeGraphGlLinesTextAtlasStats !== "function") return;
  const fb = nodeGraphGlLinesTextAtlasStats().fallbacks;
  if (fb === nodeGraphGlGraphState.sharpenFallbacks) return;
  nodeGraphGlGraphState.sharpenFallbacks = fb;
  nodeGraphGlGraphSharpenRequest();
}

/**
 * Present, then re-record once if a glyph atlas was retired meanwhile.
 * Text runs in the kept mesh point at the atlas texture they were recorded
 * with. A rebake at a new size (settled zoom) or growth for a new character
 * deletes the old texture after this frame's draw, and every later camera
 * replay skips those runs: module text flashed once and vanished until a cull
 * wake re-recorded that module. One synchronous full re-record against the
 * finished atlas fixes the mesh in the same task (no timer, no extra frame).
 */
function nodeGraphGlGraphPresent(options = {}) {
  const atlasGen = nodeGraphGlGraphTextAtlasGen();
  const ok = nodeGraphGlGraphPresentOnce(options);
  // Text drawn with a fallback atlas (lazy size): the sharpen job takes over.
  nodeGraphGlGraphSharpenAfterRecord();
  if (nodeGraphGlGraphState.atlasRepresent || nodeGraphGlGraphTextAtlasGen() === atlasGen) return ok;
  nodeGraphGlGraphState.atlasRepresent = true;
  try {
    const counts = nodeGraphGlGraphState.presentCounts;
    if (counts) counts.atlasRepresent = (counts.atlasRepresent || 0) + 1;
    return nodeGraphGlGraphPresentOnce({ resharpenText: true });
  } finally {
    nodeGraphGlGraphState.atlasRepresent = false;
  }
}

function nodeGraphGlGraphPresentOnce(options = {}) {
  // Scope frames must not rebuild cables. A failed stamp leaves the last
  // picture; falling through read the whole workspace and pinned Play at a few fps.
  if (options?.displaysOnly) {
    // No cached mesh yet (first frame, or the patch changed): one full present.
    if (nodeGraphGlGraphPresentDisplaysOnly()) {
      nodeGraphGlGraphPresentTiles(true);
      return true;
    }
  }
  const view = nodeGraphGlGraphState.view;
  const host = view ? view.host : document.getElementById("nodeGraphWorkspace");
  if (!host || typeof nodeGraphGlLinesBegin !== "function") return false;
  if (!view) {
    nodeGraphGlGraphPresentTiles(options?.displaysOnly === true);
    // Perform mode hides the workspace: nothing of it is on screen (its modules live in tiles).
    if (!host.clientWidth && document.body?.classList.contains("node-perform-mode")) return true;
    host.classList.add("gl-graph-on");
  }
  if (!view && typeof nodeGraphEnsureTextWireLayers === "function") nodeGraphEnsureTextWireLayers(host);
  const canvas = nodeGraphGlGraphEnsureCanvas(
    host, "canvas", view ? "" : "nodeGlGraphCanvas", "node-gl-graph-canvas",
    view ? ":scope > .dsp-node" : ".node-graph-zoom-surface",
  );
  const wireCanvas = nodeGraphGlGraphEnsureCanvas(
    host, "wireCanvas", view ? "" : "nodeGlGraphWires", "node-gl-graph-wires",
    view ? null : ".node-graph-text-front",
  );
  const dotsCanvas = nodeGraphGlGraphEnsureCanvas(
    host, "dotsCanvas", view ? "" : "nodeGlGraphDots", "node-gl-graph-dots", null,
  );
  // Snake trail is its own overlay so it paints above the mini view (z 8).
  // Pencil PE-4 In-front takes z 7, between mini (6) and this canvas.
  const snakeCanvas = view ? null : nodeGraphGlGraphEnsureCanvas(
    host, "snakeCanvas", "nodeGlGraphSnake", "node-gl-graph-snake", null,
  );
  const cssW = Math.max(1, host.clientWidth || 1);
  const cssH = Math.max(1, host.clientHeight || 1);
  const devScaleOn = !view;
  const scale = nodeGraphGlGraphFit(canvas, cssW, cssH, devScaleOn);
  nodeGraphGlGraphFit(wireCanvas, cssW, cssH, devScaleOn);
  nodeGraphGlGraphFit(dotsCanvas, cssW, cssH, devScaleOn);
  if (snakeCanvas) nodeGraphGlGraphFit(snakeCanvas, cssW, cssH, devScaleOn);
  const zoom = nodeGraphGlGraphZoom();
  let cam = { x: 0, y: 0 };
  if (view) cam = view.cam;
  else if (typeof nodeGraphWireCameraViewBox === "function") cam = nodeGraphWireCameraViewBox(host);
  const frameCamera = view ? null : { x: cam.x, y: cam.y, zoom };
  nodeGraphGlGraphState.frameCamera = frameCamera;
  // Camera-only frames (WASD, wheel, Q/E, middle-drag, programmatic): replay
  // the cached mesh with the new camera uniform. Full rebuilds run when the
  // mesh is missing, the canvas resized, records changed, or live selection
  // state changed (lasso / selected set / stroke highlight / hover / drag).
  // Stage 4 wrongly took this path for every Present(), so a snake that
  // called renderNodeGraphSelection -> Present() stamped a stale mesh and
  // froze the trail and highlights.
  const liveKey = nodeGraphGlGraphLiveKey();
  const cameraOnly = options.cameraOnly === true;
  const meshSel = nodeGraphGlGraphState.mesh?.selKey;
  const liveUnchanged = Boolean(nodeGraphGlGraphState.mesh && meshSel === liveKey);
  const retained = !view && (options.retainPlates === true || !liveUnchanged)
    ? nodeGraphGlGraphState.mesh : null;
  let retainPlates = Boolean(retained && retained.gen === nodeGraphGlGraphState.gen
    && retained.w === canvas.width && retained.h === canvas.height
    && options.resharpenText !== true && !nodeGraphGlGraphState.textBakeDirty);
  if (retainPlates && nodeGraphGlGraphState.valueChromeDirty?.size) {
    retainPlates = nodeGraphGlGraphRepaintMeshedPlates(nodeGraphGlGraphTakeValueChromeDirty()) === true;
  }
  const resharpenText = options.resharpenText === true || Boolean(nodeGraphGlGraphState.textBakeDirty);
  if (!view && frameCamera && liveUnchanged && !resharpenText && !retainPlates) {
    nodeGraphGlGraphEnsureRecordedPlatesInMesh();
    const dirty = typeof nodeGraphGlGraphTakeValueChromeDirty === "function"
      ? nodeGraphGlGraphTakeValueChromeDirty()
      : [];
    let valueChromeOk = true;
    if (dirty.length) {
      const meshed = new Set();
      for (const range of (nodeGraphGlGraphState.mesh?.plateGroupLayers || [])) {
        for (const id of range.ids || []) meshed.add(String(id));
      }
      valueChromeOk = dirty.every((id) => meshed.has(String(id)))
        && nodeGraphGlGraphRepaintMeshedPlates(dirty);
    }
    if (!valueChromeOk) {
      // Fall through to a full present so the fill still moves this frame.
    } else {
    const replayed = nodeGraphGlGraphReplayMesh("all");
    nodeGraphGlGraphNotePresent("replay", {
      ok: replayed,
      cameraOnly,
      canvasW: canvas.width,
      canvasH: canvas.height,
    });
    if (replayed) {
      // Replay would restamp the trail batch from the last full present.
      // Redraw the live snake (and only that canvas) so a camera move mid-
      // lasso keeps the path growing.
      nodeGraphGlGraphPresentTrail({ skipReplayOthers: true, fromReplay: true });
      nodeGraphGlGraphNoteLiveDraw({ path: "replay", trailOnly: true, valueChrome: dirty.length > 0 });
      return true;
    }
    }
  }
  if (nodeGraphGlGraphState.valueChromeDirty) nodeGraphGlGraphState.valueChromeDirty.clear();
  nodeGraphGlGraphState.textBakeDirty = false;
  // Camera text atlases are per size and zoom: this full record asks for the
  // ones it needs, then retires the rest (see the sweep below).
  if (!view && !retainPlates && typeof nodeGraphGlLinesTextAtlasEpoch === "function") nodeGraphGlLinesTextAtlasEpoch();
  const recordFallbacks0 = !view && typeof nodeGraphGlLinesTextAtlasStats === "function" ? nodeGraphGlLinesTextAtlasStats().fallbacks : 0;
  // An explicit resharpen (options.resharpenText) bakes what it needs now;
  // every other record draws missing sizes with the nearest atlas and lets
  // the sharpen job bake them a few glyphs per frame.
  const beginOpts = { scale, transparent: true, camera: frameCamera, keepMesh: !view || view.hold === true, lazyText: !view && options.resharpenText !== true, exactText: !view };
  const batch = retainPlates ? retained.batches[0] : nodeGraphGlLinesBegin(canvas, [0, 0, 0, 0], beginOpts);
  if (retainPlates) nodeGraphGlGraphSyncRetainedModules(retained, frameCamera);
  const wireBatch = nodeGraphGlLinesBegin(wireCanvas, [0, 0, 0, 0], beginOpts);
  // Free wire ends (drag cursor) as straight coverage, then "Show on top"
  // Text Boxes and badges. Ends on a module draw in that module's stack.
  const contactBatch = nodeGraphGlLinesBegin(dotsCanvas, [0, 0, 0, 0], beginOpts);
  const veilBatch = nodeGraphGlLinesBegin(dotsCanvas, [0, 0, 0, 0], { ...beginOpts, keep: true });
  // Snake select trail on its own canvas. Do not keep: this is the only batch,
  // so the previous stroke must be cleared or each drag sticks forever.
  const trailBatch = view ? null : nodeGraphGlLinesBegin(snakeCanvas, [0, 0, 0, 0], beginOpts);
  if (!batch || !wireBatch || !contactBatch || !veilBatch || (!view && !trailBatch)) {
    if (typeof nodeGraphGlLinesFillBlack === "function") nodeGraphGlLinesFillBlack(canvas);
    if (typeof nodeGraphDisplayGlFailed === "function") nodeGraphDisplayGlFailed(canvas, "GL graph begin");
    return false;
  }
  const zoomSettled = typeof nodeGraphViewTextQualitySettled !== "function"
    || nodeGraphViewTextQualitySettled();
  if (zoomSettled) nodeGraphGlGraphSettleTextBake();
  let thick = nodeGraphGlGraphState.thick;
  let dotSize = nodeGraphGlGraphState.dotSize;
  if (nodeGraphGlGraphState.thickGen !== nodeGraphGlGraphState.gen || !(thick > 0)) {
    nodeGraphGlGraphState.thickGen = nodeGraphGlGraphState.gen;
    const style = getComputedStyle(host);
    thick = Number.parseFloat(style.getPropertyValue("--node-wire-thickness")) || 3;
    const parsedDot = Number.parseFloat(style.getPropertyValue("--node-wire-patch-point-size"));
    // Same default as UIDEV nodeUiDevWirePatchPointSize (locked 7.86).
    dotSize = Number.isFinite(parsedDot) ? parsedDot : 7.86;
    nodeGraphGlGraphState.thick = thick;
    nodeGraphGlGraphState.dotSize = dotSize;
    nodeGraphGlGraphState.traceThick = Number.parseFloat(style.getPropertyValue("--node-trace-wire-thickness")) || 1;
    nodeGraphGlGraphState.paramThick = Number.parseFloat(style.getPropertyValue("--node-param-wire-thickness")) || 1;
    const paramDot = Number.parseFloat(style.getPropertyValue("--node-param-wire-dot-size"));
    nodeGraphGlGraphState.paramDot = Number.isFinite(paramDot) ? paramDot : 3.3;
    const wireDip = Number.parseFloat(style.getPropertyValue("--node-wire-dip"));
    nodeGraphGlGraphState.wireDip = Number.isFinite(wireDip) ? Math.min(1, Math.max(0, wireDip)) : 0.35;
    const wireDipWidth = Number.parseFloat(style.getPropertyValue("--node-wire-dip-width"));
    nodeGraphGlGraphState.wireDipWidth = Number.isFinite(wireDipWidth) ? Math.min(1, Math.max(0, wireDipWidth)) : 0.5;
  }
  // Widths are zoom-1 px. The line shader scales them by the live camera,
  // and the cable fade stays 2 screen px. Traces are a 2px stroke that scales.
  const halfWorld = Math.max(0, thick * 0.5);
  const traceHalf = 1;
  const dotWorld = Math.max(0, dotSize * 0.5);
  const paramHalf = Math.max(0, (nodeGraphGlGraphState.paramThick || 0.5) * 0.5);
  const paramDotWorld = Math.max(0, (nodeGraphGlGraphState.paramDot ?? 0.267) * 0.5);
  const wireFeather = 2;
  const screenX = (x) => (x - cam.x) * zoom;
  const screenY = (y) => (y - cam.y) * zoom;
  // Camera uniform: geometry stays in zoom-1 px. Tiles still project on the CPU.
  const toX = frameCamera ? (x) => x : screenX;
  const toY = frameCamera ? (y) => y : screenY;
  const layoutZoom = frameCamera ? 1 : zoom;

  // Param wires on an open rail end on the drawn IO box's outer edge (same
  // boxes the rail painter draws), snapped here so the two never disagree.
  const railEnds = typeof nodeGraphModuleRailWireEnds === "function"
    ? nodeGraphModuleRailWireEnds(batch, nodeGraphGlGraphState.plates, toX, toY, layoutZoom) : [];
  const railTol = 3 * layoutZoom;
  const railEnd = (x, y) => railEnds.find((e) => Math.abs(e.x - x) <= railTol && Math.abs(e.y - y) <= railTol) || null;
  const pad = 120;
  // UIDEV pixelate wires on zoom: patch cables come from the zoom-1 bake.
  const wireBake = nodeGraphGlGraphWireBakeWanted(view, frameCamera, wireCanvas)
    ? nodeGraphGlGraphWireBakeUpdate({
      cam, zoom, cssW, cssH, halfWorld, traceHalf, paramHalf, feather: wireFeather, railEnds, railEnd,
    })
    : null;
  if (!wireBake && !view && nodeGraphGlGraphState.wireBake) nodeGraphGlGraphWireBakeDrop();
  // The cable being dragged follows the same pixels (its own picture, every
  // present), also when no patch cable exists yet to make the main bake.
  const wireLiveBake = nodeGraphGlGraphWireBakeWanted(view, frameCamera, wireCanvas)
    ? nodeGraphGlGraphWireLiveBakeUpdate({ halfWorld, traceHalf, paramHalf, feather: wireFeather, railEnds, railEnd })
    : null;
  if (!wireLiveBake && !view && nodeGraphGlGraphState.wireLiveBake) nodeGraphGlGraphWireLiveBakeDrop();
  // Wire end dots by module id: drawn in the module's stack below, so a
  // module in front hides the dots of the one behind (cables stay under).
  const stackedIds = new Set((nodeGraphGlGraphState.stack?.entries || []).map((entry) => entry.plate.id));
  const endsByNode = new Map();
  // The free end of a cable being dragged (at the pointer): drawn through the same layers as every placed dot, on top of the modules.
  const cursorEnds = [];
  // UIDEV pixelate wire dots on zoom: stacked dots come from per-module bakes.
  const dotBake = nodeGraphGlGraphDotBakeWanted(view, frameCamera)
    ? nodeGraphGlGraphDotBakeUpdate({
      stackedIds, railEnds, railEnd, dotWorld, paramDotWorld, feather: wireFeather,
    })
    : null;
  if (!dotBake && !view && nodeGraphGlGraphState.dotBake) nodeGraphGlGraphDotBakeDrop();
  // Room light on the cable canvas: a black quad UNDER the cables darkens the workspace seen through
  // it (same amount as before). The cables darken by their own colour (UI Dev "lighting: wires"), so
  // at 0 they turn into black shadow wires instead of fading out.
  const wireLight = view ? 1 : nodeGraphGlGraphWireLight(false);
  const roomDarkUnderWires = !view && typeof nodeGraphRoomAmbientDark === "function"
    ? Math.max(0, Math.min(1, nodeGraphRoomAmbientDark())) : 0;
  if (roomDarkUnderWires > 0 && typeof nodeGraphGlLinesRect === "function") {
    const kx = frameCamera ? 1 : zoom;
    nodeGraphGlLinesRect(
      wireBatch, toX(cam.x - 16), toY(cam.y - 16), (cssW / zoom + 32) * kx, (cssH / zoom + 32) * kx,
      [0, 0, 0, Math.min(roomDarkUnderWires, 1 - NODE_CABLE_FLOOR)],
    );
  }
  // Cables from one port share a Z order; modulation cables (the thin ones) are drawn after every other cable.
  const wireOrder = nodeGraphGlGraphWireDrawOrder(nodeGraphGlGraphState.wires);
  for (let oi = 0; oi < wireOrder.length; oi += 1) {
    const i = wireOrder[oi];
    const wire = nodeGraphGlGraphState.wires[i];
    const src = wire.xy;
    if (!src || src.length < 4) continue;
    let screen = nodeGraphGlGraphState.screen;
    if (screen.length < src.length) {
      screen = new Float32Array(src.length);
      nodeGraphGlGraphState.screen = screen;
    }
    for (let p = 0; p < src.length; p += 2) {
      screen[p] = screenX(src[p]);
      screen[p + 1] = screenY(src[p + 1]);
    }
    // Keep a wire when any segment crosses the view. Endpoint-only culling
    // dropped curves whose ends were offscreen and whose middle was not.
    const left = -pad;
    const top = -pad;
    const right = cssW + pad;
    const bottom = cssH + pad;
    let visible = false;
    for (let p = 2; p < src.length; p += 2) {
      const ax = screen[p - 2];
      const ay = screen[p - 1];
      const bx = screen[p];
      const by = screen[p + 1];
      const minX = ax < bx ? ax : bx;
      const maxX = ax < bx ? bx : ax;
      const minY = ay < by ? ay : by;
      const maxY = ay < by ? by : ay;
      if (maxX >= left && minX <= right && maxY >= top && minY <= bottom) {
        visible = true;
        break;
      }
    }
    if (!visible) continue;
    const style = wire.style === "trace" ? "trace" : "ribbon";
    const strokeWorld = style === "trace" ? traceHalf : (wire.param ? paramHalf : halfWorld);
    const feather = style === "trace" ? 0 : wireFeather;
    let rgba = wire.rgba;
    let picked = false;
    if (wire.kind && wire.index >= 0 && typeof nodeGraphSelectedWireEntries === "function") {
      picked = nodeGraphSelectedWireEntries().some((entry) =>
        (entry.kind || "signal") === wire.kind && Number(entry.index) === wire.index,
      );
      if (picked) {
        rgba = [0.95, 0.86, 0.45, 1];
      }
    }
    rgba = nodeGraphGlGraphShadeRgba(rgba, wireLight);
    // Baked cables are already in the zoom-1 picture, and so is a live one
    // whenever its own picture was made; otherwise it strokes here.
    const isLive = nodeGraphGlGraphWireIsLive(wire);
    if (!wire.dotOnly && (isLive ? !wireLiveBake : !wireBake)) {
      const stroke = frameCamera ? strokeWorld : strokeWorld * zoom;
      let pts = frameCamera ? src : screen.subarray(0, src.length);
      if (wire.param && railEnds.length) {
        pts = Float32Array.from(pts);
        for (const ix of [0, pts.length - 2]) {
          const e = railEnd(pts[ix], pts[ix + 1]);
          if (e) { pts[ix] = e.x; pts[ix + 1] = e.y; }
        }
      }
      if (style === "trace") {
        nodeGraphGlLinesPolyline(wireBatch, pts, stroke, feather, rgba, "ortho");
      } else if (typeof nodeGraphGlLinesRibbon !== "function") {
        nodeGraphGlLinesPolyline(wireBatch, pts, stroke, feather, rgba, "butt");
      } else {
        // Param wires dip-darken their middle; selected wires stay plain.
        nodeGraphGlLinesRibbon(wireBatch, pts, stroke, feather, rgba, wire.param && !picked ? (nodeGraphGlGraphState.wireDip ?? 0.35) : 0, nodeGraphGlGraphState.wireDipWidth ?? 0.5);
      }
    }
    const dots = wire.dots || [];
    const selectedRgba = [0.95, 0.86, 0.45, 1];
    const dotsBaked = Boolean(dotBake) && !nodeGraphGlGraphWireIsLive(wire);
    for (let d = 0; d < dots.length; d += 1) {
      const dot = dots[d];
      // Already in its module's dot picture.
      if (dotsBaked && dot.node && stackedIds.has(dot.node)) continue;
      const dx = screenX(dot.x);
      const dy = screenY(dot.y);
      let dotX = frameCamera ? dot.x : dx;
      let dotY = frameCamera ? dot.y : dy;
      const snapEnd = dot.param && railEnds.length ? railEnd(dotX, dotY) : null;
      if (snapEnd) { dotX = snapEnd.x; dotY = snapEnd.y; }
      const dotHalf = dot.param ? paramDotWorld : dotWorld;
      if (!(dotHalf > 0)) continue;
      const dotReach = frameCamera ? dotHalf : dotHalf * zoom;
      if (dx < -dotReach || dy < -dotReach || dx > cssW + dotReach || dy > cssH + dotReach) continue;
      const end = { x: dotX, y: dotY, reach: dotReach, rgba: picked ? selectedRgba : dot.rgba, square: dot.square };
      if (dot.node && stackedIds.has(dot.node)) {
        let own = endsByNode.get(dot.node);
        if (!own) endsByNode.set(dot.node, (own = []));
        own.push(end);
      } else if (wire.index === -1 && wire.kind === "" && !wire.dotOnly && !dot.node) {
        // A cable being dragged out: its loose end is drawn like the placed dots (same layer and blend, so the same edge and
        // colour), not on the max-blend contact canvas, where its edge was jagged and its colour differed.
        cursorEnds.push(end);
      } else {
        nodeGraphGlGraphDrawWireEnd(contactBatch, end, wireFeather);
      }
    }
  }
  if (!view) nodeGraphGlGraphState.endsByNode = endsByNode;
  // Plate stroke vars: read once per rebuild generation, not per present.
  if (nodeGraphGlGraphState.plateStyleGen !== nodeGraphGlGraphState.gen || !nodeGraphGlGraphState.plateStyle) {
    const cs = getComputedStyle(host);
    const props = {};
    for (const name of ["--node-module-idle-stroke", "--node-module-selected-stroke", "--node-module-idle-stroke-width"]) {
      props[name] = cs.getPropertyValue(name);
    }
    nodeGraphGlGraphState.plateStyle = { getPropertyValue: (name) => props[name] ?? "" };
    nodeGraphGlGraphState.plateStyleGen = nodeGraphGlGraphState.gen;
  }
  const plateStyle = nodeGraphGlGraphState.plateStyle;
  const borderIdle = nodeGraphGlGraphParseCssColor(
    plateStyle.getPropertyValue("--node-module-idle-stroke"),
    [0.631, 0.608, 0.608, 0.9],
  );
  const borderOn = nodeGraphGlGraphParseCssColor(
    plateStyle.getPropertyValue("--node-module-selected-stroke"),
    [0.95, 0.86, 0.45, 1],
  );
  // DISPLAY_COMPOSITE_LAYERING_PLAN: every module stack (plate, chrome,
  // parameter face, displays, display ink) draws back to front on the plate
  // canvas, one colour buffer, so a front module hides a back module's plate,
  // display and display text. The wire canvas paints under the plate canvas,
  // so all cables sit under the module stacks. Text Box plates keep their
  // stack slot here; the wire sandwich is unchanged.
  const pixelated = zoom > 2.5;
  batch.textPixelated = pixelated;
  const pictures = [];
  const inks = view ? null : new Map();
  const captionsById = nodeGraphGlGraphElementsById(
    view?.host || document, ".node-plugin-momentary-button, .node-plugin-toggle-button",
  );
  const shapesById = nodeGraphGlGraphElementsById(document, ".node-round-shape-display");
  const chromeAll = nodeGraphGlGraphState.chrome;
  const chromeById = chromeAll?.byId || null;
  const groups = nodeGraphGlGraphState.stack?.groups || [];
  // Room light: how dark the workspace is (0 = full light). The Canvas / solo tiles keep the old veil.
  const ambientDark = !view && typeof nodeGraphRoomAmbientDark === "function"
    ? Math.max(0, Math.min(1, nodeGraphRoomAmbientDark())) : 0;
  // Drawings (the pencil strokes on the snake canvas) are not dimmed below this fraction of their brightness.
  if (!view && snakeCanvas) snakeCanvas.style.opacity = ambientDark > 0 ? String(1 - ambientDark * (1 - NODE_DRAWING_FLOOR)) : "";
  // Stroke glow: a tight, soft rim of light just outside each module, in its stroke colour. It is the
  // first layer, so every module stack draws over it and only the rim outside shows.
  // Module lights on the GPU: one pass under every module stack (see the renderer). The base light is
  // the original ellipse; the stroke light follows the module's own shape.
  let hasLights = false;
  if (!retainPlates && !view && frameCamera && typeof nodeGraphGlLinesLights === "function"
    && (typeof nodeGraphHeatmapWantsLight !== "function" || nodeGraphHeatmapWantsLight()
      || (typeof nodeGraphHeatmapWantsGrid === "function" && nodeGraphHeatmapWantsGrid()))) {
    const spread = typeof nodeGraphHeatmapFloatProperty === "function"
      ? Math.max(0.1, Math.min(2.2, nodeGraphHeatmapFloatProperty(host, "--node-module-light-spread", 1.15))) : 1.15;
    const gridMinX = (typeof nodeGraphGridWidth === "function" ? nodeGraphGridWidth() : 28) * 5;
    const gridMinY = (typeof nodeGraphGridHeight === "function" ? nodeGraphGridHeight() : 28) * 5;
    const look = typeof nodeGraphModulePlateLook === "function" ? nodeGraphModulePlateLook() : null;
    const items = [];
    const glowSpread = typeof nodeGraphModuleGlowLevels === "function" ? nodeGraphModuleGlowLevels().spread : 1;
    const plates = nodeGraphGlGraphState.plates || [];
    const wantsLight = typeof nodeGraphHeatmapWantsLight !== "function" || nodeGraphHeatmapWantsLight();
    for (let i = 0; i < plates.length; i += 1) {
      if (!wantsLight && !(typeof nodeGraphHeatmapWantsGrid === "function" && nodeGraphHeatmapWantsGrid())) break;
      const plate = plates[i];
      const reach = 0.45 * spread * Math.max(gridMinX, 1.18 * Math.max(plate.w, plate.h));
      // Skip modules whose light cannot reach the view (the module glow can reach farther than the module light).
      // The module glow's reach has its own size (the module glow spread slider), not the module heatmap spread's.
      const glowReach = NODE_GLOW_BASE_SPREAD * Math.max(gridMinX, 1.18 * Math.max(plate.w, plate.h)) * 0.45;
      const reachAll = Math.max(reach, glowReach * glowSpread);
      if (plate.x + plate.w + reachAll < cam.x || plate.x - reachAll > cam.x + cssW / zoom
        || plate.y + plate.h + reachAll < cam.y || plate.y - reachAll > cam.y + cssH / zoom) continue;
      const selected = typeof nodeGraphNodeElement === "function"
        && nodeGraphNodeElement(plate.id)?.classList.contains("selected");
      const base = selected ? borderOn : borderIdle;
      items.push({ x: plate.x, y: plate.y, w: plate.w, h: plate.h, id: plate.id, glowReach, selected: selected === true, base: [base[0], base[1], base[2]], reach, round: look ? look.topRadius : 0 });
    }
    nodeGraphGlLinesLights(batch, items, { spread, gridMinX, gridMinY });
    hasLights = true;
  }
  const plateGroupLayers = [];
  try {
    const presentGroupCtx = {
      toX, toY, layoutZoom, cssW, cssH, zoom,
      plateStyle, borderOn, borderIdle,
      pixelated, pictures, inks,
      captionsById, shapesById,
      chromeAll, chromeById,
      ambientDark, endsByNode, dotBake, wireFeather,
      frameCamera, gesturing: false,
    };
    for (let g = 0; !retainPlates && g < groups.length; g += 1) {
      const group = groups[g];
      const layerStart = (batch.layers || []).length;
      nodeGraphGlGraphDrawStackGroup(batch, group, presentGroupCtx);
      plateGroupLayers.push({
        ids: group.plates.map((p) => p.id),
        layerStart,
        layerEnd: (batch.layers || []).length,
      });
    }
    if (cursorEnds.length) {
      // The contact canvas uses max blending to merge jack dots. That keeps
      // its antialiased coverage from being composited as a soft edge, so the
      // moving endpoint belongs on the normal alpha overlay instead.
      const layer = nodeGraphGlLinesLayer(veilBatch);
      if (layer) {
        layer.quadBlend = "straight";
        for (let d = 0; d < cursorEnds.length; d += 1) {
          const end = cursorEnds[d];
          // Free endpoints are round even when the source jack is square.
          // Use the shared SSAA distance-field dot with a soft screen-space edge.
          nodeGraphGlLinesDot(layer, end.x, end.y, end.reach, wireFeather, nodeGraphGlGraphWireDotRgba(end.rgba));
        }
      }
    }
  } finally {
    nodeGraphGlGraphState.chrome = chromeAll;
  }
  for (let i = 0; i < nodeGraphGlGraphState.plates.length; i += 1) {
    const plate = nodeGraphGlGraphState.plates[i];
    if (!plate.onTop) continue;
    nodeGraphGlGraphDrawPlate(veilBatch, plate, toX, toY, layoutZoom, cssW, cssH, plateStyle, borderOn, borderIdle);
  }
  nodeGraphGlGraphDrawConstraintBadges(veilBatch, toX, toY, layoutZoom, cssW, cssH);
  if (trailBatch) nodeGraphGlGraphDrawTrail(trailBatch, zoom);
  batch._blend = "alpha";
  wireBatch._blend = "alpha";
  contactBatch._blend = "max";
  veilBatch._blend = "alpha";
  const platesOk = nodeGraphGlLinesEnd(batch, "alpha") !== false;
  const wiresOk = nodeGraphGlLinesEnd(wireBatch, "alpha") !== false;
  if (!view) {
    nodeGraphGlGraphBindRoomLight();
    nodeGraphGlGraphPresentLight();
  }
  if (wireBake || wireLiveBake) nodeGraphGlGraphWireBakeDraw(wireCanvas, frameCamera, zoom, scale);
  const contactOk = nodeGraphGlLinesEnd(contactBatch, "max") !== false;
  const veilOk = nodeGraphGlLinesEnd(veilBatch, "alpha") !== false;
  // "max" stores straight coverage. SRC_ALPHA on this premultipliedAlpha:false
  // blit is multiplied again and leaves a dark edge on a bright picture.
  if (trailBatch) trailBatch._blend = "max";
  const trailOk = !trailBatch || nodeGraphGlLinesEnd(trailBatch, "max") !== false;
  if (!view) {
    // Fallback atlases drawn (a size not baked yet): not sharp at this scale.
    const fallbacks = typeof nodeGraphGlLinesTextAtlasStats === "function" ? nodeGraphGlLinesTextAtlasStats().fallbacks : 0;
    if (!retainPlates) {
      if (fallbacks === recordFallbacks0) nodeGraphGlGraphState.textRecordScale = frameCamera ? frameCamera.zoom * scale : 0;
      else nodeGraphGlGraphState.textRecordScale = -1;
    }
    nodeGraphGlGraphState.textBakeDirty = false;
    if (!retainPlates && typeof nodeGraphGlLinesTextAtlasSweep === "function") nodeGraphGlLinesTextAtlasSweep();
    nodeGraphGlGraphState.mesh = {
      gen: nodeGraphGlGraphState.gen,
      displayGen: nodeGraphGlGraphState.displayGen || 0,
      w: canvas.width,
      h: canvas.height,
      cam: frameCamera ? { x: frameCamera.x, y: frameCamera.y, zoom: frameCamera.zoom } : null,
      batches: [batch, wireBatch, contactBatch, veilBatch, trailBatch],
      wireBake: Boolean(wireBake || wireLiveBake),
      wireScale: scale,
      pictures: retainPlates ? retained.pictures : pictures,
      inks: retainPlates ? retained.inks : inks,
      plateGroupLayers: retainPlates ? retained.plateGroupLayers : plateGroupLayers,
      hasLights: retainPlates ? retained.hasLights : hasLights,
      keepable: true,
      selKey: liveKey,
    };
  }
  if (view?.hold) {
    // Whole-module tile: replayed on displays-only frames (nodeGraphGlGraphReplayTile).
    view.held = { gen: nodeGraphGlGraphState.gen, w: cssW, h: cssH, batches: [batch, wireBatch, contactBatch, veilBatch] };
  }
  if (typeof nodeGraphPositionGridHtml === "function") nodeGraphPositionGridHtml();
  // The guide HUD changes with the constraint toggles/metrics (they call it
  // directly) and with the layout: once per rebuild here, not per present.
  if (!view && (nodeGraphGlGraphState.guideGen !== nodeGraphGlGraphState.gen || nodeGraphGlGraphState.guideDirty)) {
    nodeGraphGlGraphState.guideGen = nodeGraphGlGraphState.gen;
    nodeGraphGlConstraintGuidePresent();
  }
  const fullOk = platesOk && wiresOk && contactOk && veilOk && trailOk;
  if (!view) {
    nodeGraphGlGraphNotePresent("full", {
      ok: fullOk,
      gesturing: false,
      canvasW: canvas.width,
      canvasH: canvas.height,
    });
    nodeGraphGlGraphNoteLiveDraw({ path: "full", trailDrawn: Boolean(trailBatch) });
  }
  return fullOk;
}

/**
 * Perform / layout canvas whole-module tiles: the module was moved out of the (hidden) workspace,
 * so run this same rebuild + present once per tile, mapped onto it (zoom = the tile's fit scale,
 * camera = the module's offset in the tile, that module only, no cables).
 */
function nodeGraphGlGraphPresentTiles(displaysOnly = false) {
  const faces = document.querySelectorAll(".node-layout-canvas-tile > .dsp-node.node-whole-module-face");
  for (let i = 0; i < faces.length; i += 1) {
    // A displays-only frame replays the held tile mesh (its quads sample the
    // live face textures), so tile displays keep running without a rebuild.
    if (!displaysOnly || !nodeGraphGlGraphReplayTile(faces[i])) nodeGraphGlGraphPresentTile(faces[i]);
  }
  nodeGraphGlGraphPresentFaceHosts();
}

function nodeGraphGlGraphReplayTile(face) {
  const tile = face?.parentElement;
  const held = tile?._glGraphHeld;
  if (!held || held.gen !== nodeGraphGlGraphState.gen || !tile._glGraphCanvas?.isConnected
    || tile.clientWidth !== held.w || tile.clientHeight !== held.h) return false;
  let ok = true;
  for (let i = 0; i < held.batches.length; i += 1) {
    const batch = held.batches[i];
    if (batch && nodeGraphGlLinesEnd(batch, batch._blend || "alpha") === false) ok = false;
  }
  return ok;
}

const NODE_GRAPH_FACE_HOST = ".node-screen-solo-face:not(.node-whole-module-face)";

/**
 * Canvas view tiles and screen solo (DISPLAY_COMPOSITE_LAYERING_PLAN stage 4):
 * a face section moved out of its module. Its displays draw from their face
 * textures at their boxes, with their screen-res ink, into one GL canvas
 * behind the face's own DOM (z -1 in the face's stacking context); the hidden
 * display canvas is only the layout record and hit target. A face back in
 * the workspace (or on a Meta root view, which the workspace pass draws)
 * drops its host canvas.
 */
function nodeGraphGlGraphPresentFaceHosts() {
  const faces = document.querySelectorAll(`${NODE_GRAPH_FACE_HOST}, .gl-face-host:not(.node-layout-canvas-tile)`);
  for (let i = 0; i < faces.length; i += 1) {
    const face = faces[i];
    if (face.matches(NODE_GRAPH_FACE_HOST) && !face.closest("#nodeGraphWorkspace")) nodeGraphGlGraphPresentFaceHost(face);
    else nodeGraphGlGraphDropFaceHost(face);
  }
}

function nodeGraphGlGraphDropFaceHost(face) {
  face.classList.remove("gl-face-host");
  face._glFaceCanvas?.remove();
  face._glFaceCanvas = null;
}

function nodeGraphGlGraphPresentFaceHost(face) {
  const displays = face.querySelectorAll(NODE_GRAPH_DISPLAY_FACE_SELECTOR);
  const cssW = face.clientWidth;
  const cssH = face.clientHeight;
  if (!displays.length || !(cssW > 1) || !(cssH > 1)) {
    nodeGraphGlGraphDropFaceHost(face);
    return;
  }
  let canvas = face._glFaceCanvas;
  if (!canvas || canvas.parentElement !== face) {
    canvas = document.createElement("canvas");
    canvas.className = "node-gl-face-host-canvas";
    canvas.setAttribute("aria-hidden", "true");
    face.prepend(canvas);
    face._glFaceCanvas = canvas;
  }
  const scale = nodeGraphGlGraphFit(canvas, cssW, cssH);
  const batch = nodeGraphGlLinesBegin(canvas, [0, 0, 0, 0], { scale, transparent: true });
  if (!batch) {
    nodeGraphGlGraphDropFaceHost(face);
    return;
  }
  // Client px -> the face's own CSS px (the stage or tile may be scaled).
  const box = face.getBoundingClientRect();
  const kx = box.width > 0 ? face.offsetWidth / box.width : 1;
  const ky = box.height > 0 ? face.offsetHeight / box.height : 1;
  const left = box.left + face.clientLeft / kx;
  const top = box.top + face.clientTop / ky;
  // Output: the same screen-res pause bars as its workspace stack ink.
  const outputPaused = typeof nodeGraphPatchNode === "function"
    && String(nodeGraphPatchNode(face.dataset.node)?.type || "") === "output"
    && typeof nodeGraphLiveEngineIsPaused === "function" && nodeGraphLiveEngineIsPaused();
  for (let i = 0; i < displays.length; i += 1) {
    const display = displays[i];
    if (!(display.width > 1) || !(display.height > 1) || display.closest("[hidden]")) continue;
    const r = display.getBoundingClientRect();
    if (!(r.width > 1) || !(r.height > 1)) continue;
    const x = (r.left - left) * kx;
    const y = (r.top - top) * ky;
    const w = r.width * kx;
    const h = r.height * ky;
    // Same rule as the Mini Canvas: nearest once a face pixel covers more
    // than 2.5 screen pixels, unless the face pins its filter.
    nodeGraphGlLinesImage(batch, display, x, y, w, h, {
      nearest: nodeGraphGlGraphFaceNearest(display, w / display.width > 2.5),
      alpha: 1,
    });
    nodeGraphGlGraphDrawDisplayInk(batch, display, x, y, w, h);
    if (outputPaused && typeof paintNodeGraphOutputPauseBars === "function") {
      paintNodeGraphOutputPauseBars(batch, w, h, { x, y });
    }
  }
  if (nodeGraphGlLinesEnd(batch, "alpha") !== false) face.classList.add("gl-face-host");
}

function nodeGraphGlGraphPresentTile(face) {
  const tile = face?.parentElement;
  const nat = face?._wholeModuleNatural;
  const id = String(face?.dataset?.node || "");
  if (!tile || !id || !(nat?.w > 0) || !(tile.clientWidth > 0) || !(tile.clientHeight > 0)) return;
  const faceRect = face.getBoundingClientRect();
  const tileRect = tile.getBoundingClientRect();
  if (!(faceRect.width > 1) || !(tileRect.width > 1)) return;
  const k = faceRect.width / nat.w; // client px per zoom-1 px
  const state = nodeGraphGlGraphState;
  const saved = {
    canvas: state.canvas, dotsCanvas: state.dotsCanvas, wires: state.wires, plates: state.plates,
    displays: state.displays, stack: state.stack, chrome: state.chrome, thick: state.thick, dotSize: state.dotSize,
  };
  state.view = {
    host: tile,
    hold: true,
    ids: new Set([id]),
    zoom: k * (tile.clientWidth / tileRect.width),
    cam: { x: -(faceRect.left - tileRect.left) / k, y: -(faceRect.top - tileRect.top) / k },
    toWorld: (clientX, clientY) => ({ x: (clientX - faceRect.left) / k, y: (clientY - faceRect.top) / k }),
  };
  state.canvas = tile._glGraphCanvas || null;
  state.dotsCanvas = tile._glGraphDots || null;
  state.wires = [];
  try {
    nodeGraphGlGraphRebuildPlates();
    const ok = nodeGraphGlGraphPresent() !== false;
    tile._glGraphCanvas = state.canvas;
    tile._glGraphDots = state.dotsCanvas;
    tile._glGraphHeld = ok ? state.view.held || null : null;
    // The tile's displays are its plate pass quads now: hide their bitmaps.
    tile.classList.toggle("gl-face-host", ok);
  } finally {
    state.view = null;
    Object.assign(state, saved);
  }
}

/**
 * End of a camera gesture (options.cameraOnly: pan, WASD, pinch or zoom-drag
 * release) can keep the module records: only the camera changed. Modules the
 * cull flush just woke with no record yet join the mesh first (the same rule
 * as the B-101 wake rebuild).
 */
function nodeGraphGlGraphCameraEndCanRetain() {
  const state = nodeGraphGlGraphState;
  if (state.view || !state.mesh || state.mesh.gen !== state.gen) return false;
  if (!nodeGraphGlGraphEnsureRecordedPlatesInMesh()) return false;
  return Boolean(state.mesh && state.mesh.gen === state.gen);
}

/** Full rebuild from the patch. Returns true when GL owns cables. */
function nodeGraphGlGraphPaint(options = {}) {
  // Camera end: redraw the cables only and keep every module stack as drawn.
  // A full re-record here redrew all text with lazy fallback atlases: after a
  // zoom it was a second visible pass before the exact sizes landed, and after
  // a pan it lost fitted sizes and left labels soft.
  if (options.cameraOnly === true && !options.lite && !options.gesture && nodeGraphGlGraphCameraEndCanRetain()) {
    nodeGraphGlGraphRebuild({ ...options, gesture: true });
    nodeGraphGlGraphPresent({ retainPlates: true });
    nodeGraphGlHitInstall();
    return true;
  }
  if (!options.lite && !options.gesture && nodeGraphMvp) {
    for (const connection of nodeGraphMvp.connections || []) {
      if (typeof markNodeGraphWireEndpointsConnected === "function") {
        markNodeGraphWireEndpointsConnected(connection);
      }
    }
    for (const modulation of nodeGraphMvp.modulations || []) {
      if (typeof markNodeGraphWireEndpointsConnected === "function") {
        markNodeGraphWireEndpointsConnected(modulation, "modulation");
      }
    }
  }
  nodeGraphGlGraphRebuild(options);
  nodeGraphGlGraphPresent({ retainPlates: options.gesture === true });
  nodeGraphGlHitInstall();
  return true;
}

// The mouse is a lamp: it LIFTS the ambient darkness around it (the dim quads are lightened in the
// shader), so what it lights shows at its own colour, never washed toward white.
globalThis.nodeGraphRoomLightUniform = function nodeGraphRoomLightUniform() {
  const mouse = nodeGraphRoomLight.mouse;
  const host = document.getElementById("nodeGraphWorkspace");
  const cam0 = nodeGraphGlGraphState.frameCamera;
  if (!mouse || !host || !cam0) return null;
  const rect = host.getBoundingClientRect();
  const cssW = Math.max(1, host.clientWidth || 1);
  const ratio = rect.width > 0 ? rect.width / cssW : 1;
  const zoom = cam0.zoom || 1;
  return [
    cam0.x + (mouse.x - rect.left) / ratio / zoom,
    cam0.y + (mouse.y - rect.top) / ratio / zoom,
    280 / zoom,
    1.0,
  ];
};

// ---- Room light: the mouse lamp only -------------------------------------------------------------
// (Module halos were tried and dropped: the module lamps in the heatmap already give each module its
// subtle glow.) The lamp itself lives in the dim quads' shader; this keeps its state.
const nodeGraphRoomLight = { mouse: null, frame: 0, had: false };

// Kept as a no-op so the callers need no change; removes a leftover light canvas.
function nodeGraphGlGraphPresentLight() {
  const canvas = nodeGraphGlGraphState.lightCanvas;
  if (canvas) {
    canvas.remove();
    nodeGraphGlGraphState.lightCanvas = null;
  }
}

function nodeGraphGlGraphPresentLightSoon() {
  if (nodeGraphRoomLight.frame) return;
  nodeGraphRoomLight.frame = window.requestAnimationFrame(() => {
    nodeGraphRoomLight.frame = 0;
    nodeGraphGlGraphPresentLight();
  });
}

// Re-draw the cached scene so the dim quads pick up the new lamp position.
function nodeGraphGlGraphRoomLampSoon() {
  if (nodeGraphRoomLight.lampFrame) return;
  nodeGraphRoomLight.lampFrame = window.requestAnimationFrame(() => {
    nodeGraphRoomLight.lampFrame = 0;
    if (!nodeGraphGlGraphReplayMesh("all")) nodeGraphGlGraphPresent();
    nodeGraphGlGraphPresentLight();
  });
}

function nodeGraphGlGraphBindRoomLight() {
  const host = document.getElementById("nodeGraphWorkspace");
  if (!host || host.dataset.roomLightBound === "1") return;
  host.dataset.roomLightBound = "1";
  host.addEventListener("pointermove", (event) => {
    nodeGraphRoomLight.mouse = { x: event.clientX, y: event.clientY };
    // The lamp moves the text light in a dark room, and the grid lines light up under it in any room.
    if ((typeof nodeGraphRoomAmbientDark === "function" && nodeGraphRoomAmbientDark() > 0)
      || (typeof nodeGraphHeatmapWantsGrid === "function" && nodeGraphHeatmapWantsGrid())) nodeGraphGlGraphRoomLampSoon();
  }, { passive: true });
  host.addEventListener("pointerleave", () => {
    nodeGraphRoomLight.mouse = null;
    nodeGraphGlGraphRoomLampSoon();
  }, { passive: true });
}

function nodeGraphGlGraphPresentSoon() {
  if (nodeGraphGlGraphPresentSoon._frame) return;
  nodeGraphGlGraphPresentSoon._frame = window.requestAnimationFrame(() => {
    nodeGraphGlGraphPresentSoon._frame = 0;
    nodeGraphGlGraphPresent();
  });
}

/** One displays-only stamp next frame (face textures repainted, nothing else changed). */
function nodeGraphGlGraphPresentDisplaysSoon() {
  if (nodeGraphGlGraphPresentDisplaysSoon._frame) return;
  nodeGraphGlGraphPresentDisplaysSoon._frame = window.requestAnimationFrame(() => {
    nodeGraphGlGraphPresentDisplaysSoon._frame = 0;
    nodeGraphGlGraphPresent({ displaysOnly: true });
  });
}

// Unit-orbit step longer than this is a jump, not a side. It is not stroked.
const NODE_GRAPH_ROUND_ORBIT_JUMP = 0.45;

function nodeGraphGlGraphRoundOrbitRuns(unitPts) {
  const n = unitPts.length;
  if (n < 2) return [];
  const brk = new Array(n);
  let any = false;
  for (let i = 0; i < n; i += 1) {
    const a = unitPts[i];
    const b = unitPts[(i + 1) % n];
    brk[i] = Math.hypot(b.x - a.x, b.y - a.y) > NODE_GRAPH_ROUND_ORBIT_JUMP;
    if (brk[i]) any = true;
  }
  const compact = (pts) => {
    const out = [];
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const prev = out[out.length - 1];
      if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 0.02) continue;
      out.push(p);
    }
    return out;
  };
  if (!any) return [{ closed: true, pts: compact(unitPts) }];
  let start = 0;
  for (let i = 0; i < n; i += 1) {
    if (brk[i]) {
      start = (i + 1) % n;
      break;
    }
  }
  const runs = [];
  let cur = [unitPts[start]];
  for (let k = 0; k < n; k += 1) {
    const i = (start + k) % n;
    const j = (i + 1) % n;
    if (brk[i]) {
      const packed = compact(cur);
      if (packed.length) runs.push({ closed: false, pts: packed });
      cur = [];
    }
    if (k < n - 1) cur.push(unitPts[j]);
  }
  const tail = compact(cur);
  if (tail.length) runs.push({ closed: false, pts: tail });
  return runs;
}

/**
 * RoundShape orbit. Continuous runs are one ribbon. A jump is not stroked:
 * a run that collapses to a point is a dot, so a full square is four dots.
 */
function nodeGraphGlGraphDrawRoundShapes(batch, toX, toY, zoom, cameraOn, faces) {
  if (!batch || typeof nodeGraphGlLinesPolyline !== "function") return;
  const samples = 256;
  for (let i = 0; i < faces.length; i += 1) {
    const section = faces[i];
    if (section.offsetWidth < 8 || section.offsetHeight < 8) continue;
    const nodeEl = section.closest(".dsp-node");
    if (!nodeEl || nodeEl.classList.contains("oscilloscope-hidden") || nodeEl.classList.contains("face-track-omitted")) continue;
    const box = typeof nodeGraphGlGraphWorldBox === "function" ? nodeGraphGlGraphWorldBox(section) : null;
    if (!box || !(box.w > 4) || !(box.h > 4)) continue;
    const id = String(nodeEl.dataset.node || "");
    const node = typeof nodeGraphPatchNode === "function" ? nodeGraphPatchNode(id) : null;
    if (!node) continue;
    const isOsc = node.type === "ellipsoidOsc";
    let shape = typeof nodeGraphRoundShapeLiveParam === "function"
      ? Number(nodeGraphRoundShapeLiveParam(node, "morph", 0))
      : Number(node.params?.morph);
    if (!Number.isFinite(shape)) shape = 0;
    shape = Math.max(0, Math.min(1, shape));
    const look = typeof nodeGraphRoundShapeFaceLook === "function"
      ? nodeGraphRoundShapeFaceLook(node)
      : {};
    // Line thickness 0 = no orbit line (the dot stays).
    const strokeRaw = Number(look.lineThickness);
    const strokeW = Number.isFinite(strokeRaw) ? Math.max(0, strokeRaw) : 2;
    // Dot size 0 = no dot.
    const dotRaw = Number(look.dotThickness);
    const dotW = Number.isFinite(dotRaw) ? Math.max(0, dotRaw) : 5;
    const bg = nodeGraphGlGraphParseCssColor(look.backgroundPaint || look.background || "#020609", [0.008, 0.024, 0.035, 1]);
    const stroke = nodeGraphGlGraphParseCssColor(look.strokePaint || look.strokeColor || "#7fc7d9", [0.5, 0.86, 0.78, 1]);
    const dotColor = nodeGraphGlGraphParseCssColor(look.dotPaint || look.dotColor || "#ffffff", [1, 1, 1, 1]);
    const scale = cameraOn ? 1 : zoom;
    const x = toX(box.x);
    const y = toY(box.y);
    const w = box.w * scale;
    const h = box.h * scale;
    nodeGraphGlLinesRect(batch, x, y, w, h, bg);
    const pad = Math.max(6, Math.min(box.w, box.h) * 0.08) + strokeW * 0.5 + 1;
    const half = Math.max(4, Math.min(box.w, box.h) * 0.5 - pad);
    const cx = box.w * 0.5;
    const cy = box.h * 0.5;
    const unit = new Array(samples);
    const eps = 0.5 / samples;
    let px = cx;
    let py = cy;
    for (let s = 0; s < samples; s += 1) {
      let phase = s / samples + eps;
      phase -= Math.floor(phase);
      let pt;
      if (isOsc && typeof nodeGraphRoundShapeEllipsoidOscPoint === "function") {
        pt = nodeGraphRoundShapeEllipsoidOscPoint(phase, node);
      } else if (typeof nodeGraphRoundShapeEllipsoidPoint === "function") {
        pt = nodeGraphRoundShapeEllipsoidPoint(phase, shape);
      } else {
        const a = phase * Math.PI * 2;
        pt = { x: Math.cos(a), y: Math.sin(a) };
      }
      unit[s] = {
        x: Number.isFinite(pt.x) ? pt.x : 0,
        y: Number.isFinite(pt.y) ? pt.y : 0,
      };
      if (s === 0) {
        px = cx + unit[s].x * half;
        py = cy - unit[s].y * half;
      }
    }
    const halfStroke = strokeW * 0.5 * (cameraOn ? 1 : scale);
    const feather = cameraOn ? 1.25 : scale;
    const place = (p) => [toX(box.x + cx + p.x * half), toY(box.y + cy - p.y * half)];
    const runs = nodeGraphGlGraphRoundOrbitRuns(unit);
    const cornerDots = [];
    for (let r = 0; r < runs.length; r += 1) {
      const run = runs[r];
      if (run.pts.length < 2) {
        if (run.pts[0]) cornerDots.push(run.pts[0]);
        continue;
      }
      const seq = run.closed ? run.pts.concat([run.pts[0]]) : run.pts;
      const flat = new Float32Array(seq.length * 2);
      for (let p = 0; p < seq.length; p += 1) {
        const at = place(seq[p]);
        flat[p * 2] = at[0];
        flat[p * 2 + 1] = at[1];
      }
      if (strokeW > 0) nodeGraphGlLinesStroke(batch, flat, halfStroke, feather, stroke);
    }
    for (let d = 0; strokeW > 0 && d < cornerDots.length; d += 1) {
      const at = place(cornerDots[d]);
      nodeGraphGlLinesStroke(batch, [at[0], at[1]], halfStroke, feather, stroke);
    }
    if (typeof nodeGraphRoundShapeLiveCursor === "function" && !isOsc) {
      const cursor = nodeGraphRoundShapeLiveCursor(id, node, section);
      if (cursor && Number.isFinite(cursor.x) && Number.isFinite(cursor.y)) {
        px = cx + cursor.x * half;
        py = cy - cursor.y * half;
      }
    } else if (isOsc) {
      const liveX = typeof nodeGraphRoundShapeReadScopePort === "function"
        ? nodeGraphRoundShapeReadScopePort(id, "Left")
        : Number.NaN;
      const liveY = typeof nodeGraphRoundShapeReadScopePort === "function"
        ? nodeGraphRoundShapeReadScopePort(id, "Right")
        : Number.NaN;
      if (Number.isFinite(liveX) && Number.isFinite(liveY)) {
        const amp = Math.max(1e-9, Math.abs(Number(node.params?.amplitude)) || 1);
        px = cx + (liveX / amp) * half;
        py = cy - (liveY / amp) * half;
      } else {
        let phase = typeof nodeGraphRoundShapeReadScopePort === "function"
          ? nodeGraphRoundShapeReadScopePort(id, "__Phase")
          : Number.NaN;
        if (!Number.isFinite(phase) && typeof nodeGraphRoundShapeLiveCursor === "function") {
          const cursor = nodeGraphRoundShapeLiveCursor(id, node, section);
          if (cursor && Number.isFinite(cursor.x) && Number.isFinite(cursor.y)) {
            px = cx + cursor.x * half;
            py = cy - cursor.y * half;
            phase = Number.NaN;
          }
        }
        if (Number.isFinite(phase) && typeof nodeGraphRoundShapeEllipsoidOscPoint === "function") {
          const pt = nodeGraphRoundShapeEllipsoidOscPoint(phase, node);
          px = cx + pt.x * half;
          py = cy - pt.y * half;
        }
      }
    }
    if (dotW > 0 && typeof nodeGraphGlLinesDot === "function") {
      nodeGraphGlLinesDot(batch, toX(box.x + px), toY(box.y + py), Math.max(0.5, dotW * 0.5) * scale, Math.max(0.75, scale), dotColor);
    }
  }
}

/**
 * Snake select trail. The centerline is uploaded once. Dash phase, round caps,
 * and the fringe are one fragment shader, in zoom-1 px, so zoom only moves uCam.
 */
function nodeGraphGlGraphDrawTrail(trailBatch) {
  if (!trailBatch || typeof nodeGraphHitTrailAllStrokes !== "function") return;
  if (typeof nodeGraphStrokeSmoothPoints !== "function" || typeof nodeGraphGlLinesDash !== "function") return;
  const strokes = nodeGraphHitTrailAllStrokes();
  if (!strokes.length) return;
  const host = document.getElementById("nodeGraphWorkspace");
  const style = host ? getComputedStyle(host) : null;
  const rgba = nodeGraphGlGraphParseCssColor(
    style?.getPropertyValue("--node-selection-hit-trail-color") || "",
    [0, 208 / 255, 1, 1],
  ).slice();
  const alpha = Number.parseFloat(style?.getPropertyValue("--node-selection-hit-trail-alpha") || "");
  rgba[3] = (rgba[3] ?? 1) * (Number.isFinite(alpha) ? alpha : 0.95);
  const zoom = Math.max(1e-4, Number(trailBatch.camera?.zoom) || 1);
  for (let i = 0; i < strokes.length; i += 1) {
    const stroke = strokes[i];
    // worldWidth / worldDash: sizes fixed in world units when the line was
    // drawn (screen px / zoom then), so a drawn line scales with zoom. The
    // trail batch draws through the camera, which applies the zoom itself:
    // widths and dashes go in as world units (multiplying by zoom here
    // applied it twice, so lines ballooned as you zoomed in).
    const world = Number(stroke.worldWidth) > 0;
    const half = world
      ? Math.max(0.25 / zoom, stroke.worldWidth * 0.5)
      : Math.max(0.5, (Number(stroke.width) || 6) * 0.5);
    const dash = world && Array.isArray(stroke.worldDash) ? stroke.worldDash
      : (Array.isArray(stroke.dash) ? stroke.dash : [14, 11]);
    // Fine resample (1.5 world px) so every dash bends with the curve.
    const flat = nodeGraphStrokeSmoothPoints(stroke.points, 1.5);
    if (flat.length < 4) continue;
    // Each dash is its own joined, round-capped stroke along the smoothed
    // curve. The old per-segment rectangles (nodeGraphGlLinesDash) kinked on
    // tight swirls: straight 14 px chunks with notches at every joint.
    if (typeof nodeGraphStrokeDashes === "function" && typeof nodeGraphGlLinesPolyline === "function") {
      // Gap 0 = one solid line.
      const pieces = dash[1] > 0
        ? nodeGraphStrokeDashes(flat, Math.max(1e-3, dash[0]), dash[1])
        : [flat];
      for (let p = 0; p < pieces.length; p += 1) {
        const piece = pieces[p];
        if (piece.length >= 4) nodeGraphGlLinesPolyline(trailBatch, piece, half, 1, rgba);
        else if (piece.length >= 2 && typeof nodeGraphGlLinesDot === "function") nodeGraphGlLinesDot(trailBatch, piece[0], piece[1], half, 1, rgba);
      }
    } else {
      nodeGraphGlLinesDash(trailBatch, flat, half, Math.max(0.5, dash[0]), Math.max(0, dash[1]), rgba);
    }
  }
}

/**
 * Redraw only the trail. Reuses the held mesh for everything else (same path
 * the pan/zoom gesture takes), so a drag does not rebuild plates and wires.
 */
function nodeGraphGlGraphTrailBatchIndex(mesh) {
  const batches = mesh?.batches || [];
  const canvas = nodeGraphGlGraphState.snakeCanvas;
  for (let i = 0; i < batches.length; i += 1) {
    const b = batches[i];
    if (!b?.canvas) continue;
    if (canvas && b.canvas === canvas) return i;
    if (b.canvas.id === "nodeGlGraphSnake") return i;
  }
  // Historical layouts: [plates, wires, contacts, dots, veil, trail] used 5;
  // after the dots batch was folded in, trail is at 4.
  if (batches.length >= 6 && batches[5]?.canvas) return 5;
  if (batches.length >= 5 && batches[4]?.canvas) return 4;
  return -1;
}

function nodeGraphGlGraphLiveKey() {
  const nodes = typeof nodeGraphSelectedNodeIds === "function"
    ? [...nodeGraphSelectedNodeIds()].map(String).sort().join(",")
    : "";
  const wires = typeof nodeGraphSelectedWireEntries === "function"
    ? nodeGraphSelectedWireEntries().map((e) => `${e.kind}:${e.index}`).sort().join(",")
    : "";
  const raised = typeof nodeGraphModuleRaisedId === "string" ? nodeGraphModuleRaisedId : "";
  const dragging = Boolean(nodeGraphMvp?.nodeDragging?.moved);
  return `n=${nodes}|w=${wires}|r=${raised}|d=${dragging ? 1 : 0}`;
}

function nodeGraphGlGraphNoteLiveDraw(extra = {}) {
  const strokes = typeof nodeGraphHitTrailAllStrokes === "function" ? nodeGraphHitTrailAllStrokes() : [];
  let trailPts = 0;
  for (let i = 0; i < strokes.length; i += 1) {
    const pts = strokes[i]?.points;
    trailPts += Array.isArray(pts) ? pts.length / 2 : 0;
  }
  const selectedNodes = typeof nodeGraphSelectedNodeIds === "function"
    ? [...nodeGraphSelectedNodeIds()].map(String)
    : [];
  const selectedWires = typeof nodeGraphSelectedWireEntries === "function"
    ? nodeGraphSelectedWireEntries().map((e) => `${e.kind}:${e.index}`)
    : [];
  const selectedDrawn = extra.path === "full"
    ? selectedNodes.slice()
    : (extra.selectedDrawn || (nodeGraphGlGraphState.mesh?.selKey
      ? nodeGraphGlGraphState.lastLiveDraw?.selectedDrawn || []
      : []));
  const rec = {
    t: (typeof performance !== "undefined" && performance.now) ? +performance.now().toFixed(1) : Date.now(),
    path: extra.path || "",
    trailStrokes: strokes.length,
    trailPts,
    trailDrawn: extra.path === "full" || extra.trailDrawn === true || extra.trailOnly === true,
    selectedNodes,
    selectedWires,
    selectedDrawn: extra.path === "full" ? selectedNodes.slice() : selectedDrawn,
    wiresDrawn: extra.path === "full" ? selectedWires.slice() : (extra.wiresDrawn || nodeGraphGlGraphState.lastLiveDraw?.wiresDrawn || []),
    liveKey: nodeGraphGlGraphLiveKey(),
    meshSel: nodeGraphGlGraphState.mesh?.selKey || "",
  };
  nodeGraphGlGraphState.lastLiveDraw = rec;
  const log = nodeGraphGlGraphState.liveDrawLog || (nodeGraphGlGraphState.liveDrawLog = []);
  log.push(rec);
  if (log.length > 240) log.shift();
}

/**
 * Redraw only the trail. Reuses the held mesh for everything else, so a drag
 * does not rebuild plates and wires. Looks up the snake canvas by id, not a
 * hard-coded batch index (the old [5] slot went stale when the dots batch
 * was removed, so this always fell through to Present, which Stage 4 then
 * satisfied with a stale ReplayMesh).
 */
function nodeGraphGlGraphPresentTrail(options = {}) {
  const state = nodeGraphGlGraphState;
  const mesh = state.mesh;
  const idx = nodeGraphGlGraphTrailBatchIndex(mesh);
  const held = idx >= 0 ? mesh.batches[idx] : null;
  const camera = held?.camera || state.frameCamera || mesh?.cam;
  if (state.view || !mesh || !held || !camera || mesh.gen !== state.gen
    || mesh.w !== held.canvas.width || mesh.h !== held.canvas.height) {
    if (!options.fromReplay) nodeGraphGlGraphPresentSoon();
    return;
  }
  const trailBatch = nodeGraphGlLinesBegin(held.canvas, [0, 0, 0, 0], {
    scale: held.scale, transparent: true, camera, keepMesh: true,
  });
  if (!trailBatch) {
    if (typeof nodeGraphGlLinesFillBlack === "function") nodeGraphGlLinesFillBlack(held.canvas);
    if (typeof nodeGraphDisplayGlFailed === "function") nodeGraphDisplayGlFailed(held.canvas, "GL snake trail begin");
    return;
  }
  nodeGraphGlGraphDrawTrail(trailBatch);
  trailBatch._blend = "max";
  mesh.batches[idx] = trailBatch;
  const trailOk = nodeGraphGlLinesEnd(trailBatch, "max") !== false;
  // Do not restamp plates/wires here: that would flash a stale mesh over a
  // just-drawn trail if a leftover index ever missed again.
  if (!options.fromReplay) nodeGraphGlGraphNoteLiveDraw({ path: "trail", trailDrawn: trailOk });
}


function nodeGraphGlGraphPresentCamera() {
  if (!nodeGraphGlGraphState.canvas && !nodeGraphGlGraphState.wires.length) return;
  nodeGraphGlGraphPresent({ cameraOnly: true });
}

function nodeGraphGlHitIsLiveHtml(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest("input, textarea, select, [contenteditable='true'], [popover], .metadata-popover, .node-floating-window, .node-context-menu")) {
    return true;
  }
  return Boolean(target.closest(".node-header-title[data-title-editing='1']"));
}

function nodeGraphGlHitKeepsNativeTarget(target) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(
    ".node-face, .node-module-graph-face, .node-module-graph-display, .node-keypad-face, .node-knob-face, .node-xy-pad-canvas, .node-sequencer-roll, .acid-seq-face, .node-step-register-display, .node-clock-face, .node-sturmian-grid, .node-arp-keys-face, .node-pitch-quantizer-face, .node-gradient-module-face, .node-plugin-toggle-button, .node-plugin-momentary-button, .node-sample-waveform-display, .node-keyboard-surface, .node-keyboard-module, .node-grid-keyboard-surface, .node-grid-keyboard-pad, .node-seed-control, .sabrina-preset-shell, [data-vactrol-show-key]",
  ));
}

function nodeGraphGlHitWireAt(x, y) {
  const wires = nodeGraphGlGraphState.wires || [];
  const zoom = typeof nodeGraphZoom === "function" ? nodeGraphZoom() : 1;
  const reach = 9 / Math.max(0.2, zoom);
  let best = null;
  let bestD = reach;
  for (let w = 0; w < wires.length; w += 1) {
    const wire = wires[w];
    const pts = wire.xy;
    if (!wire.kind || wire.index < 0 || !pts || pts.length < 4) continue;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i];
      const ay = pts[i + 1];
      const bx = pts[i + 2];
      const by = pts[i + 3];
      const abx = bx - ax;
      const aby = by - ay;
      const len2 = abx * abx + aby * aby;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * abx + (y - ay) * aby) / len2)) : 0;
      const dx = x - (ax + abx * t);
      const dy = y - (ay + aby * t);
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        best = wire;
      }
    }
  }
  return best ? { kind: best.kind, index: best.index } : null;
}

function nodeGraphGlHitWireAtEvent(event) {
  const point = nodeGraphGlHitPoint(event);
  if (!point) return null;
  return nodeGraphGlHitWireAt(point.x, point.y);
}

function nodeGraphGlHitPoint(event) {
  if (typeof nodeGraphClientToZoomSurfacePoint !== "function") return null;
  return nodeGraphClientToZoomSurfacePoint(event.clientX, event.clientY);
}

/**
 * True when a module plate in front of module `id` covers (x, y): that front
 * module takes the hit, not the jacks / labels / sliders / title showing
 * through from behind. Text Box plates never cover (unchanged sandwich).
 */
function nodeGraphGlHitCovered(id, x, y) {
  const plates = nodeGraphGlGraphState.plates || [];
  let covered = false;
  for (let i = plates.length - 1; i >= 0; i -= 1) {
    const plate = plates[i];
    if (plate.id === id) return covered;
    if (!covered && !plate.textBox && !plate.onTop && nodeGraphGlHitInside(x, y, plate)) covered = true;
  }
  return false;
}

/**
 * True when the press / hover target is a native element (keyboard surface, face, knob, select ...) of a module that a module
 * plate in front covers at this point. A module's HTML stays under the module that is drawn in front of it (the modules
 * themselves are pointer-events: none, so a front module with no native control of its own lets the press fall through to
 * the control behind it). The front module must take the hit, like it does for jacks, labels and sliders.
 */
function nodeGraphGlHitNativeCovered(target, point) {
  if (!(target instanceof Element) || !point) return false;
  if (target.closest(".node-layout-canvas-tile, .node-floating-window, [popover], .node-context-menu")) return false;
  const id = target.closest(".dsp-node")?.dataset?.node;
  return Boolean(id) && nodeGraphGlHitCovered(id, point.x, point.y);
}

/**
 * Hit-test order follows the drawn order. Raising a module to the front moves it in the module stack and in the drawn layers,
 * but the plate / display records keep the order they were built in until the next full rebuild, and nodeGraphGlHitCovered
 * reads that order: without this a raised module is drawn in front yet still counted as behind the module it covers.
 * Re-sorts the same records (no rebuild) into the module stack's order.
 */
function nodeGraphGlGraphSyncStackOrder() {
  const state = nodeGraphGlGraphState;
  if (!state || !Array.isArray(state.plates) || state.plates.length < 2 || typeof nodeGraphModuleStackNodes !== "function") return;
  const order = new Map(nodeGraphModuleStackNodes(nodeGraphMvp?.patch).map((node, i) => [String(node.id), i]));
  const rank = (item) => order.get(String(item.id)) ?? -1;
  // Array sort is stable: records that share a rank keep their order.
  state.plates = state.plates.slice().sort((a, b) => rank(a) - rank(b));
  if (Array.isArray(state.displays)) state.displays = state.displays.slice().sort((a, b) => rank(a) - rank(b));
}

/** A jack of an open list: hit before the module's own jacks, but not where a module in front covers it. */
function nodeGraphGlHitExpandedJack(x, y) {
  for (const reg of nodeGraphGlGraphIoActiveRegions()) {
    if (x < reg.x0 || x > reg.x1 || y < reg.y0 || y > reg.y1) continue;
    if (nodeGraphGlHitCovered(reg.id, x, y)) continue;
    let best = null;
    let bestDist = Infinity;
    for (const p of reg.ports) {
      const dist = Math.abs(p.y - y);
      if (dist < bestDist && dist <= reg.r) {
        bestDist = dist;
        best = p;
      }
    }
    if (best) {
      return { kind: "jack", x: best.x, y: best.y, jack: { id: reg.id, port: best.port, io: reg.io, x: best.x, y: best.y, r: reg.r, inlet: true } };
    }
  }
  return null;
}

function nodeGraphGlHitJack(x, y) {
  const jacks = nodeGraphGlGraphState.chrome?.jacks || [];
  const jackRadius = typeof nodeGraphJackHitRadiusPx === "function" ? nodeGraphJackHitRadiusPx() : 8;
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < jacks.length; i += 1) {
    const jack = jacks[i];
    if (jack.pill) continue;
    const reach = Math.max(jack.r || 0, jackRadius);
    const dx = jack.x - x;
    const dy = jack.y - y;
    // B-099: square hit box over every jack (nearest center still wins).
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    if (dist > reach || dist >= bestDist || nodeGraphGlHitCovered(jack.id, x, y)) continue;
    bestDist = dist;
    best = jack;
  }
  return best ? { kind: "jack", x: best.x, y: best.y, jack: best } : null;
}

/**
 * The View A pill under a point (zoom-surface world px). The whole disk hits, both halves of the circle across the module wall
 * (the outer half sticks out past the module and has no plate, label or DOM jack under it), the same square as a jack.
 * A module plate in front covers it like any jack.
 */
function nodeGraphGlHitPill(x, y) {
  const pills = nodeGraphGlGraphState.chrome?.pills || [];
  const jackRadius = typeof nodeGraphJackHitRadiusPx === "function" ? nodeGraphJackHitRadiusPx() : 8;
  for (let i = pills.length - 1; i >= 0; i -= 1) {
    const pill = pills[i];
    const reach = Math.max(pill.r || 0, jackRadius);
    if (Math.max(Math.abs(x - pill.x), Math.abs(y - pill.y)) <= reach && !nodeGraphGlHitCovered(pill.id, x, y)) return pill;
  }
  return null;
}

/** The pill under a client point, or null. */
function nodeGraphGlHitPillAtClient(clientX, clientY) {
  if (typeof nodeGraphClientToZoomSurfacePoint !== "function") return null;
  const p = nodeGraphClientToZoomSurfacePoint(clientX, clientY);
  return p ? nodeGraphGlHitPill(p.x, p.y) : null;
}

/** The jack row a pill stands for when a cable lands on it: the side's first jack (the one that sits in the pill's slot). */
function nodeGraphGlHitPillRow(pill) {
  const el = pill && typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(pill.id) : null;
  return el?.querySelector(`.node-io-column.${pill.io} .node-io-row`) || null;
}

/** Outside full IO view, the Music Player's waveform owns its rectangle and seek gesture. */
function nodeGraphGlHitMusicPlayerWaveform(x, y) {
  const sections = document.querySelectorAll('.node-sample-waveform-display[data-node-type="audioPlayer"]');
  for (let i = sections.length - 1; i >= 0; i -= 1) {
    const section = sections[i];
    const id = String(section.dataset?.node || "");
    const surface = section.querySelector?.(".node-music-player-page-wave, .node-music-player-waveplay-wave");
    const target = surface?.querySelector?.(".node-sample-waveform-canvas") || surface;
    if (!id || !target || nodeGraphGlHitCovered(id, x, y)
      || !nodeGraphGlHitInside(x, y, nodeGraphGlGraphWorldBox(target))) continue;
    return { kind: "music-player-waveform", id, section, target };
  }
  return null;
}

function nodeGraphGlHitTest(x, y) {
  const expandedHit = nodeGraphGlHitExpandedJack(x, y);
  if (expandedHit) return expandedHit;
  const jackHit = nodeGraphGlHitJack(x, y);
  // In IO View B the visible ports sit over the display, so resolve them before
  // display-specific hits (notably the Music Player seek surface).
  if (typeof nodeGraphIoViewConfig === "function" && nodeGraphIoViewConfig()?.jacks && jackHit) return jackHit;
  const waveformHit = nodeGraphGlHitMusicPlayerWaveform(x, y);
  if (waveformHit) return waveformHit;
  if (jackHit) return jackHit;
  const chrome = nodeGraphGlGraphState.chrome || {};
  const labels = chrome.labels || [];
  for (let i = labels.length - 1; i >= 0; i -= 1) {
    const label = labels[i];
    if (nodeGraphGlHitInside(x, y, label.box) && !nodeGraphGlHitCovered(label.id, x, y)) {
      return { kind: "label", el: label.el };
    }
  }
  const sliders = chrome.sliders || [];
  for (let i = sliders.length - 1; i >= 0; i -= 1) {
    const slider = sliders[i];
    const sx = slider.hitX ?? slider.x;
    const sy = slider.hitY ?? slider.y;
    const sw = slider.hitW ?? slider.w;
    const sh = slider.hitH ?? slider.h;
    if (x >= sx && x <= sx + sw && y >= sy && y <= sy + sh && !nodeGraphGlHitCovered(slider.id, x, y)) {
      let readout = slider.readout;
      if (readout && !readout.isConnected && typeof nodeSliderResolveLiveReadout === "function") {
        readout = nodeSliderResolveLiveReadout(readout);
      }
      if (!readout?.isConnected && slider.input) {
        readout = slider.input.closest?.("label")?.querySelector?.(".node-slider-readout") || null;
      }
      if (!readout?.isConnected) continue;
      return { kind: "slider", readout };
    }
  }
  const titles = chrome.titles || [];
  for (let i = titles.length - 1; i >= 0; i -= 1) {
    const title = titles[i];
    const box = title.box;
    if (!box) continue;
    const inset = 6;
    if (x >= box.x + inset && x <= box.x + box.w - inset && y >= box.y && y <= box.y + box.h
      && !nodeGraphGlHitCovered(title.id, x, y)) {
      return { kind: "title", el: title.el };
    }
  }
  const plates = nodeGraphGlGraphState.plates || [];
  for (let i = plates.length - 1; i >= 0; i -= 1) {
    const plate = plates[i];
    if (x >= plate.x && x <= plate.x + plate.w && y >= plate.y && y <= plate.y + plate.h) {
      return { kind: "plate", id: plate.id };
    }
  }
  return null;
}

/**
 * A click on a jack of an expanded IO panel is far from that jack's real element (which stays where the module lays
 * it out), and the wire code only accepts a pointer near the element. This returns the client point of the real jack,
 * so the click can be handed over as if it had landed on it. null when the point is not on an expanded panel jack.
 */
function nodeGraphGlGraphIoPanelRemap(clientX, clientY) {
  if (typeof nodeGraphClientToZoomSurfacePoint !== "function") return null;
  const p = nodeGraphClientToZoomSurfacePoint(clientX, clientY);
  if (!p) return null;
  const hit = nodeGraphGlHitExpandedJack(p.x, p.y);
  const el = hit ? nodeGraphGlHitJackElement(hit.jack) : null;
  if (!el) return null;
  const io = hit.jack.io === "output" ? "output" : "input";
  if (typeof nodeGraphElementPatchPointClientCenter === "function") {
    const c = nodeGraphElementPatchPointClientCenter(el, io);
    if (c) return { x: c.x, y: c.y };
  }
  const r = el.getBoundingClientRect();
  return { x: io === "output" ? r.right : r.left, y: r.top + r.height / 2 };
}

function nodeGraphGlHitRetarget(event, element, override = null) {
  return new Proxy(event, {
    get(source, key) {
      if (override && key === "clientX") return override.x;
      if (override && key === "clientY") return override.y;
      if (key === "target" || key === "currentTarget") return element;
      const value = source[key];
      return typeof value === "function" ? value.bind(source) : value;
    },
  });
}

function nodeGraphGlHitJackElement(jack) {
  const moduleEl = jack && typeof nodeGraphNodeElement === "function"
    ? nodeGraphNodeElement(jack.id)
    : null;
  if (!moduleEl) return null;
  const name = String(jack.port || "");
  if (!name || typeof CSS === "undefined" || !CSS.escape) {
    return nodeGraphGlHitPortElement(moduleEl, jack.x, jack.y);
  }
  const esc = CSS.escape(name);
  if (jack.kind === "modulation" || jack.io === "modulation") {
    return moduleEl.querySelector(`.node-param-port.modulation-input[data-param="${esc}"]`);
  }
  if (jack.kind === "graph" || jack.io === "graph") {
    return moduleEl.querySelector(`.node-param-port.graph-input[data-graph-input="${esc}"]`);
  }
  if (!jack.signal && jack.kind === "output") {
    return moduleEl.querySelector(`.node-param-port.parameter-output[data-param="${esc}"], .node-param-port.parameter-output[data-port="${esc}"]`)
      || moduleEl.querySelector(`.node-port.output[data-port="${esc}"]`);
  }
  const io = jack.io === "output" ? "output" : "input";
  return moduleEl.querySelector(`.node-port.${io}[data-port="${esc}"]`)
    || nodeGraphGlHitPortElement(moduleEl, jack.x, jack.y);
}

function nodeGraphGlHitPortElement(moduleEl, x, y) {
  if (!moduleEl) return null;
  const ports = moduleEl.querySelectorAll(".node-port, .node-param-port");
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < ports.length; i += 1) {
    const port = ports[i];
    const box = nodeGraphGlGraphWorldBox(port);
    if (!box) continue;
    const dx = box.x + box.w * 0.5 - x;
    const dy = box.y + box.h * 0.5 - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = port;
    }
  }
  return best;
}

const nodeGraphGlHitState = { lastTitleDown: null, lastMetaDown: null };

function nodeGraphGlHitLabelPort(label) {
  const row = label?.closest?.(".node-io-row, .node-io-column, .node-parameter-row");
  return row?.querySelector?.(".node-port, .node-param-port") || null;
}

/** Parameter row under a client point, using the same world box that scrubs the slider. */
function nodeGraphGlParamRowAtClient(clientX, clientY) {
  if (typeof nodeGraphClientToZoomSurfacePoint !== "function") return null;
  const point = nodeGraphClientToZoomSurfacePoint(clientX, clientY);
  if (!point) return null;
  const sliders = nodeGraphGlGraphState.chrome?.sliders || [];
  for (let i = sliders.length - 1; i >= 0; i -= 1) {
    const slider = sliders[i];
    const sx = slider.hitX ?? slider.x;
    const sy = slider.hitY ?? slider.y;
    const sw = slider.hitW ?? slider.w;
    const sh = slider.hitH ?? slider.h;
    if (point.x < sx || point.x > sx + sw || point.y < sy || point.y > sy + sh) continue;
    let readout = slider.readout;
    if (readout && !readout.isConnected && typeof nodeSliderResolveLiveReadout === "function") {
      readout = nodeSliderResolveLiveReadout(readout);
    }
    const row = readout?.closest?.(".node-parameter-row")
      || slider.input?.closest?.(".node-parameter-row")
      || null;
    if (row) return row;
  }
  return null;
}

/**
 * An armed wire lands on the parameter control (mod inlet, or the thru when
 * the pending end is an input). The mod jack itself has no box until the
 * rail opens, so the jack hit test cannot take this click.
 * Returns true when the gesture was a wire completion.
 */
function nodeGraphFinishArmedWireOnParamRow(row, event) {
  const mode = nodeGraphMvp?.portConnectionMode;
  if (!row || !mode || mode.movingWires) return false;
  if (event?.ctrlKey || event?.metaKey || (event?.button !== undefined && event.button !== 0)) return false;
  const port = row.querySelector(":scope > .node-param-port.modulation-input")
    || row.querySelector(":scope > .node-param-port.parameter-output");
  const handler = nodeGraphWireInteractions?.handlePortClick;
  if (!port || typeof handler !== "function") return false;
  event.glParamDrop = true;
  handler(nodeGraphGlHitRetarget(event, port));
  return true;
}

function nodeGraphGlHitPointerDown(event) {
  if (event.button !== 0 && event.button !== 2) return;
  const point = nodeGraphGlHitPoint(event);
  // A control under a module drawn in front of it is not under the pointer: the front module takes the press.
  const nativeCovered = nodeGraphGlHitNativeCovered(event.target, point);
  if (!nativeCovered && nodeGraphGlHitIsLiveHtml(event.target)) return;
  const keepNativeTarget = !nativeCovered && nodeGraphGlHitKeepsNativeTarget(event.target);
  if (event.target instanceof Element && event.target.closest(".node-text-box-body, .node-text-box-input")) return;
  if (!point) return;
  const hit = nodeGraphGlHitTest(point.x, point.y);
  const visibleIoHit = hit?.kind === "jack"
    && typeof nodeGraphIoViewConfig === "function" && nodeGraphIoViewConfig()?.jacks;
  if (keepNativeTarget && !visibleIoHit) return;
  if (!visibleIoHit && event.button === 0 && typeof nodeGraphGridKeyboardGlPointerDown === "function"
    && nodeGraphGridKeyboardGlPointerDown(event, point)) return;
  if (!hit) {
    const wire = nodeGraphGlHitWireAt(point.x, point.y);
    if (wire && typeof selectNodeGraphWire === "function") {
      event.preventDefault();
      event.stopPropagation();
      selectNodeGraphWire(event, wire.index, wire.kind);
    }
    return;
  }
  if (hit.kind === "music-player-waveform") {
    if (event.button === 0) {
      event.preventDefault();
      event.stopPropagation();
      hit.section._musicPlayerWaveSeekPointerDown?.(nodeGraphGlHitRetarget(event, hit.target));
    }
    return;
  }
  // Any press on a module (title, plate, jack, label or slider) draws it in front, selected or not, dragged or not.
  if (typeof nodeGraphModuleRaiseToFront === "function") {
    const hitModule = hit.id
      || hit.jack?.id
      || (hit.el || hit.readout)?.closest?.(".dsp-node")?.dataset?.node
      || "";
    if (hitModule) nodeGraphModuleRaiseToFront(hitModule);
  }
  if (hit.kind === "slider" && hit.readout) {
    const row = hit.readout.closest?.(".node-parameter-row")
      || hit.readout.closest?.("label")?.closest?.(".node-parameter-row");
    if (row && nodeGraphFinishArmedWireOnParamRow(row, event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.button === 0 && typeof beginNodeSliderDrag === "function") {
      beginNodeSliderDrag(nodeGraphGlHitRetarget(event, hit.readout));
    }
    return;
  }
  if (hit.kind === "label" && hit.el) {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0) return;
    const port = nodeGraphGlHitLabelPort(hit.el);
    const handler = nodeGraphWireInteractions?.handlePortPointerDown;
    if (port && typeof handler === "function") {
      handler(nodeGraphGlHitRetarget(event, port));
    }
    return;
  }
  if (hit.kind === "jack") {
    const port = nodeGraphGlHitJackElement(hit.jack);
    const handler = nodeGraphWireInteractions?.handlePortPointerDown;
    if (port && typeof handler === "function") {
      event.preventDefault();
      event.stopPropagation();
      // A jack of an expanded IO panel: hand the wire code the real jack's own position.
      handler(nodeGraphGlHitRetarget(event, port, nodeGraphGlGraphIoPanelRemap(event.clientX, event.clientY)));
    }
    return;
  }
  if (hit.kind === "title" && hit.el) {
    if (event.button !== 0) return;
    const now = performance.now();
    const last = nodeGraphGlHitState.lastTitleDown;
    const repeat = last && last.el === hit.el && now - last.time < 400;
    nodeGraphGlHitState.lastTitleDown = { el: hit.el, time: now };
    // Alt + click bypasses, so Alt + double click is two quick bypass toggles, never a rename.
    if (repeat && !event.altKey && typeof startNodeGraphModuleTitleEdit === "function") {
      event.preventDefault();
      event.stopPropagation();
      startNodeGraphModuleTitleEdit(hit.el, event);
      nodeGraphGlHitState.lastTitleDown = null;
      return;
    }
    const row = hit.el.closest(".node-header-title-row") || hit.el;
    if (typeof beginNodeGraphNodeDrag === "function") {
      event.preventDefault();
      event.stopPropagation();
      beginNodeGraphNodeDrag(nodeGraphGlHitRetarget(event, row));
    }
    return;
  }
  if (hit.kind === "plate" && typeof beginNodeGraphNodeDrag === "function") {
    const moduleEl = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(hit.id) : null;
    const patchNode = typeof nodeGraphPatchNode === "function" ? nodeGraphPatchNode(hit.id) : null;
    const quantizerFace = moduleEl?.querySelector(".node-pitch-quantizer-face");
    const quantizerBox = quantizerFace ? nodeGraphGlGraphWorldBox(quantizerFace) : null;
    if (event.button === 0 && quantizerFace && nodeGraphGlHitInside(point.x, point.y, quantizerBox)) {
      event.preventDefault();
      event.stopPropagation();
      quantizerFace._pqPointerDown?.(nodeGraphGlHitRetarget(event, quantizerFace));
      return;
    }
    // Overlay pointerdown preventDefault kills native dblclick. Same 400ms
    // repeat as title-edit: second plate hit on a Metamodule/Group enters it.
    if (typeof nodeGraphIsContainerShellType === "function" && nodeGraphIsContainerShellType(patchNode?.type)) {
      const now = performance.now();
      const last = nodeGraphGlHitState.lastMetaDown;
      const repeat = last && last.id === hit.id && now - last.time < 400;
      nodeGraphGlHitState.lastMetaDown = { id: hit.id, time: now };
      if (repeat) {
        event.preventDefault();
        event.stopPropagation();
        const drag = typeof nodeGraphMvp !== "undefined" ? nodeGraphMvp.nodeDragging : null;
        if (drag) {
          for (const dragged of drag.draggedNodes || []) {
            dragged.element?.classList?.remove("dragging");
          }
          drag.handle?.classList?.remove("dragging");
          nodeGraphMvp.nodeDragging = null;
        }
        if (typeof enterNodeGraphMetamoduleView === "function") {
          enterNodeGraphMetamoduleView(hit.id);
        }
        nodeGraphGlHitState.lastMetaDown = null;
        return;
      }
    }
    const shell = moduleEl?.querySelector(".node-solid-module-shell, .node-module-chrome-layout-b-shell, .node-header-title-row") || moduleEl;
    if (!shell) return;
    event.preventDefault();
    event.stopPropagation();
    beginNodeGraphNodeDrag(nodeGraphGlHitRetarget(event, shell));
  }
}

function nodeGraphGlHitInside(x, y, box) {
  return Boolean(box) && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

function nodeGraphGlHitChromeBoxes(point, list, pick) {
  if (!point || !list || !list.length) return null;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const item = list[i];
    const box = item.box || item;
    if (!nodeGraphGlHitInside(point.x, point.y, box) || nodeGraphGlHitCovered(item.id, point.x, point.y)) continue;
    const el = typeof pick === "function" ? pick(item) : (item.el || item.control || null);
    if (el) return el;
  }
  return null;
}

function nodeGraphGlHitHoverElement(event) {
  const point = nodeGraphGlHitPoint(event);
  if (!point) return null;
  const chrome = nodeGraphGlGraphState.chrome || {};
  const header = nodeGraphGlHitChromeBoxes(point, chrome.headerButtons);
  if (header) return header;
  const seed = nodeGraphGlHitChromeBoxes(point, chrome.seeds, (item) => item.control);
  if (seed) return seed;
  const context = nodeGraphGlHitContextElement(point);
  if (context) return context;
  // The pill's outer half has no plate or label under it: it is still the pill's jack, like its inner half.
  const pillRow = nodeGraphGlHitPillRow(nodeGraphGlHitPill(point.x, point.y));
  if (pillRow) return pillRow.querySelector(".node-port") || pillRow;
  const wire = nodeGraphGlHitWireAt(point.x, point.y);
  if (!wire) return null;
  if (!nodeGraphGlHitState.wireHoverEl) {
    const el = document.createElement("div");
    el.className = "node-wire-path";
    nodeGraphGlHitState.wireHoverEl = el;
  }
  return nodeGraphGlHitState.wireHoverEl;
}

function nodeGraphGlHitContextElement(point) {
  const chrome = nodeGraphGlGraphState.chrome || {};
  const keys = chrome.keys || [];
  for (let i = keys.length - 1; i >= 0; i -= 1) {
    const key = keys[i];
    if (nodeGraphGlHitInside(point.x, point.y, key) && key.el && !nodeGraphGlHitCovered(key.id, point.x, point.y)) return key.el;
  }
  const graphs = chrome.graphs || [];
  for (let i = graphs.length - 1; i >= 0; i -= 1) {
    const face = graphs[i];
    if (!nodeGraphGlHitInside(point.x, point.y, face) || nodeGraphGlHitCovered(face.id, point.x, point.y)) continue;
    const moduleEl = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(face.id) : null;
    return moduleEl?.querySelector(".node-module-graph-display") || moduleEl;
  }
  const hit = nodeGraphGlHitTest(point.x, point.y);
  if (!hit) return null;
  if (hit.kind === "slider" && hit.readout) return hit.readout;
  if (hit.kind === "label" && hit.el) return nodeGraphGlHitLabelPort(hit.el) || hit.el;
  if (hit.kind === "title" && hit.el) return hit.el;
  if (hit.kind === "jack") {
    return nodeGraphGlHitJackElement(hit.jack);
  }
  if (hit.kind === "plate") {
    const moduleEl = typeof nodeGraphNodeElement === "function" ? nodeGraphNodeElement(hit.id) : null;
    if (!moduleEl) return null;
    if (typeof nodeGraphModuleFaceHoverControlAtWorld === "function") {
      const faceControl = nodeGraphModuleFaceHoverControlAtWorld(moduleEl, point.x, point.y);
      if (faceControl) return faceControl;
    }
    const knob = moduleEl.querySelector(".node-knob-face");
    const knobBox = nodeGraphGlGraphWorldBox(knob);
    if (nodeGraphGlHitInside(point.x, point.y, knobBox)) return knob;
    const display = nodeGraphGlGraphDisplayAt(hit.id, point.x, point.y);
    if (display?.canvas) return display.canvas;
    // Real controls (GW-4) stay transparent HTML hit targets.
    const control = moduleEl.querySelector(".node-module-scope-canvas, .node-xy-pad-canvas");
    if (nodeGraphGlHitInside(point.x, point.y, nodeGraphGlGraphWorldBox(control))) return control;
    return moduleEl;
  }
  return null;
}

function nodeGraphGlHitContextMenu(event) {
  if (event.glGraphRetarget) return;
  const point = nodeGraphGlHitPoint(event);
  if (!nodeGraphGlHitNativeCovered(event.target, point)
    && (nodeGraphGlHitIsLiveHtml(event.target) || nodeGraphGlHitKeepsNativeTarget(event.target))) return;
  if (event.target instanceof Element && event.target.closest(".node-text-box-body, .node-text-box-input")) return;
  if (!point) return;
  const element = nodeGraphGlHitContextElement(point);
  if (!element) return;
  event.preventDefault();
  event.stopPropagation();
  const readout = element.closest?.(".node-slider-readout") || (element.classList?.contains("node-slider-readout") ? element : null);
  if (readout && typeof openNodeMetadataPopover === "function") {
    openNodeMetadataPopover(event, readout);
    return;
  }
  const forwarded = new MouseEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
    clientX: event.clientX,
    clientY: event.clientY,
    screenX: event.screenX,
    screenY: event.screenY,
    button: 2,
    view: window,
  });
  forwarded.glGraphRetarget = true;
  element.dispatchEvent(forwarded);
}

function nodeGraphGlHitPointerUp(event) {
  if (event.button !== 0) return;
  if (event.ctrlKey || event.metaKey) {
    // Ctrl/Cmd+click on a jack toggles its module's selection (handlePortClick).
    const point = nodeGraphGlHitPoint(event);
    const hit = point ? nodeGraphGlHitTest(point.x, point.y) : null;
    const port = hit?.kind === "jack" ? nodeGraphGlHitJackElement(hit.jack) : null;
    if (port && typeof nodeGraphWireInteractions?.handlePortClick === "function") {
      nodeGraphWireInteractions.handlePortClick(nodeGraphGlHitRetarget(event, port));
    }
    return;
  }
  const drag = nodeGraphMvp?.wireDragging;
  if (!drag || drag.active) return;
  const hitbox = drag.element;
  const port = hitbox?.querySelector?.(".node-port, .node-param-port") || hitbox;
  if (!(port instanceof Element) || typeof nodeGraphWireInteractions?.handlePortClick !== "function") return;
  // A click that never crossed the drag threshold arms the wire so it can be
  // finished without holding the button.
  event.glArmClick = true;
  nodeGraphWireInteractions.handlePortClick(nodeGraphGlHitRetarget(event, port));
  if (nodeGraphMvp.wireDragging && !nodeGraphMvp.wireDragging.active) {
    nodeGraphMvp.wireDragging = null;
  }
}

function nodeGraphGlHitInstall() {
  if (nodeGraphGlHitState.installed) return;
  const host = document.getElementById("nodeGraphWorkspace");
  if (!host) return;
  host.addEventListener("pointerdown", nodeGraphGlHitPointerDown, true);
  host.addEventListener("pointerup", nodeGraphGlHitPointerUp, true);
  host.addEventListener("contextmenu", nodeGraphGlHitContextMenu, true);
  nodeGraphGlHitState.installed = true;
}

/**
 * GB-5. Same four traces every time: zoom out 40→0.35, zoom in 0.35→40,
 * pan at 40×, pan at 0.35×. Restores the camera. Logs a table.
 * Run from the console on the patch you care about: nodeGraphGlGraphMeasureGb5()
 */
function nodeGraphGlGraphMeasureGb5() {
  const frames = 24;
  const traces = [
    { name: "zoom-out 40 to 0.35", from: 40, to: 0.35 },
    { name: "zoom-in 0.35 to 40", from: 0.35, to: 40 },
    { name: "pan at 40x", zoom: 40, pan: true },
    { name: "pan at 0.35x", zoom: 0.35, pan: true },
  ];
  const savedZoom = typeof nodeGraphZoom === "function" ? nodeGraphZoom() : 1;
  const savedPan = {
    x: Number(nodeGraphMvp?.pan?.x) || 0,
    y: Number(nodeGraphMvp?.pan?.y) || 0,
  };
  const rows = [];
  let traceIndex = 0;
  let step = 0;
  const write = (line) => {
    console.warn(line);
    try {
      if (window.SE && typeof window.SE.NOTE === "function") window.SE.NOTE(line);
      else if (window.SE && typeof window.SE.VM === "function") window.SE.VM(line);
    } catch (_error) {
      // The debug log is optional. The console line is the record.
    }
  };
  write("GB-5 started");
  const finish = () => {
    write("GB-5 done");
    try {
      if (typeof setNodeGraphZoom === "function") setNodeGraphZoom(savedZoom);
      if (nodeGraphMvp) nodeGraphMvp.pan = { x: savedPan.x, y: savedPan.y };
      if (typeof applyNodeGraphViewportCssLight === "function") {
        applyNodeGraphViewportCssLight({ zoom: true, pan: true });
      }
      if (typeof nodeGraphGlGraphPresent === "function") nodeGraphGlGraphPresent();
      if (typeof flushNodeGraphViewportOnPointerUp === "function") {
        flushNodeGraphViewportOnPointerUp();
      }
    } catch (error) {
      write(`GB-5 restore failed: ${error && error.message ? error.message : error}`);
    }
    return rows;
  };
  const tick = () => {
    try {
      if (traceIndex >= traces.length) {
        finish();
        return;
      }
      const trace = traces[traceIndex];
      const t0 = performance.now();
      if (trace.pan) {
        if (step === 0 && typeof setNodeGraphZoom === "function") setNodeGraphZoom(trace.zoom);
        const pan = nodeGraphMvp?.pan || { x: 0, y: 0 };
        if (nodeGraphMvp) {
          nodeGraphMvp.pan = { x: Number(pan.x) + 48, y: Number(pan.y) + 28 };
        }
        if (typeof markNodeGraphViewportGesture === "function") markNodeGraphViewportGesture("pan");
        if (typeof applyNodeGraphViewportCssLight === "function") {
          applyNodeGraphViewportCssLight({ zoom: false, pan: true, readouts: false });
        }
      } else if (typeof setNodeGraphZoom === "function") {
        const u = frames <= 1 ? 1 : step / (frames - 1);
        setNodeGraphZoom(trace.from + (trace.to - trace.from) * u);
      }
      const mid = performance.now();
      if (typeof nodeGraphGlGraphPresent === "function") nodeGraphGlGraphPresent();
      const total = performance.now() - t0;
      if (!trace.samples) trace.samples = [];
      trace.samples.push(total);
      trace.present = (trace.present || 0) + (performance.now() - mid);
      step += 1;
      if (step >= frames) {
        const samples = trace.samples;
        const sum = samples.reduce((acc, ms) => acc + ms, 0);
        const row = {
          trace: trace.name,
          frames: samples.length,
          totalMs: Math.round(sum),
          presentMs: Math.round(trace.present),
          maxFrameMs: Math.round(samples.reduce((acc, ms) => Math.max(acc, ms), 0)),
        };
        rows.push(row);
        write(`${row.trace}: total ${row.totalMs} ms, present ${row.presentMs} ms, max frame ${row.maxFrameMs} ms`);
        traceIndex += 1;
        step = 0;
      }
    } catch (error) {
      write(`GB-5 stopped: ${error && error.message ? error.message : error}`);
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return "GB-5 started. Each trace prints in the console and in the debug log.";
}
