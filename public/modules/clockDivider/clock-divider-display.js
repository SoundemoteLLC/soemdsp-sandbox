// Clock Divider face: Step Dots (one dot per Clock edge in a division,
// wrapped into rows of at most 16) or Digital Readout (DSEG "count | division").
// The engine's own count (__Count, edges since the last fire, from
// trigger_divider.cpp) drives both styles. In Step Dots, the newest counted
// dot is the Tick dot and the last dot is the fire step; while Gate is high
// (duty-cycle high time) every dot shows Fire. In Digital Readout the same
// count sits left of Division, and the digits use Fire while Gate is high.
// Display Settings `clockDividerFace`: displayStyle in the title slot
// (Digital Readout / Step Dots); Background, Ring (line), Count (dot),
// Tick (start), Fire (blink) HBS; Line thickness (rings), Line blur
// (Expo skirt, 0–8 CSS px). Ring / Tick / line fields apply to Step Dots.
// GPU only, drawn with the shared antialiased line drawer (gl-line-renderer).

const NODE_GRAPH_CLOCK_DIVIDER_FACE_STYLE_DIGITAL = "digital";
const NODE_GRAPH_CLOCK_DIVIDER_FACE_STYLE_STEP_DOTS = "stepDots";

const nodeGraphClockDividerFaceDisplaySettingsDefaults = Object.freeze({
  displayStyle: NODE_GRAPH_CLOCK_DIVIDER_FACE_STYLE_STEP_DOTS,
  backgroundHue: 205.714,
  backgroundBrightness: 0.009,
  backgroundSaturation: 0.59,
  lineHue: 187.5,
  lineBrightness: 0.3,
  lineSaturation: 0.8,
  lineThickness: 1.5,
  dotHue: 187.5,
  dotBrightness: 0.62,
  dotSaturation: 0.99,
  startHue: 0,
  startBrightness: 1,
  startSaturation: 0,
  blinkHue: 49,
  blinkBrightness: 0.61,
  blinkSaturation: 0.97,
});
/** HBS lamps the RoundShape model does not carry (it owns background / line / dot). */
const NODE_GRAPH_CLOCK_DIVIDER_FACE_EXTRA_LAMPS = Object.freeze(["start", "blink"]);
const NODE_GRAPH_CLOCK_DIVIDER_FACE_MAX_COLS = 16;
const NODE_GRAPH_CLOCK_DIVIDER_LED_FONT = "\"DSEG7 Classic\", Consolas, monospace";
// DSEG 7-seg ink sits high in the em. GL `baseline: "middle"` uses TEXT_ASCENT
// 0.8 and leaves the digits above the bar. Alphabetic + measured ink box.
const NODE_GRAPH_CLOCK_DIVIDER_LED_INK_OF_EM = 0.80;
let nodeGraphClockDividerLedInkCache = null;

function nodeGraphClockDividerFaceNormalizeStyle(value) {
  return String(value || "") === NODE_GRAPH_CLOCK_DIVIDER_FACE_STYLE_DIGITAL
    ? NODE_GRAPH_CLOCK_DIVIDER_FACE_STYLE_DIGITAL
    : NODE_GRAPH_CLOCK_DIVIDER_FACE_STYLE_STEP_DOTS;
}

function normalizeNodeGraphClockDividerFaceSettings(settings = {}) {
  const source = settings && typeof settings === "object" ? settings : {};
  const d = nodeGraphClockDividerFaceDisplaySettingsDefaults;
  const merged = { ...d, ...source };
  const out = { ...normalizeNodeGraphRoundShapeFaceSettings(merged) };
  out.displayStyle = nodeGraphClockDividerFaceNormalizeStyle(merged.displayStyle);
  const unit = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
  };
  for (const id of NODE_GRAPH_CLOCK_DIVIDER_FACE_EXTRA_LAMPS) {
    const raw = Number(merged[`${id}Hue`]);
    const hue = Number.isFinite(raw) ? ((raw % 360) + 360) % 360 : d[`${id}Hue`];
    const bright = unit(merged[`${id}Brightness`], d[`${id}Brightness`]);
    const sat = unit(merged[`${id}Saturation`], d[`${id}Saturation`]);
    out[`${id}Hue`] = hue;
    out[`${id}Brightness`] = bright;
    out[`${id}Saturation`] = sat;
    out[`${id}Paint`] = nodeGraphHueBrightnessCss(hue, bright, 1, sat);
  }
  return out;
}

function nodeGraphClockDividerFaceSettingsForNode(node) {
  return normalizeNodeGraphClockDividerFaceSettings(node?.traceDisplaySettings);
}

function applyNodeGraphClockDividerDisplaySettingsToFace(node) {
  if (!node?.id) return;
  const el = document.querySelector?.(`.node-clock-divider-face[data-node="${CSS.escape(String(node.id))}"]`);
  if (!el) return;
  el._clockDividerForceDraw = true;
  drawNodeGraphClockDividerFace(el);
}

