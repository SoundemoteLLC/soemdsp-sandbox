/**
 * Strict cable port types (SSOT).
 *
 * Jack lists stay inputs/outputs (+ dataInputs/dataOutputs for legacy data-plane
 * modules). Types are metadata — never a second jack list.
 *
 * Types:
 *   audio      — default analog CV / audio (round)
 *   digital    — gate/trigger/reset-style (white round)
 *   noteMask   — note bus (square, bus colors)
 *   code       — text/curve payloads (white square)
 *   data       — generic non-audio data plane
 *   graphChunk — Additive Yellow Graph chunks (yellow)
 *   blockRate  — Additive cyan Parameter / once-per-quantum (cyan)
 *   setup      — setup param (purple square): automatable once/quantum, not realtime
 *   texture    — 📺 picture on the shared WebGL picture device (not audio)
 */
const NODE_GRAPH_PORT_TYPES = Object.freeze({
  audio: "audio",
  digital: "digital",
  noteMask: "noteMask",
  code: "code",
  data: "data",
  graphChunk: "graphChunk",
  blockRate: "blockRate",
  setup: "setup",
  texture: "texture",
});

function nodeGraphNormalizePortType(value) {
  const key = String(value || "").trim();
  return Object.prototype.hasOwnProperty.call(NODE_GRAPH_PORT_TYPES, key)
    ? NODE_GRAPH_PORT_TYPES[key]
    : null;
}

function nodeGraphModuleDefinitionForPortType(typeOrNode) {
  // A module type, or a node id (resolved to its type), as nodeGraphPortIsDataPlane does.
  const type = typeof typeOrNode === "string" && typeof nodeGraphModuleDefinitions === "object" && nodeGraphModuleDefinitions[typeOrNode]
    ? typeOrNode
    : (typeof nodeGraphPatchNodeType === "function" ? nodeGraphPatchNodeType(typeOrNode) : null);
  return (typeof nodeGraphModuleDefinitions === "object" && type)
    ? nodeGraphModuleDefinitions[type]
    : null;
}

function nodeGraphPortNameLooksTexture(port) {
  const name = String(port || "").trim();
  const low = name.toLowerCase();
  return name === "📺" || low === "rgba" || low === "texture" || low === "video" || low === "tv";
}

/**
 * Resolve the strict port type for a module jack.
 * Prefer definition.portTypes[port]; else legacy lists / heuristics.
 */
function nodeGraphResolvePortType(typeOrNode, port, io = null) {
  const name = String(port || "").trim();
  if (!name) {
    return NODE_GRAPH_PORT_TYPES.audio;
  }

  // Named portals: locked wirelessRole, or null if unlocked (first cable decides).
  if (typeof nodeGraphIsNamedPortalType === "function") {
    let portalNode = null;
    if (typeOrNode && typeof typeOrNode === "object" && nodeGraphIsNamedPortalType(typeOrNode.type)) {
      portalNode = typeOrNode;
    } else if (typeof typeOrNode === "string") {
      const knownType = typeof nodeGraphModuleDefinitions === "object"
        && Object.prototype.hasOwnProperty.call(nodeGraphModuleDefinitions, typeOrNode);
      if (knownType && nodeGraphIsNamedPortalType(typeOrNode)) {
        return null;
      }
      if (!knownType && typeof nodeGraphPatchNode === "function") {
        const live = nodeGraphPatchNode(typeOrNode);
        if (live && nodeGraphIsNamedPortalType(live.type)) {
          portalNode = live;
        }
      }
    }
    if (portalNode) {
      if (typeof nodeGraphNamedPortalWirelessRole === "function") {
        return nodeGraphNamedPortalWirelessRole(portalNode);
      }
      return nodeGraphNormalizePortType(portalNode.wirelessRole);
    }
  }

  const definition = nodeGraphModuleDefinitionForPortType(typeOrNode);
  const explicit = definition?.portTypes && nodeGraphNormalizePortType(definition.portTypes[name]);
  if (explicit) {
    return explicit;
  }

  if (typeof nodeGraphPortIsCodeSignal === "function" && nodeGraphPortIsCodeSignal(typeOrNode, name, io)) {
    return NODE_GRAPH_PORT_TYPES.code;
  }
  if (typeof nodeGraphPortIsNoteBus === "function" && nodeGraphPortIsNoteBus(name)) {
    return NODE_GRAPH_PORT_TYPES.noteMask;
  }
  if (typeof nodeGraphPortIsGraphChunkSignal === "function" && nodeGraphPortIsGraphChunkSignal(typeOrNode, name, io)) {
    return NODE_GRAPH_PORT_TYPES.graphChunk;
  }
  if (typeof nodeGraphPortIsBlockRateSignal === "function" && nodeGraphPortIsBlockRateSignal(typeOrNode, name, io)) {
    return NODE_GRAPH_PORT_TYPES.blockRate;
  }
  if (nodeGraphPortNameLooksTexture(name)) {
    return NODE_GRAPH_PORT_TYPES.texture;
  }
  if (typeof nodeGraphPortIsDigitalSignal === "function" && nodeGraphPortIsDigitalSignal(typeOrNode, name, io)) {
    // Code/note already handled; remaining digital → digital
    return NODE_GRAPH_PORT_TYPES.digital;
  }
  if (typeof nodeGraphPortIsDataPlane === "function" && nodeGraphPortIsDataPlane(typeOrNode, name, io)) {
    return NODE_GRAPH_PORT_TYPES.data;
  }
  return NODE_GRAPH_PORT_TYPES.audio;
}

