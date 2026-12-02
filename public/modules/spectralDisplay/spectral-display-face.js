// Spectral processor faces (displayType "spectralStyle"): Vocoder, Spectral Gate,
// Spectral Contrast, Spectral Blur, Freeze, Delay, Warp, Cross Synthesis.
// Data: spectral-display-worklet.js (SpectralHz / SpectralA / ... / SpectralMeta).
// Drawing: the shared style renderer (public/lib/spectral-display-styles.js).
// Display Settings own the look (Curve = frequency spacing, style, Floor /
// Ceiling, bars, peaks, particles, history, gain span, gradient). Moves only
// when new data arrives. WebGL only.

// Per module: allowed styles (first is the spawn default) and display defaults.
const NODE_GRAPH_SPECTRAL_FACE_MODULES = Object.freeze({
  vocoder: Object.freeze({ styles: ["bars", "curve", "mirrorBars", "particles", "miniWaterfall"], floorDb: -72, ceilingDb: 0 }),
  spectralGate: Object.freeze({ styles: ["bandGain", "bars", "overlay", "curve"], floorDb: -110, ceilingDb: -10, boostDb: 0, rangeDb: 60 }),
  spectralHarmonicExciter: Object.freeze({ styles: ["overlay", "curve", "bars"], floorDb: -110, ceilingDb: 0, partialMarkers: true }),
  spectralNotcher: Object.freeze({ styles: ["bandGain", "overlay", "curve", "bars"], floorDb: -110, ceilingDb: -3, boostDb: 6, rangeDb: 60, notchMarkers: true }),
  spectralContrast: Object.freeze({ styles: ["bandGain", "bars", "overlay", "curve"], floorDb: -110, ceilingDb: -10, boostDb: 18, rangeDb: 24 }),
  spectralBlur: Object.freeze({ styles: ["particles", "overlay", "miniWaterfall"], floorDb: -90, ceilingDb: 0 }),
  spectralWarble: Object.freeze({ styles: ["miniWaterfall", "overlay", "particles"], floorDb: -90, ceilingDb: 0 }),
  spectralSmear: Object.freeze({ styles: ["particles", "overlay", "miniWaterfall"], floorDb: -90, ceilingDb: 0 }),
  spectralFreeze: Object.freeze({ styles: ["overlay", "curve", "miniWaterfall", "bars"], floorDb: -90, ceilingDb: 0 }),
  spectralDelay: Object.freeze({ styles: ["miniWaterfall", "curve", "overlay", "bars"], floorDb: -84, ceilingDb: 0 }),
  spectralReverb: Object.freeze({ styles: ["miniWaterfall", "overlay", "curve", "bars"], floorDb: -96, ceilingDb: 0 }),
  spectralWarp: Object.freeze({ styles: ["overlay", "curve", "mirrorBars", "bars"], floorDb: -90, ceilingDb: 0 }),
  spectralCrossSynthesis: Object.freeze({ styles: ["overlay", "mirrorBars", "curve", "bars"], floorDb: -90, ceilingDb: 0 }),
});

const NODE_GRAPH_SPECTRAL_FACE_DEFAULTS = Object.freeze({
  spectralBarCount: 48,
  spectralPeakHold: "hold",
  spectralPeakDecay: 24,
  spectralParticles: 1200,
  spectralHistory: 40,
});

function nodeGraphSpectralFaceModule(node) {
  return NODE_GRAPH_SPECTRAL_FACE_MODULES[String(node?.type || "")] || NODE_GRAPH_SPECTRAL_FACE_MODULES.spectralBlur;
}