/** Division as the engine rounds it (clamp_division_steps: 1..64). */
function nodeGraphClockDividerFaceDivision(node) {
  const live = typeof nodeGraphSinCosLiveParam === "function" ? nodeGraphSinCosLiveParam(node, "division", 2) : node?.params?.division;
  const n = Math.floor(Number(live) + 0.5);
  return Number.isFinite(n) ? Math.max(1, Math.min(64, n)) : 2;
}

/**
 * Engine state while playing: { count, gate } from the published last samples,
 * or null when the engine is not running. count is wrapped into the division
 * the same way the next edge would wrap it.
 */
function nodeGraphClockDividerFaceEngineState(nodeId, division) {
  const ctx = nodeGraphMvp?.live?.context;
  if (!ctx || ctx.state !== "running" || typeof nodeGraphModuleScopeLatestOutputValue !== "function") return null;
  const count = Number(nodeGraphModuleScopeLatestOutputValue(nodeId, "__Count", Number.NaN));
  if (!Number.isFinite(count)) return null;
  const gate = Number(nodeGraphModuleScopeLatestOutputValue(nodeId, "Gate", 0));
  return { count: Math.max(0, Math.round(count)) % division, gate: Number.isFinite(gate) && gate > 0 };
}

function nodeGraphClockDividerLedInk(px, family) {
  const key = `${family}|${px}`;
  const hit = nodeGraphClockDividerLedInkCache;
  if (hit && hit.key === key) return hit;
  let ascent = px * NODE_GRAPH_CLOCK_DIVIDER_LED_INK_OF_EM;
  let descent = 0;
  try {
    const baked = typeof nodeGraphDisplayCanvasBakeGlyphAtlas === "function"
      ? nodeGraphDisplayCanvasBakeGlyphAtlas({
        glyphs: ["8"], cols: 1, cellW: 1, cellH: 1, fontPx: px, family, weight: 400,
        transparent: true, metrics: true, skipDraw: true,
      })
      : null;
    const m = baked?.glyphMetrics?.[0];
    const a = Number(m?.ascent);
    const d = Number(m?.descent);
    if (Number.isFinite(a) && Number.isFinite(d) && a + d > 1) {
      ascent = a;
      descent = d;
    }
  } catch (_e) { /* headless smoke */ }
  nodeGraphClockDividerLedInkCache = { key, ascent, descent, height: ascent + descent };
  return nodeGraphClockDividerLedInkCache;
}

/**
 * Dot grid in face px: centers for `division` dots in rows of <= 16, centred.
 * A partial last row sits centred under the full rows, same spacing.
 */
function nodeGraphClockDividerFaceGeometry(w, h, division, stroke, smoothing = 0) {
  const cols = Math.min(division, NODE_GRAPH_CLOCK_DIVIDER_FACE_MAX_COLS);
  const rows = Math.ceil(division / cols);
  const pad = Math.max(5, Math.min(w, h) * 0.06) + stroke * 0.5 + Math.max(0, smoothing);
  const cell = Math.min(Math.max(1, w - pad * 2) / cols, Math.max(1, h - pad * 2) / rows);
  const r = Math.max(1, cell * 0.36);
  const x0 = (w - cell * cols) * 0.5;
  const y0 = (h - cell * rows) * 0.5;
  const dots = [];
  const lastRow = rows - 1;
  const lastShift = (cols * rows - division) * cell * 0.5;
  for (let i = 0; i < division; i += 1) {
    const row = Math.floor(i / cols);
    const x = x0 + cell * ((i % cols) + 0.5) + (row === lastRow ? lastShift : 0);
    dots.push([x, y0 + cell * (row + 0.5)]);
  }
  return { dots, r };
}

function drawNodeGraphClockDividerStepDots(batch, w, h, look, state, count, division, rgba) {
  const smoothing = typeof nodeGraphLineSmoothingPx === "function"
    ? nodeGraphLineSmoothingPx(look, 1)
    : Math.max(0, Number(look.lineSmoothing) || 1);
  const stroke = look.lineThickness;
  const g = nodeGraphClockDividerFaceGeometry(w, h, division, stroke, smoothing);
  const bg = rgba(look.backgroundPaint);
  const ring = rgba(look.strokePaint);
  const lit = rgba(look.dotPaint);
  const tick = rgba(look.startPaint);
  const fire = rgba(look.blinkPaint);
  // Dot i lights once i + 1 edges are counted; the newest is the Tick dot.
  // The last dot is the fire step (the count is back at 0 then).
  g.dots.forEach(([x, y], i) => {
    if (state?.gate) {
      nodeGraphGlLinesDot(batch, x, y, g.r, smoothing, fire);
    } else if (i < count) {
      nodeGraphGlLinesDot(batch, x, y, g.r, smoothing, i === count - 1 ? tick : lit);
    } else if (stroke > 0) {
      // Line thickness 0 = no ring outline on unlit dots.
      nodeGraphGlLinesDot(batch, x, y, g.r, smoothing, ring);
      const inner = g.r - stroke;
      if (inner > 0.5) nodeGraphGlLinesDot(batch, x, y, inner, smoothing, bg);
    }
  });
}

