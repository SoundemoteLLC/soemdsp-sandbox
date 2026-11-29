// Fret Quantizer face and display settings. All face drawing uses the shared
// WebGL line renderer; redraws are event driven, with no history or animation.
const NODE_GRAPH_FRET_QUANTIZER_COLORS = Object.freeze({
  input: "#42d6ff", output: "#ffd16b", frets: "#58cba8",
  offset: "#ef78cf", distance: "#f5a45b",
});
const NODE_GRAPH_FRET_QUANTIZER_COLOR_FIELDS = Object.freeze([
  "inputColor", "outputColor", "fretColor", "offsetColor", "distanceColor",
]);
const NODE_GRAPH_FRET_QUANTIZER_DISPLAY_DEFAULTS = Object.freeze({
  dotSize: 7, inputColor: NODE_GRAPH_FRET_QUANTIZER_COLORS.input,
  outputColor: NODE_GRAPH_FRET_QUANTIZER_COLORS.output,
  fretColor: NODE_GRAPH_FRET_QUANTIZER_COLORS.frets,
  offsetColor: NODE_GRAPH_FRET_QUANTIZER_COLORS.offset,
  distanceColor: NODE_GRAPH_FRET_QUANTIZER_COLORS.distance,
  inputAlpha: 1, outputAlpha: 1, fretAlpha: 0.55, offsetAlpha: 0.9, distanceAlpha: 0.9,
});
function normalizeNodeGraphFretQuantizerFaceSettings(settings) {
  const src = settings && typeof settings === "object" ? settings : {};
  const out = { dotSize: Math.max(3, Math.min(20, Number(src.dotSize) || NODE_GRAPH_FRET_QUANTIZER_DISPLAY_DEFAULTS.dotSize)) };
  for (const key of NODE_GRAPH_FRET_QUANTIZER_COLOR_FIELDS) {
    const value = String(src[key] || NODE_GRAPH_FRET_QUANTIZER_DISPLAY_DEFAULTS[key]);
    out[key] = /^#[0-9a-f]{6}$/i.test(value) ? value : NODE_GRAPH_FRET_QUANTIZER_DISPLAY_DEFAULTS[key];
    const alphaKey = key.replace("Color", "Alpha");
    const alpha = Number(src[alphaKey]);
    out[alphaKey] = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : NODE_GRAPH_FRET_QUANTIZER_DISPLAY_DEFAULTS[alphaKey];
  }
  return out;
}
function nodeGraphFretQuantizerFaceSettingsForNode(node) {
  return normalizeNodeGraphFretQuantizerFaceSettings(node?.traceDisplaySettings);
}
function nodeGraphFretQuantizerRgba(hex, alpha) {
  const value = String(hex || "#ffffff").slice(1);
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255).concat(alpha);
}
function buildNodeGraphFretQuantizerDisplaySettingsBodyHtml() {
  const rows = NODE_GRAPH_FRET_QUANTIZER_COLOR_FIELDS.map((key) => {
    const label = ({ inputColor: "Input", outputColor: "Output", fretColor: "Fret lines", offsetColor: "Fret -1+1 meter", distanceColor: "Fret 0-1 meter" })[key];
    const alpha = key.replace("Color", "Alpha");
    return `<div class="node-fq-color-row"><label>${label}<input type="color" data-fq-color="${key}" aria-label="${label} color"></label><label>Alpha<input type="range" min="0" max="1" step="0.01" data-fq-alpha="${alpha}" aria-label="${label} alpha"><output data-fq-alpha-value="${alpha}"></output></label></div>`;
  }).join("");
  return `<div data-fret-quantizer-display-settings-panel><div class="metadata-section-title">Display</div><label class="node-trace-display-line-burn-row"><span>Dot size</span><input type="range" min="3" max="20" step="1" data-fq-dot-size><output data-fq-dot-size-value></output></label><div class="metadata-section-title">Colors</div>${rows}</div>`;
}
function syncNodeGraphFretQuantizerDisplaySettingsControls(root, settings) {
  const panel = root?.querySelector?.("[data-fret-quantizer-display-settings-panel]") || root;
  if (!panel) return;
  const s = normalizeNodeGraphFretQuantizerFaceSettings(settings);
  const size = panel.querySelector("[data-fq-dot-size]");
  if (size) size.value = s.dotSize;
  const sizeOut = panel.querySelector("[data-fq-dot-size-value]");
  if (sizeOut) sizeOut.value = s.dotSize;
  for (const key of NODE_GRAPH_FRET_QUANTIZER_COLOR_FIELDS) {
    const color = panel.querySelector(`[data-fq-color="${key}"]`);
    if (color) color.value = s[key];
    const alphaKey = key.replace("Color", "Alpha");
    const alpha = panel.querySelector(`[data-fq-alpha="${alphaKey}"]`);
    if (alpha) alpha.value = s[alphaKey];
    const output = panel.querySelector(`[data-fq-alpha-value="${alphaKey}"]`);
    if (output) output.value = Number(s[alphaKey]).toFixed(2);
  }
}
function bindNodeGraphFretQuantizerDisplaySettingsBody(host) {
  if (!host || host.dataset.fqSettingsBound === "true") return;
  host.dataset.fqSettingsBound = "true";
  const apply = (persist, record) => {
    if (typeof markNodeGraphTraceDisplaySettingsDirty === "function") markNodeGraphTraceDisplaySettingsDirty("*");
    if (typeof applyNodeGraphTraceDisplaySettingsForm === "function") applyNodeGraphTraceDisplaySettingsForm({ persist, record, commit: record });
  };
  host.addEventListener("input", (event) => {
    const input = event.target?.closest?.("[data-fq-color], [data-fq-alpha], [data-fq-dot-size]");
    if (!input) return;
    const alphaKey = input.dataset.fqAlpha;
    if (alphaKey) {
      const output = input.closest("label")?.querySelector(`[data-fq-alpha-value="${alphaKey}"]`);
      if (output) output.value = Number(input.value).toFixed(2);
    }
    const size = input.matches("[data-fq-dot-size]") ? input : null;
    const sizeOutput = size?.closest("label")?.querySelector("[data-fq-dot-size-value]");
    if (sizeOutput) sizeOutput.value = size.value;
    apply("none", false);
  });
  host.addEventListener("change", (event) => {
    if (event.target?.closest?.("[data-fq-color], [data-fq-alpha], [data-fq-dot-size]")) apply("immediate", true);
  });
}
function readNodeGraphFretQuantizerDisplaySettingsForm(root, current) {
  const panel = root?.querySelector?.("[data-fret-quantizer-display-settings-panel]") || root;
  const next = { ...(current || {}) };
  const size = panel?.querySelector?.("[data-fq-dot-size]");
  if (size) next.dotSize = Number(size.value);
  for (const key of NODE_GRAPH_FRET_QUANTIZER_COLOR_FIELDS) {
    const color = panel?.querySelector?.(`[data-fq-color="${key}"]`);
    if (color) next[key] = color.value;
    const alphaKey = key.replace("Color", "Alpha");
    const alpha = panel?.querySelector?.(`[data-fq-alpha="${alphaKey}"]`);
    if (alpha) next[alphaKey] = Number(alpha.value);
  }
  return normalizeNodeGraphFretQuantizerFaceSettings(next);
}