/** Display Settings for a spectral style face. Limits mirror the field specs. */
function normalizeNodeGraphSpectralStyleSettings(settings = {}, node = null) {
  const source = settings && typeof settings === "object" ? settings : {};
  const mod = nodeGraphSpectralFaceModule(node);
  const d = NODE_GRAPH_SPECTRAL_FACE_DEFAULTS;
  const num = (v, fallback, min, max, integer = false) => normalizeNodeGraphTraceDisplayNumber(v, fallback, min, max, integer);
  const style = mod.styles.includes(String(source.spectralStyle)) ? String(source.spectralStyle) : mod.styles[0];
  const floor = num(source.spectralFloorDb, mod.floorDb, -200, 48);
  const ceiling = num(source.spectralCeilingDb, mod.ceilingDb, -200, 48);
  const gradientStops = typeof normalizeNodeGraphSharedGradientStops === "function"
    ? normalizeNodeGraphSharedGradientStops(source.gradientStops, (typeof SPECTRAL_COLD_FIRE_GRADIENT_STOPS !== "undefined" && SPECTRAL_COLD_FIRE_GRADIENT_STOPS) || nodeGraphSpectrogramSettingsDefaults.gradientStops)
    : source.gradientStops;
  return {
    spectralFrequencyCurve: num(source.spectralFrequencyCurve, 1, 0, 1),
    spectralStyle: style,
    spectralFloorDb: floor,
    spectralCeilingDb: ceiling,
    spectralBarCount: num(source.spectralBarCount, d.spectralBarCount, 4, 256, true),
    spectralPeakHold: ["off", "hold", "fall"].includes(String(source.spectralPeakHold)) ? String(source.spectralPeakHold) : d.spectralPeakHold,
    spectralPeakDecay: num(source.spectralPeakDecay, d.spectralPeakDecay, 0.1, 1000),
    spectralParticles: num(source.spectralParticles, d.spectralParticles, 50, 5000, true),
    spectralHistory: num(source.spectralHistory, d.spectralHistory, 8, 96, true),
    spectralGainRangeDb: num(source.spectralGainRangeDb, mod.rangeDb ?? 60, 1, 160),
    spectralGainBoostDb: num(source.spectralGainBoostDb, mod.boostDb ?? 0, 0, 48),
    gradientStops,
    backgroundHue: Number.isFinite(Number(source.backgroundHue)) ? Number(source.backgroundHue) : 0,
  };
}

/** Style choices for the Display Settings menu: only styles this module has data for. */
function nodeGraphSpectralStyleOptionsForNode(node) {
  const allowed = nodeGraphSpectralFaceModule(node).styles;
  return NODE_GRAPH_SPECTRAL_STYLES.filter((s) => allowed.includes(s.value));
}

const nodeGraphSpectralFaceStates = new Map();

function nodeGraphSpectralFaceBus(nodeId, port) {
  if (typeof nodeGraphDataBus === "undefined" || typeof nodeGraphDataBusKey !== "function") return null;
  const v = nodeGraphDataBus.get(nodeGraphDataBusKey(nodeId, port));
  return v instanceof Float32Array ? v : null;
}

function drawNodeGraphSpectralStyleItem(renderer, item, pixelRatio) {
  const nodeId = String(item?.slot?.nodeId || "");
  if (!nodeId) return;
  const canvas = nodeGraphModuleScopeLocalFallbackCanvas(item?.slot);
  const screenElement = item?.screenElement || item?.slot?.scopeElement;
  if (!canvas || !screenElement) return;
  if (!syncNodeGraphModuleScopeLocalFallbackCanvas(canvas, screenElement, pixelRatio, 1)) return;
  canvas.style.mixBlendMode = "normal";
  const W = canvas.width | 0;
  const H = canvas.height | 0;
  if (W < 1 || H < 1) return;
  if (typeof nodeGraphModuleIsViewportAsleep === "function"
    && nodeGraphModuleIsViewportAsleep(screenElement.closest?.(".dsp-node") || nodeId)) return;

  const node = nodeGraphPatchNode(nodeId);
  const settings = normalizeNodeGraphSpectralStyleSettings(node?.traceDisplaySettings, node);
  const stops = typeof nodeGraphApplyGradientHueRotation === "function"
    ? nodeGraphApplyGradientHueRotation(settings.gradientStops, settings)
    : settings.gradientStops;
  const lut = spectrogramLutRgbForStops(stops);
  const plate = spectrogramCssAtBrightness(lut, 0);
  if (typeof nodeGraphFacePlateApplyCss === "function") nodeGraphFacePlateApplyCss(screenElement, plate);

  const meta = nodeGraphSpectralFaceBus(nodeId, "SpectralMeta");
  const data = {
    hz: nodeGraphSpectralFaceBus(nodeId, "SpectralHz"),
    a: nodeGraphSpectralFaceBus(nodeId, "SpectralA"),
    b: nodeGraphSpectralFaceBus(nodeId, "SpectralB"),
    c: nodeGraphSpectralFaceBus(nodeId, "SpectralC"),
    gain: nodeGraphSpectralFaceBus(nodeId, "SpectralGain"),
    hz2: nodeGraphSpectralFaceBus(nodeId, "SpectralHz2"),
    a2: nodeGraphSpectralFaceBus(nodeId, "SpectralA2"),
    weight: meta ? meta[1] : 0,
    serial: meta ? meta[0] : 0,
  };
  // A finished Bands crossfade must not keep drawing the old incoming bank.
  if (!(data.weight > 0)) { data.hz2 = null; data.a2 = null; }
  const curve = settings.spectralFrequencyCurve;
  const sampleRate = nodeGraphFiniteNumber(nodeGraphModuleScopeState?.sampleRate, 48000);
  const lo = 20;
  const hi = Math.max(lo + 1, Math.min(20000, sampleRate / 2));
  // Nothing new and nothing changed: the face keeps its pixels.
  const sig = `${data.serial}|${W}x${H}|${JSON.stringify(settings)}`;
  if (canvas._spectralSig === sig) return;
  canvas._spectralSig = sig;

  const batch = typeof nodeGraphGlLinesBegin === "function"
    ? nodeGraphGlLinesBegin(canvas, nodeGraphGlLinesCss(plate))
    : null;
  if (!batch) {
    if (typeof nodeGraphGlLinesFillBlack === "function") nodeGraphGlLinesFillBlack(canvas);
    return;
  }
  let state = nodeGraphSpectralFaceStates.get(nodeId);
  if (!state) {
    state = {};
    nodeGraphSpectralFaceStates.set(nodeId, state);
  }
  if (data.hz && data.a) {
    nodeGraphSpectralDraw(batch, { W, H, lo, hi, curve }, data, { ...settings, lut }, state);
  }
  if (nodeGraphSpectralFaceModule(node).notchMarkers) nodeGraphSpectralNotchMarkers(batch, nodeId, W, H, lo, hi, curve, lut, pixelRatio);
  if (nodeGraphSpectralFaceModule(node).partialMarkers) nodeGraphSpectralPartialMarkers(batch, nodeId, W, H, lo, hi, curve, lut, pixelRatio, settings);
  if (!nodeGraphGlLinesEnd(batch) && typeof nodeGraphGlLinesFillBlack === "function") nodeGraphGlLinesFillBlack(canvas);
}