function drawNodeGraphClockDividerDigitalReadout(batch, w, h, look, state, count, division, rgba) {
  const digit = rgba(state?.gate ? look.blinkPaint : look.dotPaint);
  const left = String(count);
  const right = String(division);
  const family = NODE_GRAPH_CLOCK_DIVIDER_LED_FONT;
  const measure = (t, px) => (typeof nodeGraphGlLinesMeasureText === "function"
    ? nodeGraphGlLinesMeasureText(t, px, family, 400)
    : px * 0.7 * String(t).length);
  const pad = Math.max(6, Math.min(w, h) * 0.08);
  const barW = Math.max(2, Math.min(w, h) * 0.03);
  const gap = Math.max(6, w * 0.04);
  const eights = (n) => "8".repeat(Math.max(1, n));
  const leftCells = Math.max(left.length, right.length);
  const rightCells = right.length;
  let px = Math.max(10, h - pad * 2);
  const fit = (size) => measure(eights(leftCells), size) + gap + barW + gap + measure(eights(rightCells), size);
  while (px > 8 && fit(px) > w - pad * 2) px -= 1;
  const total = fit(px);
  let x = (w - total) * 0.5;
  const y = h * 0.5;
  const ink = nodeGraphClockDividerLedInk(px, family);
  const textY = y + (ink.ascent - ink.descent) * 0.5;
  const barH = Math.max(2, ink.height * 0.92);
  const leftSlot = measure(eights(leftCells), px);
  nodeGraphGlLinesText(batch, left, x + leftSlot, textY, {
    px, family, weight: 400, rgba: digit, align: "right", baseline: "alphabetic",
  });
  x += leftSlot + gap;
  nodeGraphGlLinesRect(batch, x, y - barH * 0.5, barW, barH, digit);
  x += barW + gap;
  nodeGraphGlLinesText(batch, right, x, textY, {
    px, family, weight: 400, rgba: digit, align: "left", baseline: "alphabetic",
  });
}

function drawNodeGraphClockDividerFace(section) {
  const node = typeof nodeGraphPatchNode === "function" ? nodeGraphPatchNode(section?.dataset?.node || "") : null;
  const canvas = section?.querySelector?.(".node-display-face");
  if (!node || !canvas || typeof nodeGraphCycleLineGlMetrics !== "function") return;
  const metrics = nodeGraphCycleLineGlMetrics(section, canvas, 1);
  if (!metrics) return;
  const { cssWidth: w, cssHeight: h, pixelRatio } = metrics;
  const division = nodeGraphClockDividerFaceDivision(node);
  const state = nodeGraphClockDividerFaceEngineState(section.dataset.node, division);
  const count = state ? state.count : 0;
  const look = nodeGraphClockDividerFaceSettingsForNode(node);
  const rgba = (css) => nodeGraphGlGraphParseCssColor(css, [1, 1, 1, 1]);
  const bg = rgba(look.backgroundPaint);
  const batch = nodeGraphGlLinesBegin(canvas, bg, { scale: pixelRatio });
  if (!batch) {
    nodeGraphDisplayGlFailed(canvas, "clock divider face: no shared GL device");
    return;
  }
  if (look.displayStyle === NODE_GRAPH_CLOCK_DIVIDER_FACE_STYLE_DIGITAL) {
    drawNodeGraphClockDividerDigitalReadout(batch, w, h, look, state, count, division, rgba);
  } else {
    drawNodeGraphClockDividerStepDots(batch, w, h, look, state, count, division, rgba);
  }
  if (!nodeGraphGlLinesEnd(batch, "alpha")) nodeGraphDisplayGlFailed(canvas, "clock divider face: GL present failed");
}

function createNodeGraphClockDividerFace(nodeId, type = "clockDivider") {
  const id = nodeId && typeof nodeId === "object" ? String(nodeId.dataset?.node || nodeId.id || "") : String(nodeId || "");
  const section = document.createElement("section");
  section.className = "node-filter-curve-display node-clock-divider-face node-module-face";
  section.dataset.node = id;
  section.dataset.nodeType = String(type || "clockDivider");
  section.dataset.parameterVisual = "true";
  section.append(nodeGraphDisplayCanvasCreate("node-filter-curve-canvas node-clock-divider-canvas"));
  nodeGraphInstallDrawingFacePump(section, {
    clockKey: (el) => `clockDivider:${el.dataset?.node || ""}`,
    forceKey: "_clockDividerForceDraw",
    rafKey: "_clockDividerRaf",
    paint: drawNodeGraphClockDividerFace,
    onResize: (el) => { if (typeof syncFaceMetrics === "function") syncFaceMetrics(el); },
    paintOnCreate: false,
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    drawNodeGraphClockDividerFace(section);
    section._startFaceLoop?.();
  }));
  return section;
}

if (typeof nodeGraphModuleScopeCustomRenderers === "object" && nodeGraphModuleScopeCustomRenderers) {
  nodeGraphModuleScopeCustomRenderers.clockDividerFace = () => {};
}
if (typeof registerNodeGraphModuleFaceCreator === "function") {
  registerNodeGraphModuleFaceCreator("clockDividerFace", createNodeGraphClockDividerFace);
}
