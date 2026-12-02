function nodeGraphCrtRasterEnsureCanvas(face) {
  if (!face) return null;
  for (const leftover of face.querySelectorAll(":scope > .node-module-scope-local-fallback-canvas")) {
    leftover.remove();
  }
  let canvas = face.querySelector(":scope > .node-crt-raster-canvas");
  if (!canvas) {
    canvas = nodeGraphDisplayCanvasCreate("node-crt-raster-canvas");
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

function nodeGraphCrtRasterCircuitLive() {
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
 * This frame's CrtRaster Step options without the picture or the publish id. The face draw and the module's per-display
 * lanes (node-graph-display-lanes.js) both read it; clockHost keeps the module's clocks (the face, or one chain stage).
 */
function nodeGraphCrtRasterStepOptions(nodeId, clockHost) {
  // This frame's values: knob + MOD, limited only by the definitions (Pitch is a whole number of rows with a GPU limit).
  const p = nodeGraphPictureParams(nodeId, nodeGraphPictureParamKeys("crtRaster"));
  return {
    pitch: p.pitch,
    depth: p.depth,
    beam: p.beam,
  };
}

function drawNodeGraphCrtRasterFaceItem(_renderer, item) {
  const slot = item?.slot;
  const face = item?.screenElement || slot?.scopeElement;
  if (!slot || !face) return;
  const canvas = nodeGraphCrtRasterEnsureCanvas(face);
  if (!canvas) return;
  const ctx = typeof nodeGraphSharedGlPresentTarget === "function"
    ? nodeGraphSharedGlPresentTarget(canvas)
    : null;
  if (!ctx) return;
  if (face._crtRasterOwnsClock && item?.fromFaceLoop !== true && item?.force !== true) return;
  const nodeId = slot.nodeId;
  const picture = typeof nodeGraphPictureRead === "function"
    ? (nodeGraphPictureRead(nodeId, "rgba") || nodeGraphPictureRead(nodeId, "📺"))
    : null;
  if (typeof nodeGraphCrtRasterGlEnsure !== "function") {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  // Render at the size of the picture coming in (the whole screen for Viewport In), not the small face; the face shows it scaled down.
  const renderer = nodeGraphCrtRasterGlEnsure(canvas, picture?.width > 0 ? picture.width : canvas.width, picture?.height > 0 ? picture.height : canvas.height);
  if (!renderer) {
    nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  if (nodeGraphCrtRasterCircuitLive() && typeof nodeGraphCrtRasterGlStep === "function") {
    nodeGraphCrtRasterGlStep(canvas, { ...nodeGraphCrtRasterStepOptions(nodeId, face), nodeId, picture });
  }
  if (typeof nodeGraphCrtRasterGlPresent === "function") {
    nodeGraphCrtRasterGlPresent(canvas, ctx, canvas.width, canvas.height);
  }
  if (typeof nodeGraphModuleScopeMarkScreenLit === "function") {
    nodeGraphModuleScopeMarkScreenLit(face, 1);
  }
}

function wipeNodeGraphCrtRasterScreensToColdBoot(canvas) {
  if (canvas && typeof nodeGraphCrtRasterGlWipe === "function") nodeGraphCrtRasterGlWipe(canvas);
  if (canvas && typeof nodeGraphGlLinesFillBlack === "function") nodeGraphGlLinesFillBlack(canvas);
}

if (typeof nodeGraphModuleScopeCustomRenderers === "object" && nodeGraphModuleScopeCustomRenderers) {
  nodeGraphModuleScopeCustomRenderers.crtRasterFace = drawNodeGraphCrtRasterFaceItem;
}
if (typeof nodeGraphModuleScopeRegisterFaceWipe === "function") {
  nodeGraphModuleScopeRegisterFaceWipe("crtRasterFace", (canvas) => {
    wipeNodeGraphCrtRasterScreensToColdBoot(canvas);
  });
}
if (typeof nodeGraphDisplayLaneRegister === "function") {
  nodeGraphDisplayLaneRegister("crtRaster", { options: nodeGraphCrtRasterStepOptions, gl: "CrtRaster", key: "_crtRasterGl" });
}
