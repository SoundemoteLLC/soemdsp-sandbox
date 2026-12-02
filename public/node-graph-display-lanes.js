// Display In / Display Out, one chain per display (docs/handoffs/ready/DISPLAY-IO-2.md).
//
// A lane is one display's private run of the Display chain (Display In -> effects -> Display Out). Its input is the display's
// own face texture (picture-device.js faceEnsure: the face box x devicePixelRatio, never the screen), flipped to picture
// orientation; each chain module then runs its own Ensure / Step on a lane-owned host at that size; the last stage's texture
// is what the display quad samples (gl-line-renderer drawImages through nodeGraphDisplayFxFor). Graph pan and zoom never reach
// a lane: every effect works in the display's own pixels, anchored to its top-left.
//
// Work list: the faces the plates passes report (nodeGraphScreenFxState.display.faces) plus the preview lane. A lane re-runs
// only when its face repainted (face entry.gen), its face texture changed, or the chain changed (any stage's options, the
// stage list, Include Picture Modules): a static display under a static chain costs nothing. Lanes of faces that are no longer
// drawn are freed. Modules register a lane adapter (nodeGraphDisplayLaneRegister); a chain through a module without one is
// not run and the displays stay raw, with a loud status ("not per-display yet: ...").
//
// Chain modules' own screens show the preview lane: Display In publishes the preview lane's input (the last selected display
// module's display, else the first plain display in patch order), so every chain module's face processes that display.

const NODE_GRAPH_DISPLAY_LANE_MEMORY_BUDGET = 768 * 1024 * 1024;

/** type -> adapter { options(nodeId, clockHost), gl | ensure/step/dispose, key, surface, output(host), animated }. */
const nodeGraphDisplayLaneAdapters = new Map();

const nodeGraphDisplayLaneState = {
  active: false,
  lanes: new Map(), // face key -> lane
  chainKey: "",
  stages: [],
  options: new Map(), // stage node id -> this frame's options (what every lane ran with)
  sigs: new Map(), // stage node id -> options signature
  clocks: new Map(), // stage node id -> clock host (module clocks advance once per frame, shared by every lane)
  epoch: 0,
  previewKey: "",
  status: "",
  presentKey: "",
  bytes: 0,
  // Probe counters (scripts/probe_display_lanes_perf.mjs, scripts/test_display_lanes_browser.mjs).
  stats: { frames: 0, laneRuns: 0, stageSteps: 0, ingests: 0, skipped: 0, freed: 0, lastMs: 0, totalMs: 0 },
};

/**
 * A module joins the per-display chain. adapter.options(nodeId, clockHost) returns this frame's Step options (no picture, no
 * publish id); clockHost carries the module's clocks. Either adapter.gl ("Subpixel" -> nodeGraphSubpixelGlEnsure / Step /
 * Dispose) with adapter.key (the renderer's host key, "_subpixelGl") or explicit ensure / step / dispose / output.
 * adapter.animated: its output changes with time alone (history: Video Delay, Video Feedback), so its lanes run every frame.
 */
function nodeGraphDisplayLaneRegister(type, adapter) {
  const key = String(type || "");
  if (!key || !adapter || typeof adapter.options !== "function") {
    throw new Error(`nodeGraphDisplayLaneRegister(${key}): options(nodeId, clockHost) is required`);
  }
  nodeGraphDisplayLaneAdapters.set(key, adapter);
}

function nodeGraphDisplayLaneFn(adapter, name) {
  if (typeof adapter?.[name] === "function") return adapter[name];
  if (!adapter?.gl) return null;
  const g = typeof globalThis !== "undefined" ? globalThis : window;
  const fn = g[`nodeGraph${adapter.gl}Gl${name[0].toUpperCase()}${name.slice(1)}`];
  return typeof fn === "function" ? fn : null;
}

/** The finished surface of one stage host: { texture, width, height } or null. */
function nodeGraphDisplayLaneOutput(adapter, host) {
  if (typeof adapter?.output === "function") return adapter.output(host);
  const renderer = host?.[adapter?.key];
  const surface = renderer?.alive === false ? null : renderer?.[adapter.surface || "shown"];
  if (!surface?.texture) return null;
  return { texture: surface.texture, width: renderer.width, height: renderer.height };
}

