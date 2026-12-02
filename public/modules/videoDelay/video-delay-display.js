const NODE_GRAPH_VIDEO_DELAY_PERIODS = Object.freeze([1, 2, 3, 4, 8]);

function nodeGraphVideoDelayPeriod(nodeId) {
  const idx = Math.round(nodeGraphVideoDelayReadParam(nodeId, "frames", 0));
  const i = Math.max(0, Math.min(NODE_GRAPH_VIDEO_DELAY_PERIODS.length - 1, idx));
  return NODE_GRAPH_VIDEO_DELAY_PERIODS[i] || 1;
}

function nodeGraphVideoDelayReadParam(nodeId, key, fallback) {
  // Knob + this frame's MOD cables, bounded by the parameter definition (node-graph-picture-params.js).
  if (typeof nodeGraphPictureParam === "function") {
    const m = nodeGraphPictureParam(nodeId, key);
    if (Number.isFinite(m)) return m;
  }
  if (typeof nodeGraphReadNodeNumber === "function") {
    const n = nodeGraphReadNodeNumber(nodeId, key);
    if (Number.isFinite(n)) return n;
  }
  const node = typeof nodeGraphPatchNode === "function" ? nodeGraphPatchNode(nodeId) : null;
  const raw = Number(node?.params?.[key]);
  return Number.isFinite(raw) ? raw : fallback;
}

function nodeGraphVideoDelayEnsureCanvas(face, pixelRatio) {
  if (!face) return null;
  for (const leftover of face.querySelectorAll(":scope > .node-module-scope-local-fallback-canvas")) {
    leftover.remove();
  }
  let canvas = face.querySelector(":scope > .node-video-delay-canvas");
  if (!canvas) {
    canvas = nodeGraphDisplayCanvasCreate("node-video-delay-canvas");
    canvas.setAttribute("aria-hidden", "true");
    face.appendChild(canvas);
  }
  // Shared sizing (layout css x dpr, never zoom); backing stays >= 8 px.
  if (typeof nodeGraphDisplayCanvasSize === "function") {
    const m = nodeGraphDisplayCanvasSize(face, canvas);
    if (m && (m.width < 8 || m.height < 8) && typeof nodeGraphDisplayCanvasSizeCss === "function") {
      nodeGraphDisplayCanvasSizeCss(canvas, Math.max(8, m.width) / m.pixelRatio, Math.max(8, m.height) / m.pixelRatio, 1);
    }
  }
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.zIndex = "5";
  canvas.style.display = "block";
  canvas.style.pointerEvents = "none";
  return canvas;
}

function nodeGraphVideoDelayCircuitLive() {
  // While Viewport In / Out are in the patch the circuit view is the picture being worked on, so a screen effect keeps working with the
  // engine stopped (it would otherwise sit on a wiped black frame and the screen would go black).
  if (typeof nodeGraphScreenFxState === "object" && nodeGraphScreenFxState?.active) return true;
  try {
    if (typeof nodeGraphModuleScopeEnginePaused === "function" && nodeGraphModuleScopeEnginePaused()) {
      return false;
    }
  } catch (_e) { /* fall through */ }
  try {
    if (typeof scopePaintIsFrozen === "function" && scopePaintIsFrozen()) {
      return false;
    }
  } catch (_e) { /* fall through */ }
  try {
    if (typeof nodeGraphModuleScopePhosphorFrozen === "function" && nodeGraphModuleScopePhosphorFrozen()) {
      return false;
    }
  } catch (_e) { /* fall through */ }
  return true;
}

/**
 * This frame's Video Delay Step options without the picture or the publish id, and run: whether this frame takes a step (the
 * Frames period counts on clockHost). The face draw and the Display chain lanes (node-graph-display-lanes.js) both read it.
 */