/**
 * Parameter marked setup: true — not realtime, once-per-quantum automatable.
 * Param-row MOD / slider-out use this type (purple square). Cyan stays Additive.
 */
function nodeGraphPortIsSetupParam(typeOrNode, port, io = null) {
  const type = typeof typeOrNode === "string" && typeof nodeGraphModuleDefinitions === "object"
    ? typeOrNode
    : (typeof nodeGraphPatchNodeType === "function" ? nodeGraphPatchNodeType(typeOrNode) : null);
  const definition = (typeof nodeGraphModuleDefinitions === "object" && type)
    ? nodeGraphModuleDefinitions[type]
    : null;
  const key = String(port || "").trim();
  if (!definition || !key || !Array.isArray(definition.parameters)) {
    return false;
  }
  for (let i = 0; i < definition.parameters.length; i += 1) {
    const parameter = definition.parameters[i];
    if (parameter && parameter.key === key) {
      return parameter.setup === true;
    }
  }
  return false;
}

function nodeGraphParameterIsSetup(parameter) {
  return Boolean(parameter && parameter.setup === true);
}

/**
 * Same type, plus:
 *   audio ↔ digital (white gates/triggers are still voltages; Knob can drive 2t D)
 *   audio/digital → setup (Knob/OSC sampled once per quantum)
 */
function nodeGraphPortTypesCompatible(typeA, typeB) {
  // null/empty = unlocked / untyped (named portal before first cable, MOD dest).
  if (typeA == null || typeA === "" || typeB == null || typeB === "") {
    return true;
  }
  const a = nodeGraphNormalizePortType(typeA) || NODE_GRAPH_PORT_TYPES.audio;
  const b = nodeGraphNormalizePortType(typeB) || NODE_GRAPH_PORT_TYPES.audio;
  if (a === b) {
    return true;
  }
  const audio = NODE_GRAPH_PORT_TYPES.audio;
  const digital = NODE_GRAPH_PORT_TYPES.digital;
  if ((a === audio && b === digital) || (a === digital && b === audio)) {
    return true;
  }
  const setup = NODE_GRAPH_PORT_TYPES.setup;
  if (b === setup && (a === audio || a === digital)) {
    return true;
  }
  return false;
}

/**
 * Spectral chains (join rule, Argi 2026-12-01). A spectral module lists its main input jacks in spectralInputs (In / Left / Right;
 * Cross-Synthesis: Synth L / Synth R). A cable into them from another spectral module's Out / Left / Right carries frames when the two
 * modules' FFT Size and Overlap match: the module joins that chain (no analysis of its own, no added delay). Otherwise it carries audio
 * and the module starts a new chain (its own window of delay). The rule mirrors the engine's spec_chain_plan (graph_engine.cpp).
 */
function nodeGraphInputAcceptsSpectral(typeOrNode, port) {
  const definition = nodeGraphModuleDefinitionForPortType(typeOrNode);
  return Boolean(definition && Array.isArray(definition.spectralInputs) && definition.spectralInputs.includes(String(port || "").trim()));
}

const NODE_GRAPH_SPECTRAL_CHAIN_PARAMS = Object.freeze(["fftSize", "hopMode"]);
const NODE_GRAPH_SPECTRAL_FFT_SIZE_CHOICES = Object.freeze(["512", "1024", "2048", "4096", "8192", "16384"]);