/**
 * The Display chain: the stages on the 📺 path Display In -> ... -> Display Out, upstream first.
 * inlets: Map("<id>\u0000rgba" -> [source ids]); typeOf: Map(id -> type); bypassed(id) -> bool; adapters: Map(type -> adapter);
 * labelOf(type) -> name for the status. A bypassed effect passes its picture through (as nodeGraphPictureRead does).
 * Returns { ok, stages: [{ id, type }], status }: status "" when ok or simply unfed (raw displays, nothing to report).
 */
function nodeGraphDisplayLaneResolveChain(inId, outId, inlets, typeOf, bypassed, adapters, labelOf) {
  const none = (status) => ({ ok: false, stages: [], status });
  if (!inId || !outId || !inlets) return none("");
  if (bypassed?.(inId)) return none("");
  const label = (type) => (typeof labelOf === "function" && labelOf(type)) || type;
  const walk = (id, seen, depth) => {
    const feeds = inlets.get(`${id}\u0000rgba`) || [];
    if (!feeds.length) return { fail: "" };
    if (depth > 64) return { fail: "cycle in Display chain" };
    let fail = null;
    for (const feed of feeds) {
      if (feed === inId) return { stages: [] };
      if (seen.has(feed)) {
        fail = fail ?? "cycle in Display chain";
        continue;
      }
      const next = new Set(seen);
      next.add(feed);
      const through = bypassed?.(feed) && inlets.has(`${feed}\u0000rgba`);
      const up = walk(feed, next, depth + 1);
      if (up.fail !== undefined) {
        fail = fail ?? up.fail;
        continue;
      }
      if (through) return up;
      const type = typeOf.get(feed) || "";
      if (!adapters.has(type)) return { fail: `not per-display yet: ${label(type)}` };
      return { stages: [...up.stages, { id: feed, type }] };
    }
    // "" = unfed somewhere, or fed by a picture source other than Display In: not a display chain, raw displays.
    return { fail: fail ?? "" };
  };
  const found = walk(outId, new Set([outId]), 0);
  if (found.fail !== undefined) return none(found.fail);
  return { ok: true, stages: found.stages, status: "" };
}

/** Lane dirty rule: its face repainted, its face texture was replaced, or the chain changed since its last run. */
function nodeGraphDisplayLaneNeedsRun(lane, entry, epoch) {
  return !lane.out || lane.src !== entry.texture || lane.seenGen !== entry.gen || lane.epoch !== epoch;
}

/**
 * Once per frame, per stage (not per lane): this frame's options and whether any stage's options changed. An animated stage
 * (history) counts as changed every frame. Forgets stages that left the chain.
 */
function nodeGraphDisplayLaneStageOptions(state, stages, adapters) {
  const options = new Map();
  let changed = false;
  const ids = new Set();
  for (const stage of stages) {
    ids.add(stage.id);
    const adapter = adapters.get(stage.type);
    let clock = state.clocks.get(stage.id);
    if (!clock) {
      clock = {};
      state.clocks.set(stage.id, clock);
    }
    const opts = adapter.options(stage.id, clock) || {};
    options.set(stage.id, opts);
    const sig = adapter.animated ? "" : JSON.stringify(opts);
    if (adapter.animated || state.sigs.get(stage.id) !== sig) changed = true;
    state.sigs.set(stage.id, sig);
  }
  for (const id of [...state.sigs.keys()]) if (!ids.has(id)) state.sigs.delete(id);
  for (const id of [...state.clocks.keys()]) if (!ids.has(id)) state.clocks.delete(id);
  return { options, changed };
}

/**
 * The preview lane (DISPLAY-IO-2 Decision 1): the last selected module's first included display; else the first included
 * non-picture display in patch order; else "". candidates: [{ key, nodeId, picture }] (included displays, draw order).
 */
function nodeGraphDisplayLanePreviewKey(lastId, candidates, patchOrder) {
  if (lastId) {
    const own = candidates.find((c) => c.nodeId === lastId);
    if (own) return own.key;
  }
  const plain = new Map();
  for (const c of candidates) if (!c.picture && !plain.has(c.nodeId)) plain.set(c.nodeId, c.key);
  for (const id of patchOrder) if (plain.has(id)) return plain.get(id);
  return "";
}

/** Free one lane: every stage host through its module's own dispose, then the input surface. */
function nodeGraphDisplayLaneFree(gl, lane) {
  for (const [, stage] of lane.stages) {
    const dispose = nodeGraphDisplayLaneFn(stage.adapter, "dispose");
    try { if (dispose) dispose(stage.host); } catch (_e) { /* context gone */ }
  }
  lane.stages.clear();
  if (gl && lane.input && !gl.isContextLost()) {
    gl.deleteFramebuffer(lane.input.fbo);
    gl.deleteTexture(lane.input.texture);
  }
  lane.input = null;
  lane.out = null;
}

