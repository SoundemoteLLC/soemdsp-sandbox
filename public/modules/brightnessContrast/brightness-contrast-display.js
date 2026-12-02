function nodeGraphBrightnessContrastReadParam(nodeId, key, fallback) {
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

function nodeGraphBrightnessContrastEnsureCanvas(face) {
  if (!face) return null;
  for (const leftover of face.querySelectorAll(":scope > .node-module-scope-local-fallback-canvas")) {
    leftover.remove();
  }
  let canvas = face.querySelector(":scope > .node-brightness-contrast-canvas");
  if (!canvas) {
    canvas = nodeGraphDisplayCanvasCreate("node-brightness-contrast-canvas");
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

function nodeGraphBrightnessContrastCircuitLive() {
  // While Viewport In / Out are in the patch the circuit view is the picture being worked on, so a screen effect keeps working with the
  // engine stopped (it would otherwise sit on a wiped black frame and the screen would go black).
  if (typeof nodeGraphScreenFxState === "object" && nodeGraphScreenFxState?.active) return true;
  try {
    if (typeof nodeGraphModuleScopeEnginePaused === "function" && nodeGraphModuleScopeEnginePaused()) return false;
  } catch (_e) { /* fall through */ }
  try {
    if (typeof scopePaintIsFrozen === "function" && scopePaintIsFrozen()) return false;
  } catch (_e) { /* fall through */ }
  return true;
}

/**
 * This frame's BrightnessContrast Step options without the picture or the publish id. The face draw and the module's per-display
 * lanes (node-graph-display-lanes.js) both read it; clockHost keeps the module's clocks (the face, or one chain stage).
 */
function nodeGraphBrightnessContrastStepOptions(nodeId, clockHost) {
  // Bounds come from the parameter definitions (the reader folds MOD cables and clips to them).
  return {
    space: nodeGraphBrightnessContrastReadParam(nodeId, "space", 0),
    exposure: nodeGraphBrightnessContrastReadParam(nodeId, "exposure", 0),
    contrast: nodeGraphBrightnessContrastReadParam(nodeId, "contrast", 0),
    pivot: nodeGraphBrightnessContrastReadParam(nodeId, "pivot", 0.5),
  };
}

function drawNodeGraphBrightnessContrastFaceItem(_renderer, item) {
  const slot = item?.slot;
  const face = item?.screenElement || slot?.scopeElement;
  if (!slot || !face) return;
  const canvas = nodeGraphBrightnessContrastEnsureCanvas(face);
  if (!canvas) return;
  const ctx = typeof nodeGraphSharedGlPresentTarget === "function"
    ? nodeGraphSharedGlPresentTarget(canvas)
    : null;
  if (!ctx) return;
  if (face._brightnessContrastOwnsClock && item?.fromFaceLoop !== true && item?.force !== true) return;
  const nodeId = slot.nodeId;
  const picture = typeof nodeGraphPictureRead === "function"
    ? (nodeGraphPictureRead(nodeId, "rgba") || nodeGraphPictureRead(nodeId, "\uD83D\uDCFA"))
    : null;
  if (typeof nodeGraphBrightnessContrastGlEnsure !== "function") {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  // Render at the size of the picture coming in (the whole screen for Viewport In), not the small face; the face shows it scaled down.
  const renderer = nodeGraphBrightnessContrastGlEnsure(canvas, picture?.width > 0 ? picture.width : canvas.width, picture?.height > 0 ? picture.height : canvas.height);
  if (!renderer) {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  if (nodeGraphBrightnessContrastCircuitLive() && typeof nodeGraphBrightnessContrastGlStep === "function") {
    nodeGraphBrightnessContrastGlStep(canvas, { ...nodeGraphBrightnessContrastStepOptions(nodeId, face), nodeId, picture });
  }
  if (typeof nodeGraphBrightnessContrastGlPresent === "function") {
    nodeGraphBrightnessContrastGlPresent(canvas, ctx, canvas.width, canvas.height);
  }
  if (typeof nodeGraphModuleScopeMarkScreenLit === "function") {
    nodeGraphModuleScopeMarkScreenLit(face, 1);
  }
}

function wipeNodeGraphBrightnessContrastScreensToColdBoot(canvas) {
  if (canvas && typeof nodeGraphBrightnessContrastGlWipe === "function") nodeGraphBrightnessContrastGlWipe(canvas);
  if (canvas && typeof nodeGraphGlLinesFillBlack === "function") nodeGraphGlLinesFillBlack(canvas);
}

if (typeof nodeGraphModuleScopeCustomRenderers === "object" && nodeGraphModuleScopeCustomRenderers) {
  nodeGraphModuleScopeCustomRenderers.brightnessContrastFace = drawNodeGraphBrightnessContrastFaceItem;
}
if (typeof nodeGraphModuleScopeRegisterFaceWipe === "function") {
  nodeGraphModuleScopeRegisterFaceWipe("brightnessContrastFace", (canvas) => {
    wipeNodeGraphBrightnessContrastScreensToColdBoot(canvas);
  });
}
if (typeof nodeGraphDisplayLaneRegister === "function") {
  nodeGraphDisplayLaneRegister("brightnessContrast", { options: nodeGraphBrightnessContrastStepOptions, gl: "BrightnessContrast", key: "_brightnessContrastGl" });
}