// Spectral Notcher: one vertical marker per sounding notch (alpha = its weight),
// in the same column the spectrum draws that frequency (column i spans
// curveHz(i / W) .. curveHz((i + 1) / W)).
function nodeGraphSpectralNotchMarkers(batch, nodeId, W, H, lo, hi, curve, lut, pixelRatio) {
  const hz = nodeGraphSpectralFaceBus(nodeId, "SpectralNotchHz");
  const weight = nodeGraphSpectralFaceBus(nodeId, "SpectralNotchW");
  if (!hz || !weight) return;
  const px = Math.max(1, Math.round(Number(pixelRatio) || 1));
  for (let i = 0; i < hz.length && i < weight.length; i += 1) {
    const f = hz[i];
    const w = Math.min(1, Math.abs(weight[i]));
    if (!(w > 0.01) || !(f >= lo) || !(f <= hi)) continue;
    let a = 0;
    let b = 1;
    for (let k = 0; k < 30; k += 1) {
      const m = 0.5 * (a + b);
      if (nodeGraphFrequencyCurveHz(m, curve, lo, hi) < f) a = m;
      else b = m;
    }
    const x = Math.min(W - px, Math.max(0, Math.floor(a * W)));
    nodeGraphGlLinesRect(batch, x, 0, px, H, nodeGraphSpectralColor(lut, 1, 0.15 + 0.55 * w));
  }
}

// Spectral Harmonic Exciter: each added partial as a cap at its level (Floor .. Ceiling, the spectrum's own scale, not clamped at
// the top) over a faint stem, in the column the spectrum draws that frequency.
function nodeGraphSpectralPartialMarkers(batch, nodeId, W, H, lo, hi, curve, lut, pixelRatio, settings) {
  const hz = nodeGraphSpectralFaceBus(nodeId, "SpectralPartialHz");
  const db = nodeGraphSpectralFaceBus(nodeId, "SpectralPartialDb");
  if (!hz || !db) return;
  const px = Math.max(1, Math.round(Number(pixelRatio) || 1));
  for (let i = 0; i < hz.length && i < db.length; i += 1) {
    const f = hz[i];
    if (!(f >= lo) || !(f <= hi)) continue;
    const v = nodeGraphSpectralLevel01(db[i], settings.spectralFloorDb, settings.spectralCeilingDb);
    if (!(v > 0)) continue;
    let a = 0;
    let b = 1;
    for (let k = 0; k < 30; k += 1) {
      const m = 0.5 * (a + b);
      if (nodeGraphFrequencyCurveHz(m, curve, lo, hi) < f) a = m;
      else b = m;
    }
    const x = Math.min(W - px, Math.max(0, Math.floor(a * W)));
    const y = Math.round(H - v * H);
    const top = Math.max(0, y);
    if (top < H) nodeGraphGlLinesRect(batch, x, top, px, H - top, nodeGraphSpectralColor(lut, 1, 0.22));
    if (y >= 0 && y < H) nodeGraphGlLinesRect(batch, Math.max(0, x - px), Math.max(0, y - px), 3 * px, 2 * px, nodeGraphSpectralColor(lut, 1, 0.95));
  }
}

if (typeof nodeGraphModuleScopeCustomRenderers !== "undefined") {
  nodeGraphModuleScopeCustomRenderers.spectralStyle = drawNodeGraphSpectralStyleItem;
}