/** Drop every lane (chain off, Display In / Out left the patch, or a new GL context: then nothing is deleted). */
function nodeGraphDisplayLanesReset(gl) {
  const L = nodeGraphDisplayLaneState;
  for (const lane of L.lanes.values()) {
    if (gl) nodeGraphDisplayLaneFree(gl, lane);
    else {
      lane.stages.clear();
      lane.input = null;
      lane.out = null;
    }
  }
  L.lanes.clear();
  L.bytes = 0;
  L.sigs.clear();
  L.clocks.clear();
  L.stages = [];
  L.chainKey = "";
  L.previewKey = "";
}

function nodeGraphDisplayLaneSetStatus(text) {
  const L = nodeGraphDisplayLaneState;
  if (L.status === text) return;
  L.status = text;
  if (text) console.warn(`[Display Out] ${text}`);
}

/** Display chain status for the probes: "" (ok or off) or the reason the displays are raw. */
function nodeGraphDisplayLaneStatus() {
  return nodeGraphDisplayLaneState.status;
}

/** The lane a display quad samples, or null (raw face). */
function nodeGraphDisplayLaneFor(key) {
  const L = nodeGraphDisplayLaneState;
  return L.active ? L.lanes.get(key) || null : null;
}

/** Copy the face texture (top-down) into the lane input (bottom-up, like every 📺 picture). */
function nodeGraphDisplayLaneIngest(kit, lane, entry) {
  const gl = kit.gl;
  lane.input = nodeGraphScreenFxSurface(gl, lane.w, lane.h, lane.input);
  gl.bindFramebuffer(gl.FRAMEBUFFER, lane.input.fbo);
  gl.viewport(0, 0, lane.w, lane.h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(kit.layer);
  gl.uniform1i(kit.layerTex, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, entry.texture);
  // Same size: nearest is an exact copy.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindVertexArray(kit.vao);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bindVertexArray(null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  nodeGraphDisplayLaneState.stats.ingests += 1;
}

/** Run one lane's chain. Returns true when it produced a new output. */
function nodeGraphDisplayLaneRun(kit, lane, entry, stages, options) {
  const L = nodeGraphDisplayLaneState;
  nodeGraphDisplayLaneIngest(kit, lane, entry);
  let picture = { texture: lane.input.texture, width: lane.w, height: lane.h };
  const gl = kit.gl;
  for (const stage of stages) {
    const adapter = nodeGraphDisplayLaneAdapters.get(stage.type);
    let s = lane.stages.get(stage.id);
    if (!s || s.adapter !== adapter) {
      if (s) {
        const dispose = nodeGraphDisplayLaneFn(s.adapter, "dispose");
        if (dispose) dispose(s.host);
      }
      s = { adapter, host: { displayLane: lane.key } };
      lane.stages.set(stage.id, s);
    }
    const ensure = nodeGraphDisplayLaneFn(adapter, "ensure");
    const step = nodeGraphDisplayLaneFn(adapter, "step");
    if (!ensure || !step || !ensure(s.host, lane.w, lane.h)) {
      lane.out = null;
      return false;
    }
    gl.bindVertexArray(null);
    step(s.host, { ...options.get(stage.id), nodeId: "", picture });
    const out = nodeGraphDisplayLaneOutput(adapter, s.host);
    if (!out?.texture) {
      lane.out = null;
      return false;
    }
    picture = out;
    L.stats.stageSteps += 1;
  }
  // Drop stage hosts of modules that left the chain.
  for (const [id, s] of lane.stages) {
    if (!stages.some((st) => st.id === id)) {
      const dispose = nodeGraphDisplayLaneFn(s.adapter, "dispose");
      if (dispose) dispose(s.host);
      lane.stages.delete(id);
    }
  }
  lane.out = picture.texture;
  lane.src = entry.texture;
  lane.seenGen = entry.gen;
  lane.epoch = L.epoch;
  lane.runs += 1;
  L.stats.laneRuns += 1;
  return true;
}

/** Rough GPU bytes of one lane: the input plus two RGBA8 surfaces per stage. */
function nodeGraphDisplayLaneBytes(w, h, stageCount) {
  return w * h * 4 * (1 + 2 * stageCount);
}

function nodeGraphDisplayLaneTypeLabel(type) {
  const labels = typeof nodeGraphNodeLabels === "object" && nodeGraphNodeLabels ? nodeGraphNodeLabels : null;
  const chromeless = typeof nodeGraphChromelessModuleRegistrations === "object" ? nodeGraphChromelessModuleRegistrations?.get?.(type) : null;
  return labels?.[type] || chromeless?.label || type;
}

/**
 * Screen-fx tick, once per frame: resolve the chain, run every visible dirty lane, free the lanes no longer drawn, publish the
 * preview lane on Display In, and replay the plates only when a lane produced something new or the chain switched.
 */
function nodeGraphDisplayLanesRun(kit, nodes) {
  const st = nodeGraphScreenFxState;
  const d = st.display;
  const L = nodeGraphDisplayLaneState;
  const t0 = typeof performance !== "undefined" ? performance.now() : 0;
  const gl = kit.gl;
  const input = nodes.displayIns[0];
  const output = nodes.displayOuts[0];
  let chain = null;
  if (d.on && input && output && typeof nodeGraphPictureEdges === "function") {
    const list = nodeGraphMvp?.patch?.nodes || [];
    const typeOf = new Map(list.map((n) => [String(n?.id || ""), String(n?.type || "")]));
    const bypassed = (id) => typeof nodeGraphNodeIsBypassed === "function" && nodeGraphNodeIsBypassed(id);
    chain = nodeGraphDisplayLaneResolveChain(String(input.id), String(output.id), nodeGraphPictureEdges().inlets, typeOf, bypassed,
      nodeGraphDisplayLaneAdapters, nodeGraphDisplayLaneTypeLabel);
  }
  nodeGraphDisplayLaneSetStatus(chain?.status || "");
  const include = input ? nodeGraphDisplayFxParam(input, "includePictureModules") !== 0 : true;
  if (!chain?.ok) {
    if (L.active || L.lanes.size) {
      nodeGraphDisplayLanesReset(gl);
      L.active = false;
    }
  } else {
    L.active = true;
    const chainKey = `${chain.stages.map((s) => `${s.type}:${s.id}`).join(">")}|${include ? 1 : 0}`;
    const staged = nodeGraphDisplayLaneStageOptions(L, chain.stages, nodeGraphDisplayLaneAdapters);
    if (chainKey !== L.chainKey || staged.changed) L.epoch += 1;
    L.chainKey = chainKey;
    L.stages = chain.stages;
    L.options = staged.options;
    // Work list: the faces drawn now (included ones), then the preview lane even when its display is scrolled off.
    const work = new Map();
    const candidates = [];
    for (const [entry, rec] of d.faces) {
      if (!entry?.texture || !entry.key || (rec.picture && !include)) continue;
      if (!work.has(entry.key)) {
        work.set(entry.key, entry);
        candidates.push({ key: entry.key, nodeId: rec.nodeId, picture: rec.picture });
      }
    }
    const lastId = typeof nodeGraphLastSelectedModuleId === "function" ? nodeGraphLastSelectedModuleId() : "";
    if (lastId && !candidates.some((c) => c.nodeId === lastId)) {
      // The last selected module's display is off the workspace: keep previewing it from its face texture.
      const kept = L.previewKey && L.previewKey.startsWith(`${lastId}#`) ? L.previewKey : "";
      const faceEl = kept ? null : document.querySelector(`[data-node="${CSS.escape(lastId)}"] .${typeof NODE_GRAPH_DISPLAY_FACE_CLASS === "string" ? NODE_GRAPH_DISPLAY_FACE_CLASS : "node-display-face"}`);
      const key = kept || (faceEl && typeof nodeGraphDisplayFaceKey === "function" ? nodeGraphDisplayFaceKey(faceEl) : "");
      const entry = key && typeof nodeGraphSharedGlFaceTexture === "function" ? nodeGraphSharedGlFaceTexture(key) : null;
      const picture = nodeGraphDisplayFxIsPicture(lastId);
      if (entry?.texture && !(picture && !include)) {
        work.set(entry.key, entry);
        candidates.push({ key: entry.key, nodeId: lastId, picture });
      }
    }
    const patchOrder = (nodeGraphMvp?.patch?.nodes || []).map((n) => String(n?.id || ""));
    L.previewKey = nodeGraphDisplayLanePreviewKey(lastId, candidates, patchOrder);
    // Free lanes no longer drawn.
    for (const [key, lane] of L.lanes) {
      if (!work.has(key)) {
        nodeGraphDisplayLaneFree(gl, lane);
        L.lanes.delete(key);
        L.stats.freed += 1;
      }
    }
    // Run the dirty ones, preview first, inside the memory budget (over budget is loud, never silent).
    const order = [...work.keys()];
    if (L.previewKey) {
      order.splice(order.indexOf(L.previewKey), 1);
      order.unshift(L.previewKey);
    }
    let bytes = 0;
    let overBudget = 0;
    let ran = 0;
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    for (const key of order) {
      const entry = work.get(key);
      const need = nodeGraphDisplayLaneBytes(entry.w, entry.h, chain.stages.length);
      if (bytes + need > NODE_GRAPH_DISPLAY_LANE_MEMORY_BUDGET) {
        overBudget += 1;
        const lane = L.lanes.get(key);
        if (lane) {
          nodeGraphDisplayLaneFree(gl, lane);
          L.lanes.delete(key);
        }
        continue;
      }
      bytes += need;
      let lane = L.lanes.get(key);
      if (lane && (lane.w !== entry.w || lane.h !== entry.h)) {
        nodeGraphDisplayLaneFree(gl, lane);
        lane = null;
      }
      if (!lane) {
        lane = { key, w: entry.w, h: entry.h, src: null, seenGen: -1, epoch: -1, input: null, stages: new Map(), out: null, runs: 0 };
        L.lanes.set(key, lane);
      }
      if (!nodeGraphDisplayLaneNeedsRun(lane, entry, L.epoch)) {
        L.stats.skipped += 1;
        continue;
      }
      if (nodeGraphDisplayLaneRun(kit, lane, entry, chain.stages, staged.options)) ran += 1;
    }
    L.bytes = bytes;
    if (overBudget) nodeGraphDisplayLaneSetStatus(`Display chain: ${overBudget} displays not processed, memory`);
    // Display In's 📺 out: the preview lane's input, so every chain module's own screen shows that display.
    const preview = L.previewKey ? L.lanes.get(L.previewKey) : null;
    if (preview?.input && typeof nodeGraphPicturePublish === "function") {
      nodeGraphPicturePublish(String(input.id), preview.input.texture, preview.w, preview.h, { byReference: true });
    }
    if (ran && typeof nodeGraphGlGraphPresentDisplaysSoon === "function") nodeGraphGlGraphPresentDisplaysSoon();
  }
  // The quads switch between raw and lane output: replay the plates once.
  const presentKey = `${L.active ? 1 : 0}${st.peek ? 1 : 0}${include ? 1 : 0}${L.chainKey}`;
  if (presentKey !== L.presentKey) {
    L.presentKey = presentKey;
    if (typeof nodeGraphGlGraphPresentDisplaysSoon === "function") nodeGraphGlGraphPresentDisplaysSoon();
  }
  const ms = (typeof performance !== "undefined" ? performance.now() : 0) - t0;
  L.stats.frames += 1;
  L.stats.lastMs = ms;
  L.stats.totalMs += ms;
}

/** Probe only (scripts/test_display_io_lanes_browser.mjs): summary of a lane's input or output pixels (bottom-up rows). */
function nodeGraphDisplayLanePixels(key, which = "out") {
  const lane = nodeGraphDisplayLaneState.lanes.get(key);
  const gl = typeof nodeGraphPictureDevice === "function" ? nodeGraphPictureDevice()?.gl : null;
  const texture = which === "input" ? lane?.input?.texture : lane?.out;
  if (!gl || !texture) return null;
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  const data = new Uint8Array(lane.w * lane.h * 4);
  gl.readPixels(0, 0, lane.w, lane.h, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fbo);
  return { w: lane.w, h: lane.h, data };
}

if (typeof module === "object" && module?.exports) {
  module.exports = {
    nodeGraphDisplayLaneAdapters,
    nodeGraphDisplayLaneState,
    nodeGraphDisplayLaneRegister,
    nodeGraphDisplayLaneResolveChain,
    nodeGraphDisplayLaneNeedsRun,
    nodeGraphDisplayLaneStageOptions,
    nodeGraphDisplayLanePreviewKey,
    nodeGraphDisplayLaneFree,
    nodeGraphDisplayLanesReset,
    nodeGraphDisplayLaneOutput,
  };
}