/**
 * FFT Size + Overlap parameter pair for a spectral-chain module.
 * Keys stay fftSize / hopMode so saved patches keep loading. Each module passes its
 * own default and tooltip; `sizes` may narrow the range when a module differs.
 * Returns [fftSize, hopMode] with .fftSize / .hopMode, so a module can spread the
 * pair when the two sit together, or place each key at its existing parameter index
 * (Spectral Smear keeps hopMode after the smear / blur / diffusion params).
 */
function nodeGraphSpectralChainFftParams(opts) {
  const o = opts && typeof opts === "object" ? opts : {};
  const sizes = Array.isArray(o.sizes) && o.sizes.length
    ? o.sizes.map(function (s) { return String(s); })
    : NODE_GRAPH_SPECTRAL_FFT_SIZE_CHOICES.slice();
  const fftDefault = o.fftDefault != null ? String(o.fftDefault) : "2048";
  const overlapDefault = o.overlapDefault != null ? String(o.overlapDefault) : "4";
  const maxIndex = sizes.length - 1;
  const fftSize = {
    constraint: "cpu",
    key: "fftSize",
    label: "FFT Size",
    kind: "choice",
    choices: sizes,
    choiceKeys: sizes.slice(),
    choiceIds: sizes.map(Number),
    defaultValue: fftDefault,
    min: "0",
    mid: maxIndex > 0 ? String(maxIndex / 2) : "0",
    max: String(maxIndex),
    step: "1",
    unit: "samples",
    linearSmoothing: false,
    displayChoices: true,
    divideChoicesVisibly: false,
  };
  if (o.fftSmoothingType) fftSize.smoothingType = o.fftSmoothingType;
  if (o.fftTooltip) fftSize.tooltip = o.fftTooltip;
  const hopMode = {
    constraint: "cpu",
    key: "hopMode",
    label: "Overlap",
    kind: "choice",
    choices: ["1x", "2x", "4x", "8x", "16x"],
    choiceKeys: ["1", "2", "4", "8", "16"],
    choiceIds: [1, 2, 4, 8, 16],
    defaultValue: overlapDefault,
    min: "0",
    mid: "2",
    max: "4",
    step: "1",
    linearSmoothing: false,
    smoothingType: "none",
    displayChoices: true,
    divideChoicesVisibly: true,
  };
  if (o.hopTooltip) hopMode.tooltip = o.hopTooltip;
  const pair = [fftSize, hopMode];
  pair.fftSize = fftSize;
  pair.hopMode = hopMode;
  return pair;
}

/** Combined FFT Size + Overlap face row used by every spectral-chain module. */
function nodeGraphSpectralChainFftFaceRow() {
  return { kind: "choices", param: "hopMode", labels: ["1x", "2x", "4x", "8x", "16x"], cell: ["fftSize", "FFT Size", "horizontal"], h: 26 };
}


function nodeGraphSpectralPatch() {
  return typeof nodeGraphMvp === "object" ? nodeGraphMvp?.patch : null;
}
function nodeGraphSpectralPatchNode(nodeId, patch) {
  return Array.isArray(patch?.nodes) ? patch.nodes.find((n) => n?.id === nodeId) || null : null;
}
/** A spectral-chain module's FFT Size and Overlap as set ({ size, overlap }), or null for any other module. */
function nodeGraphSpectralChainDims(nodeId, patch = nodeGraphSpectralPatch()) {
  const node = nodeGraphSpectralPatchNode(nodeId, patch);
  const definition = node ? nodeGraphModuleDefinitionForPortType(node.type) : null;
  if (!Array.isArray(definition?.spectralInputs)) return null;
  const value = (key) => {
    const raw = node.params?.[key];
    const param = Array.isArray(definition.parameters) ? definition.parameters.find((p) => p?.key === key) : null;
    const v = Number(raw != null && raw !== "" ? raw : param?.defaultValue);
    return Number.isFinite(v) && v > 0 ? v : 0;
  };
  const size = value("fftSize"), overlap = value("hopMode");
  return size && overlap ? { size, overlap } : null;
}
/** "M" (Out / In), "L", "R" or "" for a jack name, after the module's aliases. */
function nodeGraphSpectralJackSide(port) {
  const p = String(port || "").trim();
  return p === "Left" ? "L" : p === "Right" ? "R" : p === "Mono" || p === "Out" || p === "In" ? "M" : "";
}
/**
 * Which of a spectral module's two frame channels its output jack carries, the same side its audio there is: 0 its left (or mono)
 * core, 1 its right core, -1 when the jack mixes both sides (Out of a module running both; Prism / Cross-Synthesis Out), which frames
 * cannot carry (that cable stays audio). Follows the stereo routing rule (stereo_route.h) from the module's wired jacks.
 */