function createNodeGraphFretQuantizerFace(nodeOrId) {
  const nodeId = String(nodeOrId?.dataset?.node || nodeOrId?.id || nodeOrId || "");
  const section = document.createElement("div");
  section.className = "node-module-scope-window node-fret-quantizer-face";
  section.dataset.node = nodeId;
  section.dataset.nodeType = "fretQuantizer";
  section.setAttribute("aria-label", "Fret Quantizer fretboard");
  if (typeof tagNodeGraphModuleBand === "function") tagNodeGraphModuleBand(section, "face");
  const canvas = nodeGraphDisplayCanvasCreate("node-fret-quantizer-canvas");
  section.append(canvas);
  let raf = 0, onScreen = false;
  const read = (port) => Number(nodeGraphModuleScopeLatestOutputValue?.(nodeId, port, Number.NaN));
  const input = () => {
    const connections = typeof nodeGraphModuleScopeConnectionsTo === "function"
      ? nodeGraphModuleScopeConnectionsTo(nodeId, "Pitch")
      : [];
    if (!connections.length) {
      const effective = read("__EffectivePitch");
      return Number.isFinite(effective) ? effective : Number(nodeGraphPatchNode?.(nodeId)?.params?.bias ?? 60);
    }
    const captured = read("__InputPitch");
    if (Number.isFinite(captured)) return captured;
    let sum = 0, count = 0;
    for (const connection of connections) {
      const buffers = nodeGraphModuleScopeState?.buffers;
      const buffer = buffers?.get?.(`${connection.sourceNode}:${connection.sourcePort}`)
        || buffers?.get?.(connection.sourceNode);
      let value = Number.NaN;
      if (buffer?.length) {
        for (let i = buffer.length - 1; i >= 0; i -= 1) {
          const sample = Number(buffer[i]);
          if (Number.isFinite(sample)) { value = sample; break; }
        }
      }
      if (Number.isFinite(value)) { sum += value; count += 1; }
    }
    return count ? sum : 0;
  };
  const draw = () => {
    raf = 0;
    if (!onScreen || !section.isConnected) return;
    const size = nodeGraphDisplayCanvasSize(section, canvas);
    if (!size) return;
    const pixelRatio = Math.max(1, Number(size.pixelRatio) || 1);
    const w = Math.max(1, Number(size.cssWidth) || size.width / pixelRatio);
    const h = Math.max(1, Number(size.cssHeight) || size.height / pixelRatio);
    const node = nodeGraphPatchNode?.(nodeId);
    const settings = normalizeNodeGraphFretQuantizerFaceSettings(node?.traceDisplaySettings);
    const bg = [0.025, 0.035, 0.05, 1];
    const batch = nodeGraphGlLinesBegin(canvas, bg, { scale: pixelRatio });
    if (!batch) return;
    const mask = Number(nodeGraphPitchQuantizerDisplayMaskForNode?.(node) ?? node?.params?.scaleMask ?? 2741) & 0xFFF;
    const fret = nodeGraphFretQuantizerRgba(settings.fretColor, settings.fretAlpha);
    const pitchX = (pc) => Math.round((((pc + 0.5) % 12) / 12) * w * pixelRatio) / pixelRatio;
    for (let pc = 0; pc < 12; pc++) {
      if (mask & (1 << pc)) {
        const x = pitchX(pc);
        nodeGraphGlLinesRect(batch, x, 0, 1 / pixelRatio, h, fret);
      }
    }
    const dotRadius = settings.dotSize * 0.5;
    const dot = (pitch, y, color, alpha) => {
      if (!Number.isFinite(pitch)) return;
      const pc = ((pitch % 12) + 12) % 12;
      const x = pitchX(pc);
      nodeGraphGlLinesRect(batch, x - dotRadius, y - dotRadius, dotRadius * 2, dotRadius * 2, nodeGraphFretQuantizerRgba(color, alpha));
    };
    dot(input(), h * 0.34, settings.inputColor, settings.inputAlpha);
    dot(read("Pitch"), h * 0.66, settings.outputColor, settings.outputAlpha);
    const meterW = 4;
    const meterGap = 3;
    const meterH = h * 0.72, meterTop = h * 0.14, offsetX = w - meterW * 2 - meterGap;
    const distanceX = w - meterW;
    const offsetColor = nodeGraphFretQuantizerRgba(settings.offsetColor, settings.offsetAlpha);
    const distanceColor = nodeGraphFretQuantizerRgba(settings.distanceColor, settings.distanceAlpha);
    nodeGraphGlLinesRect(batch, offsetX, meterTop, meterW, meterH, [0.18, 0.2, 0.24, 0.8]);
    const offset = Math.max(-1, Math.min(1, read("Fret -1+1") || 0));
    const center = meterTop + meterH * 0.5;
    const offsetY = offset < 0 ? center : center - offset * meterH * 0.5;
    nodeGraphGlLinesRect(batch, offsetX, offsetY, meterW, Math.max(1, Math.abs(offset) * meterH * 0.5), offsetColor);
    nodeGraphGlLinesRect(batch, distanceX, meterTop, meterW, meterH, [0.18, 0.2, 0.24, 0.8]);
    const distance = Math.max(0, Math.min(1, read("Fret 0-1") || 0));
    nodeGraphGlLinesRect(batch, distanceX, meterTop + meterH * (1 - distance), meterW, meterH * distance, distanceColor);
    nodeGraphGlLinesEnd(batch);
  };
  const arm = () => { if (onScreen && section.isConnected && !raf) raf = requestAnimationFrame(draw); };
  const onSnapshot = () => arm();
  document.addEventListener("nodegraphfaceloops", onSnapshot);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => arm()) : null;
  ro?.observe(section);
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
    onScreen = entries.some((entry) => entry.isIntersecting);
    if (onScreen) arm(); else { cancelAnimationFrame(raf); raf = 0; }
  }) : null;
  if (io) io.observe(section); else { onScreen = true; arm(); }
  section._fretQuantizerRepaint = arm;
  section._fretQuantizerDispose = () => {
    document.removeEventListener("nodegraphfaceloops", onSnapshot);
    cancelAnimationFrame(raf); ro?.disconnect(); io?.disconnect();
  };
  return section;
}
function syncNodeGraphFretQuantizerFace(nodeId) {
  const id = String(nodeId || "");
  if (!id) return;
  for (const face of document.querySelectorAll(`.node-fret-quantizer-face[data-node="${CSS.escape(id)}"]`)) face._fretQuantizerRepaint?.();
}
function applyNodeGraphFretQuantizerDisplaySettingsToFace(node) {
  syncNodeGraphFretQuantizerFace(node?.id);
}
if (typeof globalThis !== "undefined") {
  globalThis.normalizeNodeGraphFretQuantizerFaceSettings = normalizeNodeGraphFretQuantizerFaceSettings;
  globalThis.nodeGraphFretQuantizerFaceSettingsForNode = nodeGraphFretQuantizerFaceSettingsForNode;
  globalThis.buildNodeGraphFretQuantizerDisplaySettingsBodyHtml = buildNodeGraphFretQuantizerDisplaySettingsBodyHtml;
  globalThis.syncNodeGraphFretQuantizerDisplaySettingsControls = syncNodeGraphFretQuantizerDisplaySettingsControls;
  globalThis.bindNodeGraphFretQuantizerDisplaySettingsBody = bindNodeGraphFretQuantizerDisplaySettingsBody;
  globalThis.readNodeGraphFretQuantizerDisplaySettingsForm = readNodeGraphFretQuantizerDisplaySettingsForm;
  globalThis.applyNodeGraphFretQuantizerDisplaySettingsToFace = applyNodeGraphFretQuantizerDisplaySettingsToFace;
}
if (typeof registerNodeGraphModuleFaceCreator === "function") registerNodeGraphModuleFaceCreator("fretQuantizerFace", createNodeGraphFretQuantizerFace);
