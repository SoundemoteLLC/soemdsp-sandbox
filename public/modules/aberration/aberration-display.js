function nodeGraphAberrationReadParam(nodeId, key, fallback) {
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

function nodeGraphAberrationEnsureCanvas(face) {
  if (!face) return null;
  for (const leftover of face.querySelectorAll(":scope > .node-module-scope-local-fallback-canvas")) {
    leftover.remove();
  }
  let canvas = face.querySelector(":scope > .node-aberration-canvas");
  if (!canvas) {
    canvas = nodeGraphDisplayCanvasCreate("node-aberration-canvas");
    canvas.setAttribute("aria-hidden", "true");
    face.appendChild(canvas);
  }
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

function nodeGraphAberrationCircuitLive() {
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
  return true;
}

function nodeGraphAberrationChannel(nodeId, key) {
  // Range scales the reach of the XY pads: 1 is the full ±12% of the face, below that it falls off with the square, so a subtle
  // fringe sits in the middle of the slider.
  const range = nodeGraphAberrationReadParam(nodeId, "range", 1);
  const reach = 0.12 * range * range;
  return {
    bright: nodeGraphAberrationReadParam(nodeId, key + "Bright", 1),
    x: nodeGraphAberrationReadParam(nodeId, key + "X", 0) * reach,
    y: nodeGraphAberrationReadParam(nodeId, key + "Y", 0) * reach,
    blur: nodeGraphAberrationReadParam(nodeId, key + "Blur", 0),
  };
}

/**
 * This frame's Aberration Step options without the picture or the publish id. The face draw and the module's per-display
 * lanes (node-graph-display-lanes.js) both read it; clockHost keeps the module's clocks (the face, or one chain stage).
 */
function nodeGraphAberrationStepOptions(nodeId, clockHost) {
  return {
    mode: nodeGraphAberrationReadParam(nodeId, "mode", 0) >= 0.5 ? 1 : 0,
    blend: nodeGraphAberrationReadParam(nodeId, "blend", 0) >= 0.5 ? 1 : 0,
    // Hue is in degrees; the shader turns by whole turns.
    hue: nodeGraphAberrationReadParam(nodeId, "hue", 0) / 360,
    ch1: nodeGraphAberrationChannel(nodeId, "ch1"),
    ch2: nodeGraphAberrationChannel(nodeId, "ch2"),
    ch3: nodeGraphAberrationChannel(nodeId, "ch3"),
  };
}

function drawNodeGraphAberrationFaceItem(_renderer, item) {
  const slot = item?.slot;
  const face = item?.screenElement || slot?.scopeElement;
  if (!slot || !face) return;
  const canvas = nodeGraphAberrationEnsureCanvas(face);
  if (!canvas) return;
  const ctx = typeof nodeGraphSharedGlPresentTarget === "function"
    ? nodeGraphSharedGlPresentTarget(canvas)
    : null;
  if (!ctx) return;
  if (face._aberrationOwnsClock && item?.fromFaceLoop !== true && item?.force !== true) {
    return;
  }
  const nodeId = slot.nodeId;
  const picture = typeof nodeGraphPictureRead === "function"
    ? (nodeGraphPictureRead(nodeId, "rgba") || nodeGraphPictureRead(nodeId, "📺"))
    : null;
  if (typeof nodeGraphAberrationGlEnsure !== "function") {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  // Render at the size of the picture coming in (the whole screen for Viewport In), not the small face; the face shows it scaled down.
  const renderer = nodeGraphAberrationGlEnsure(canvas, picture?.width > 0 ? picture.width : canvas.width, picture?.height > 0 ? picture.height : canvas.height);
  if (!renderer) {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  if (nodeGraphAberrationCircuitLive() && typeof nodeGraphAberrationGlStep === "function") {
    nodeGraphAberrationGlStep(canvas, { ...nodeGraphAberrationStepOptions(nodeId, face), nodeId, picture });
  }
  if (typeof nodeGraphAberrationGlPresent === "function") {
    nodeGraphAberrationGlPresent(canvas, ctx, canvas.width, canvas.height);
  }
  if (typeof nodeGraphModuleScopeMarkScreenLit === "function") {
    nodeGraphModuleScopeMarkScreenLit(face, 1);
  }
}

function wipeNodeGraphAberrationScreensToColdBoot(canvas) {
  if (canvas && typeof nodeGraphAberrationGlWipe === "function") {
    nodeGraphAberrationGlWipe(canvas);
  }
  if (canvas && typeof nodeGraphGlLinesFillBlack === "function") {
    nodeGraphGlLinesFillBlack(canvas);
  }
}

if (typeof nodeGraphModuleScopeCustomRenderers === "object" && nodeGraphModuleScopeCustomRenderers) {
  nodeGraphModuleScopeCustomRenderers.aberrationFace = drawNodeGraphAberrationFaceItem;
}
if (typeof nodeGraphModuleScopeRegisterFaceWipe === "function") {
  nodeGraphModuleScopeRegisterFaceWipe("aberrationFace", (canvas) => {
    wipeNodeGraphAberrationScreensToColdBoot(canvas);
  });
}
if (typeof nodeGraphDisplayLaneRegister === "function") {
  nodeGraphDisplayLaneRegister("aberration", { options: nodeGraphAberrationStepOptions, gl: "Aberration", key: "_aberrationGl" });
}