function nodeGraphSpectralOutChannel(nodeId, port, patch = nodeGraphSpectralPatch()) {
  const side = nodeGraphSpectralJackSide(port);
  const node = nodeGraphSpectralPatchNode(nodeId, patch);
  if (!side || !node) return -1;
  if (node.type === "spectralPrism" || node.type === "spectralCrossSynthesis") return side === "L" ? 0 : side === "R" ? 1 : -1;
  const connections = Array.isArray(patch?.connections) ? patch.connections : [];
  let inL = false, inR = false;
  const outs = new Set();
  for (const c of connections) {
    if (!c) continue;
    if (c.destinationNode === nodeId) {
      const p = String(c.destinationPort || "").trim();
      if (p === "Left") inL = true;
      else if (p === "Right") inR = true;
    }
    if (c.sourceNode === nodeId) {
      const s = nodeGraphSpectralJackSide(c.sourcePort);
      if (s) outs.add(s);
    }
  }
  const stereo = inL && inR;
  const wantMono = outs.has("M") || outs.size === 0;
  const runL = stereo ? outs.has("L") || wantMono : outs.has("L");
  const runR = stereo ? outs.has("R") || wantMono : outs.has("R");
  const mono = !stereo && !runL && !runR ? 0 : runL && runR ? -1 : runL ? 0 : 1;
  if (side === "L") return runL ? 0 : mono;
  if (side === "R") return runR ? 1 : mono;
  return mono;
}
/**
 * The chain a spectral module continues: { source, cables } when it is fed frames (its main input is fed only by one spectral module
 * with the same FFT Size and Overlap: one cable on In, or one each on Left and / or Right, not closing a feedback loop), else null
 * (it starts a chain of its own, or is not a spectral-chain module).
 */
function nodeGraphSpectralChainFeed(nodeId, patch = nodeGraphSpectralPatch()) {
  const dims = nodeGraphSpectralChainDims(nodeId, patch);
  if (!dims) return null;
  const node = nodeGraphSpectralPatchNode(nodeId, patch);
  const definition = nodeGraphModuleDefinitionForPortType(node.type);
  const aliases = definition?.inputAliases || {};
  const slotOf = (port) => {
    const raw = String(port || "").trim();
    const p = aliases[raw] || raw;
    if (!nodeGraphInputAcceptsSpectral(node.type, p)) return -1;
    return p === "In" ? 0 : p === "Left" || p === "Synth L" ? 1 : 2;
  };
  const connections = Array.isArray(patch?.connections) ? patch.connections : [];
  const cables = [null, null, null];
  let source = null;
  for (const c of connections) {
    if (!c || c.destinationNode !== nodeId) continue;
    const slot = slotOf(c.destinationPort);
    if (slot < 0) continue;
    const from = nodeGraphSpectralChainDims(c.sourceNode, patch);
    const joins = c.sourceNode !== nodeId && from && from.size === dims.size && from.overlap === dims.overlap
      && !cables[slot] && (source == null || source === c.sourceNode)
      && nodeGraphSpectralOutChannel(c.sourceNode, c.sourcePort, patch) >= 0
      && !nodeGraphPatchPathExists(nodeId, c.sourceNode, patch);
    if (!joins) return null;
    source = c.sourceNode;
    cables[slot] = c;
  }
  if (source == null || (cables[0] && (cables[1] || cables[2]))) return null;
  return { source, cables: cables.filter(Boolean) };
}
function nodeGraphSpectralCableKey(c) {
  return [c?.sourceNode, c?.sourcePort, c?.destinationNode, c?.destinationPort].map((v) => String(v ?? "")).join("\u0000");
}
/** The delay (samples) a spectral module adds by starting a chain: its FFT Size; 0 for a chain member or any other module. */
function nodeGraphSpectralChainDelay(nodeId, patch = nodeGraphSpectralPatch()) {
  const dims = nodeGraphSpectralChainDims(nodeId, patch);
  return dims && !nodeGraphSpectralChainFeed(nodeId, patch) ? dims.size : 0;
}
/** The running sample rate (the engine's latency report, else the audio context), for the delay readouts. */
function nodeGraphSpectralSampleRate() {
  const live = typeof nodeGraphMvp === "object" ? nodeGraphMvp?.live?.context?.sampleRate : 0;
  return Number(globalThis.nodeGraphLatency?.sampleRate) || Number(live) || 48000;
}
/**
 * Called when the cables are redrawn (any cable or FFT Size / Overlap edit): the keys of the cables that carry frames, and a repaint
 * of every face whose delay readout changed (a module now starts a chain, joins one, or its delay or the sample rate moved).
 */