function nodeGraphVideoDelayStepOptions(nodeId, clockHost) {
  const period = nodeGraphVideoDelayPeriod(nodeId);
  if (clockHost._videoDelayPeriod !== period) {
    clockHost._videoDelayPeriod = period;
    clockHost._videoDelayFrameAcc = period;
  }
  clockHost._videoDelayFrameAcc = (Number(clockHost._videoDelayFrameAcc) || 0) + 1;
  const run = clockHost._videoDelayFrameAcc >= period;
  if (run) clockHost._videoDelayFrameAcc = 0;
  // Bounds come from the parameter definitions (the reader folds MOD cables and clips to them).
  return {
    run,
    decay: nodeGraphVideoDelayReadParam(nodeId, "decay", 0.94),
    mix: nodeGraphVideoDelayReadParam(nodeId, "mix", 0.7),
    zoom: nodeGraphVideoDelayReadParam(nodeId, "zoom", 0.12),
    twist: nodeGraphVideoDelayReadParam(nodeId, "twist", 0),
    panX: Math.max(-1, Math.min(1, nodeGraphVideoDelayReadParam(nodeId, "panX", 0) + 0.55 * nodeGraphVideoGraphAudioLatest(nodeId, "X"))),
    panY: Math.max(-1, Math.min(1, nodeGraphVideoDelayReadParam(nodeId, "panY", 0) + 0.55 * nodeGraphVideoGraphAudioLatest(nodeId, "Y"))),
  };
}

function drawNodeGraphVideoDelayFaceItem(_renderer, item, pixelRatio) {
  const slot = item?.slot;
  const face = item?.screenElement || slot?.scopeElement;
  if (!slot || !face) return;
  const canvas = nodeGraphVideoDelayEnsureCanvas(face, pixelRatio);
  if (!canvas) return;
  // 2D present surface for the shared-GL blit (display-canvas.js); no 2D drawing here.
  const ctx = typeof nodeGraphSharedGlPresentTarget === "function" ? nodeGraphSharedGlPresentTarget(canvas) : null;
  if (!ctx) return;
  if (face._videoDelayOwnsClock && item?.fromFaceLoop !== true && item?.force !== true) {
    return;
  }
  const nodeId = slot.nodeId;
  const picture = typeof nodeGraphPictureRead === "function"
    ? (nodeGraphPictureRead(nodeId, "rgba") || nodeGraphPictureRead(nodeId, "📺"))
    : null;
  const frozen = !nodeGraphVideoDelayCircuitLive();
  const host = canvas;
  if (typeof nodeGraphVideoDelayGlEnsure !== "function") {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  // Render at the size of the picture coming in (the whole screen for Viewport In), not the small face; the face shows it scaled down.
  const renderer = nodeGraphVideoDelayGlEnsure(host, picture?.width > 0 ? picture.width : canvas.width, picture?.height > 0 ? picture.height : canvas.height);
  if (!renderer) {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  if (!frozen && typeof nodeGraphVideoDelayGlStep === "function") {
    const opts = nodeGraphVideoDelayStepOptions(nodeId, canvas);
    if (opts.run) nodeGraphVideoDelayGlStep(host, { ...opts, nodeId, picture });
  }
  if (typeof nodeGraphVideoDelayGlPresent === "function") {
    nodeGraphVideoDelayGlPresent(host, ctx, canvas.width, canvas.height);
  }
  if (typeof nodeGraphModuleScopeMarkScreenLit === "function") {
    nodeGraphModuleScopeMarkScreenLit(face, 1);
  }
}

function wipeNodeGraphVideoDelayScreensToColdBoot(canvas) {
  const host = canvas || null;
  if (canvas) {
    canvas._videoDelayFrameAcc = 0;
    canvas._videoDelayPeriod = 0;
  }
  if (host && typeof nodeGraphVideoDelayGlWipe === "function") {
    nodeGraphVideoDelayGlWipe(host);
  }
  if (canvas && typeof nodeGraphGlLinesFillBlack === "function") {
    nodeGraphGlLinesFillBlack(canvas);
  }
}

if (typeof nodeGraphModuleScopeCustomRenderers === "object" && nodeGraphModuleScopeCustomRenderers) {
  nodeGraphModuleScopeCustomRenderers.videoDelayFace = drawNodeGraphVideoDelayFaceItem;
}
if (typeof nodeGraphModuleScopeRegisterFaceWipe === "function") {
  nodeGraphModuleScopeRegisterFaceWipe("videoDelayFace", (canvas) => {
    wipeNodeGraphVideoDelayScreensToColdBoot(canvas);
  });
}
// Display chain: each display keeps its own delay history (a lane-owned ping-pong pair); steps every Frames period.
if (typeof nodeGraphDisplayLaneRegister === "function") {
  nodeGraphDisplayLaneRegister("videoDelay", {
    options: nodeGraphVideoDelayStepOptions,
    gl: "VideoDelay",
    key: "_videoDelayGl",
    surface: "read",
    animated: true,
    step: (host, o) => (o.run ? nodeGraphVideoDelayGlStep(host, o) : true),
  });
}