function nodeGraphSpectralChainRefresh(patch = nodeGraphSpectralPatch()) {
  const frames = new Set();
  const delays = new Map();
  for (const node of Array.isArray(patch?.nodes) ? patch.nodes : []) {
    const dims = node?.id != null ? nodeGraphSpectralChainDims(node.id, patch) : null;
    if (!dims) continue;
    const feed = nodeGraphSpectralChainFeed(node.id, patch);
    if (feed) feed.cables.forEach((c) => frames.add(nodeGraphSpectralCableKey(c)));
    else delays.set(node.id, dims.size + "@" + nodeGraphSpectralSampleRate());
  }
  const state = typeof nodeGraphMvp === "object" && nodeGraphMvp ? nodeGraphMvp : {};
  const before = state.spectralChainDelays instanceof Map ? state.spectralChainDelays : new Map();
  const changed = new Set();
  for (const [id, v] of delays) if (before.get(id) !== v) changed.add(id);
  for (const id of before.keys()) if (!delays.has(id)) changed.add(id);
  state.spectralChainDelays = delays;
  if (changed.size && typeof nodeGraphGlGraphNoteValueChrome === "function") {
    changed.forEach((id) => nodeGraphGlGraphNoteValueChrome(id));
    if (typeof nodeGraphGlGraphPresentSoon === "function") nodeGraphGlGraphPresentSoon();
  }
  return frames;
}
/** An FFT Size or Overlap edit can join a module to the chain feeding it or split it off: recolour the cables (and readouts). */
function nodeGraphSpectralChainParamChanged(nodeId, key) {
  if (!NODE_GRAPH_SPECTRAL_CHAIN_PARAMS.includes(key) || !nodeGraphSpectralChainDims(nodeId)) return;
  if (typeof drawNodeGraphWires === "function") drawNodeGraphWires();
}

/** True when cables lead from `fromId` to `toId` (any kind of cable). */
function nodeGraphPatchPathExists(fromId, toId, patch = (typeof nodeGraphMvp === "object" ? nodeGraphMvp?.patch : null)) {
  const connections = Array.isArray(patch?.connections) ? patch.connections : [];
  const seen = new Set([fromId]);
  const stack = [fromId];
  while (stack.length) {
    const id = stack.pop();
    if (id === toId) return true;
    for (const c of connections) {
      if (c && c.sourceNode === id && !seen.has(c.destinationNode)) {
        seen.add(c.destinationNode);
        stack.push(c.destinationNode);
      }
    }
  }
  return false;
}

function nodeGraphEndpointPortType(endpoint) {
  if (!endpoint || !endpoint.port) {
    return NODE_GRAPH_PORT_TYPES.audio;
  }
  if (typeof nodeGraphPortIsSetupParam === "function"
    && nodeGraphPortIsSetupParam(endpoint.node, endpoint.port, endpoint.io)) {
    return NODE_GRAPH_PORT_TYPES.setup;
  }
  // Ordinary modulation destinations stay untyped (any analog/param-out may connect).
  if (endpoint.io === "modulation") {
    return null;
  }
  const io = endpoint.io === "input" || endpoint.io === "graph" ? "input" : "output";
  return nodeGraphResolvePortType(endpoint.node, endpoint.port, io);
}

/**
 * True when two endpoints are a connect attempt that should fail + break-anim
 * because their strict port types differ.
 */
function nodeGraphWireEndpointsPortTypeMismatch(a, b) {
  if (!a || !b) {
    return false;
  }
  // Only check opposite signal directions (out↔in). Same-dir / mod handled elsewhere.
  const pair =
    (a.io === "output" && (b.io === "input" || b.io === "graph"))
    || (b.io === "output" && (a.io === "input" || a.io === "graph"));
  if (!pair) {
    return false;
  }
  const typeA = nodeGraphEndpointPortType(a);
  const typeB = nodeGraphEndpointPortType(b);
  if (typeA == null || typeB == null) {
    return false;
  }
  return a.io === "output"
    ? !nodeGraphPortTypesCompatible(typeA, typeB)
    : !nodeGraphPortTypesCompatible(typeB, typeA);
}
