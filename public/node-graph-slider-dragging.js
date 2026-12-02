// Reuses the same in-app debug console channel as the graph-drag tracing
// (see node-graph-graph-utils.js) so slider-drag diagnostics show up in the
// same debug panel. No-ops harmlessly if SE/dev mode isn't present.
function nodeGraphSliderDebugTrace(msg, data) {
  if (typeof nodeGraphGraphDebugTrace === "function") {
    nodeGraphGraphDebugTrace(msg, data);
  }
}

function syncNodeGraphPatchMetadataFromSlider(slider, options = {}) {
  const node = slider?.closest(".dsp-node")?.dataset.node;
  const key = slider?.dataset.param;
  if (!node || !key) {
    return;
  }
  const patchNode = nodeGraphMvp.patch.nodes.find((candidate) => candidate.id === node);
  if (!patchNode) {
    return;
  }
  // Prefer explicit editor metadata when provided — face paint can rewrite
  // slider.dataset.paramMax from stale paramMeta between setNodeSliderMetadata
  // and this sync, which used to snap Bias max back (e.g. 150 → 130).
  const liveMeta = (options.metadata && typeof options.metadata === "object")
    ? options.metadata
    : nodeSliderMetadata(slider);
  let nextMeta = normalizeNodeGraphPatchParameterMetadata(
    patchNode.type,
    key,
    liveMeta,
  );
  patchNode.paramMeta = {
    ...(patchNode.paramMeta || {}),
    [key]: nextMeta,
  };
  patchNode.params = {
    ...(patchNode.params || {}),
    [key]: normalizeNodeGraphPatchParameter(
      patchNode.type,
      key,
      nodeGraphReadNodeNumber(node, key),
      patchNode.paramMeta[key],
    ),
  };
  if (patchNode.type === "script" && typeof nodeGraphEmoChoiceNameForValue === "function") {
    const named = nodeGraphEmoChoiceNameForValue(patchNode, key, patchNode.params[key]);
    if (named != null) patchNode.params[key] = named;
  }
  if (
    typeof nodeGraphIsContainerShellType === "function"
    && nodeGraphIsContainerShellType(patchNode.type)
    && String(key || "").startsWith("mx_")
    && typeof nodeGraphMetamoduleSyncExposedParamFromShell === "function"
  ) {
    nodeGraphMetamoduleSyncExposedParamFromShell(
      patchNode,
      key,
      patchNode.params[key],
      nodeGraphMvp.patch,
    );
  } else if (
    patchNode.ownerMetamoduleId
    && typeof nodeGraphMetamoduleSyncShellFromChild === "function"
  ) {
    nodeGraphMetamoduleSyncShellFromChild(patchNode, key, nodeGraphMvp.patch);
  }
  const graphPhaseChanged = (
    key === "phase" &&
    nodeGraphModuleIsGraphType(patchNode.type) &&
    typeof nodeGraphGraphWithPhaseCursor === "function"
  );
  const graphFaceChanged = (
    (
      key === "tension"
      || key === "smoothingMode"
      || key === "steps"
      || key === "segmentShape"
      || key === "skewOffset" || key === "curveOffset"
    ) &&
    nodeGraphModuleIsGraphType(patchNode.type)
  );
  if (graphPhaseChanged) {
    patchNode.graph = nodeGraphGraphWithPhaseCursor(patchNode);
    syncNodeGraphGraphDisplaysForNode(node, patchNode);
  }
  if (graphFaceChanged) {
    syncNodeGraphGraphDisplaysForNode(node, patchNode);
  }
  syncNodeGraphScriptView(options.status || "metadata synced", true);
  renderNodeGraphExecutionPlanDebug();
  syncNodeGraphFilterCurveDisplays();
  scheduleNodeGraphLiveParameterSync();
  if (typeof setNodeGraphPatchDirtyState === "function") {
    setNodeGraphPatchDirtyState("edited");
  } else if (typeof saveNodeGraphWorkingPatchToUserSettings === "function") {
    nodeGraphMvp.patchDirtyState = "edited";
    saveNodeGraphWorkingPatchToUserSettings();
  }
  if (options.record) {
    recordNodeGraphHistory();
  } else {
    renderNodeGraphHistoryControls();
  }
}


/** Queue a one-shot smoother snap for the next live param push (alt-click jump). */
function nodeGraphRequestControllerParamSnap(nodeId, paramKey) {
  const id = String(nodeId || "").trim();
  const key = String(paramKey || "").trim();
  if (!id || !key) return;
  if (!nodeGraphMvp.pendingControllerParamSnaps) {
    nodeGraphMvp.pendingControllerParamSnaps = new Map();
  }
  let set = nodeGraphMvp.pendingControllerParamSnaps.get(id);
  if (!set) {
    set = new Set();
    nodeGraphMvp.pendingControllerParamSnaps.set(id, set);
  }
  set.add(key);
}

/** Take queued alt-click snaps for one node (clears that node). */
function nodeGraphTakePendingParamSnaps(nodeId) {
  const map = nodeGraphMvp?.pendingControllerParamSnaps;
  if (!map) return null;
  const id = String(nodeId || "");
  const set = map.get(id);
  if (!set || !set.size) return null;
  map.delete(id);
  return [...set];
}

// A choice parameter whose definition carries choiceParamPresets ({ choiceParam: { choiceKey: { param: { value, label } } } })
// sets the sliders listed for the new choice to their values when the user changes it (Strange Attractor: each Algorithm starts
// from its classic coefficients). Runs inside the choice edit, so the same history step records it.
function nodeGraphApplyChoiceParamPresets(nodeId, patchNode, key) {
  const definition = typeof nodeGraphModuleDefinitions === "object" ? nodeGraphModuleDefinitions?.[patchNode?.type] : null;
  const set = definition?.choiceParamPresets?.[key]?.[String(patchNode?.params?.[key] ?? "")];
  if (!set) return;
  const nextParams = { ...(patchNode.params || {}) };
  for (const [param, spec] of Object.entries(set)) {
    const value = Number(spec?.value);
    if (!Number.isFinite(value)) continue;
    nextParams[param] = normalizeNodeGraphPatchParameter(patchNode.type, param, value, patchNode.paramMeta?.[param]);
    const slider = document.getElementById(`node-${nodeId}-${param}`);
    if (!slider) continue;
    slider.dataset.domainValue = String(value);
    slider.value = String(typeof nodeSliderThumbDisplayValue === "function" ? nodeSliderThumbDisplayValue(slider, value) : value);
    if (typeof syncNodeSliderReadout === "function") syncNodeSliderReadout(slider);
  }
  patchNode.params = nextParams;
}


function syncNodeGraphPatchParameterFromSlider(slider, options = {}) {
  const node = slider?.closest(".dsp-node")?.dataset.node;
  const key = slider?.dataset.param;
  if (!node || !key) {
    return;
  }
  const patchNode = nodeGraphMvp.patch.nodes.find((candidate) => candidate.id === node);
  if (!patchNode) {
    return;
  }
  if (options.bypassSmoothing && typeof nodeGraphRequestControllerParamSnap === "function") {
    nodeGraphRequestControllerParamSnap(node, key);
  }
  const priorMeta = patchNode.paramMeta?.[key] || nodeSliderMetadata(slider);
  let nextMeta = normalizeNodeGraphPatchParameterMetadata(
    patchNode.type,
    key,
    priorMeta,
  );
  // Prefer explicit domain value (typed entry may exceed HTML range min/max).
  const rawDomain = options.domainValue != null
    ? Number(options.domainValue)
    : (Number.isFinite(Number(slider?.dataset?.domainValue))
      ? Number(slider.dataset.domainValue)
      : nodeGraphReadNodeNumber(node, key));
  // UI index is transient. Persist the choice key, not the index.
  const choiceKeys = typeof nodeGraphParameterChoiceKeys === "function"
    ? nodeGraphParameterChoiceKeys(patchNode.type, key)
    : null;
  let storedDomain = rawDomain;
  if (choiceKeys) {
    const index = typeof nodeSliderChoiceIndexFromValue === "function"
      ? nodeSliderChoiceIndexFromValue(slider, rawDomain)
      : 0;
    storedDomain = choiceKeys[index] || choiceKeys[0];
  }
  const priorParams = patchNode.params || {};
  const priorValue = priorParams[key];
  patchNode.paramMeta = {
    ...(patchNode.paramMeta || {}),
    [key]: nextMeta,
  };
  patchNode.params = {
    ...(patchNode.params || {}),
    [key]: normalizeNodeGraphPatchParameter(
      patchNode.type,
      key,
      storedDomain,
      patchNode.paramMeta[key],
    ),
  };
  // Spectral chains: an FFT Size / Overlap edit can join this module to the chain feeding it or split it off.
  if (patchNode.params[key] !== priorValue && typeof nodeGraphSpectralChainParamChanged === "function") {
    nodeGraphSpectralChainParamChanged(node, key);
  }
  if (
    patchNode.type === "pitchMutator"
    && key === "playhead"
    && typeof pitchMutatorPlayheadParameterChanged === "function"
  ) {
    pitchMutatorPlayheadParameterChanged(node);
  }
  if (
    patchNode.type === "audioPlayer"
    && key === "transport"
    && typeof nodeGraphAudioPlayerApplyTransportGesture === "function"
  ) {
    nodeGraphAudioPlayerApplyTransportGesture(node, patchNode.params[key]);
  }
  // Metamodule "Show metaparameter": shell slider writes through to the child.
  if (
    typeof nodeGraphIsContainerShellType === "function"
    && nodeGraphIsContainerShellType(patchNode.type)
    && String(key || "").startsWith("mx_")
    && typeof nodeGraphMetamoduleSyncExposedParamFromShell === "function"
  ) {
    nodeGraphMetamoduleSyncExposedParamFromShell(
      patchNode,
      key,
      patchNode.params[key],
      nodeGraphMvp.patch,
    );
  } else if (
    patchNode.ownerMetamoduleId
    && typeof nodeGraphMetamoduleSyncShellFromChild === "function"
  ) {
    nodeGraphMetamoduleSyncShellFromChild(patchNode, key, nodeGraphMvp.patch);
  }

  if (
    patchNode.type === "chordPad"
    && (key === "key" || key === "mode" || key === "degree")
    && typeof syncNodeGraphChordPadFace === "function"
  ) {
    syncNodeGraphChordPadFace(node);
    if (typeof syncNodeGraphPitchQuantizersFedByChordPad === "function") {
      syncNodeGraphPitchQuantizersFedByChordPad(node);
    }
  }
  if (
    patchNode.type === "pitchQuantizer"
    && key === "semitones"
    && typeof syncNodeGraphPitchQuantizerFace === "function"
  ) {
    syncNodeGraphPitchQuantizerFace(node);
  }
  if (
    patchNode.type === "additiveGenerator"
    && key === "harmonics"
    && typeof nodeGraphAdditiveGeneratorSyncSlopeRange === "function"
  ) {
    nodeGraphAdditiveGeneratorSyncSlopeRange(node, patchNode, priorParams);
  }
  // A choice with choiceParamPresets (Strange Attractor Algorithm) sets the sliders it lists to that choice's values.
  if (patchNode.params[key] !== priorValue) {
    nodeGraphApplyChoiceParamPresets(node, patchNode, key);
  }
  // Value-only writes (mid-frame drag coalesce): domain is already on the
  // patch; skip graph-face / history / transport side effects until a full sync.
  if (options.skipGraphFace) {
    if (options.interaction === "drag") {
      nodeGraphMvp.patchDirtyState = "edited";
      nodeGraphMvp._needsHeaderSync = true;
    }
    return;
  }
  const graphPhaseChanged = (
    key === "phase" &&
    nodeGraphModuleIsGraphType(patchNode.type) &&
    typeof nodeGraphGraphWithPhaseCursor === "function"
  );
  if (graphPhaseChanged) {
    patchNode.graph = nodeGraphGraphWithPhaseCursor(patchNode);
    syncNodeGraphGraphDisplaysForNode(node, patchNode);
  }
  if (
    nodeGraphModuleIsGraphType(patchNode.type) &&
    typeof nodeGraphGraphEndpointYLockEnabledForNode === "function" &&
    typeof nodeGraphGraphWithLockedEndpointY === "function" &&
    nodeGraphGraphEndpointYLockEnabledForNode(patchNode)
  ) {
    patchNode.graph = nodeGraphGraphWithLockedEndpointY(patchNode.graph);
  }
  // Defer header/brand updates until rAF to avoid dirtying layout mid-pointer-event
  if (options.interaction === "drag") {
    nodeGraphMvp.patchDirtyState = "edited";
    nodeGraphMvp._needsHeaderSync = true;
  } else if (options.deferAutosave) {
    nodeGraphMvp.patchDirtyState = "edited";
    if (typeof syncNodeGraphCurrentSavedPatchHeader === "function") {
      syncNodeGraphCurrentSavedPatchHeader();
    }
  } else if (typeof setNodeGraphPatchDirtyState === "function") {
    setNodeGraphPatchDirtyState("edited");
  } else if (typeof saveNodeGraphWorkingPatchToUserSettings === "function") {
    nodeGraphMvp.patchDirtyState = "edited";
    saveNodeGraphWorkingPatchToUserSettings();
  }
  if (options.deferUi) {
    // Graph face depends on tension/smoothing/steps -- keep the SVG in sync
    // while dragging even when the rest of the deferred UI is skipped.
    if (
      nodeGraphModuleIsGraphType(patchNode.type) &&
      (
        key === "tension"
        || key === "smoothingMode"
        || key === "steps"
        || key === "segmentShape"
        || key === "skewOffset" || key === "curveOffset"
      ) &&
      typeof syncNodeGraphGraphDisplaysForNode === "function"
    ) {
      syncNodeGraphGraphDisplaysForNode(node, patchNode);
    }
    // Filter curve faces track cutoff live mid-drag via the readout flush
    // (and parameter-visual sync). Do not schedule a full multi-face redraw
    // here on every pointer sample — that was thrashing layout.
    return;
  }

  syncNodeGraphScriptView(options.status || "parameter synced", true);
  renderNodeGraphExecutionPlanDebug();
  syncNodeGraphGhostSliders();
  syncNodeGraphFilterCurveDisplays();
  if (
    !graphPhaseChanged &&
    nodeGraphModuleIsGraphType(patchNode.type) &&
    typeof syncNodeGraphGraphDisplaysForNode === "function"
  ) {
    syncNodeGraphGraphDisplaysForNode(node, patchNode);
  }
  if (options.record) {
    recordNodeGraphHistory();
  } else {
    renderNodeGraphHistoryControls();
  }
}

/**
 * Typing past either end of a slider extends that end to the typed value (HP-24: the min mirrors the max exactly).
 * A type-in hardMax / hardMin caps how far that end can grow: the typed value is written, not the ceiling itself
 * (so typing 80 on a 1-64 slider with hardMax 1024 saves max 80, not 1024). Returns the slider's metadata
 * with the extended end, or null when the value is inside the range or the param cannot extend (choices, seeds,
 * wrapping, a hard clamp with no room past the current end, or a ceiling that already equals the current end).
 */
function nodeSliderMetadataForTypedRange(slider, value) {
  const metadata = nodeSliderMetadata(slider);
  if (!Number.isFinite(value) || metadata.choices?.length || metadata.kind === "seed" || metadata.wraparound) return null;
  const above = Number.isFinite(metadata.max) && value > metadata.max;
  const below = Number.isFinite(metadata.min) && value < metadata.min;
  if (!above && !below) return null;
  // hardMax / hardMin cap the extension. Write the typed value (clamped to
  // that ceiling), not the ceiling itself, so a unit-band CV follows the
  // new slider end instead of jumping to the full type-in limit.
  const constraint = String(slider.dataset.constraint || "").toLowerCase();
  const hard = slider.dataset.hardClamp === "true" || ["cpu", "gpu", "ram", "memory"].includes(constraint);
  if (above) {
    let max = value;
    const limit = Number(slider.dataset.hardMax);
    if (Number.isFinite(limit)) {
      if (limit <= metadata.max) return null;
      max = Math.min(max, limit);
    } else if (hard) {
      return null;
    }
    return { ...metadata, max };
  }
  let min = value;
  const limit = Number(slider.dataset.hardMin);
  if (Number.isFinite(limit)) {
    if (limit >= metadata.min) return null;
    min = Math.max(min, limit);
  } else if (hard) {
    return null;
  }
  return { ...metadata, min };
}

function nodeGraphApplyTypedSliderRange(slider, patchNode, metadata) {
  const key = slider.dataset.param;
  const write = (node, paramKey, source) => {
    const ends = {};
    if (Number.isFinite(Number(metadata.min))) ends.min = metadata.min;
    if (Number.isFinite(Number(metadata.max))) ends.max = metadata.max;
    const next = normalizeNodeGraphPatchParameterMetadata(node.type, paramKey, { ...source, ...ends });
    if (!next) return null;
    node.paramMeta = { ...(node.paramMeta || {}), [paramKey]: next };
    return next;
  };
  const next = write(patchNode, key, patchNode.paramMeta?.[key] || metadata);
  if (!next) return;
  // Exposed controls share the child's range, not a separate shell-only maximum.
  if (typeof nodeGraphIsContainerShellType === "function" && nodeGraphIsContainerShellType(patchNode.type)
    && typeof nodeGraphMetamoduleResolveExposeTarget === "function") {
    const target = nodeGraphMetamoduleResolveExposeTarget(patchNode, key, nodeGraphMvp.patch);
    if (target?.child) {
      const childMeta = write(target.child, target.paramKey, target.child.paramMeta?.[target.paramKey]);
      const input = nodeGraphSliderForParameter(target.child.id, target.paramKey);
      if (input && childMeta) setNodeSliderMetadata(input, childMeta);
    }
  } else if (patchNode.ownerMetamoduleId
    && typeof nodeGraphMetamoduleIsParamExposed === "function"
    && typeof nodeGraphMetamoduleExposeParamKey === "function") {
    const owner = nodeGraphMvp.patch.nodes.find(n => n.id === patchNode.ownerMetamoduleId);
    if (owner && nodeGraphMetamoduleIsParamExposed(owner, patchNode.id, key)) {
      const shellKey = nodeGraphMetamoduleExposeParamKey(patchNode.id, key);
      const shellMeta = write(owner, shellKey, owner.paramMeta?.[shellKey] || next);
      const input = nodeGraphSliderForParameter(owner.id, shellKey);
      if (input && shellMeta) setNodeSliderMetadata(input, shellMeta);
    }
  }
  // Patch metadata must precede readout repaint, which reads the saved range.
  setNodeSliderMetadata(slider, next);
}

function updateNodeSliderCurrentValue(slider, rawValue) {
  if (!slider) {
    return;
  }

  let normalizedValue = String(rawValue).trim();
  if (slider?.dataset?.kind === "seed") {
    normalizedValue = normalizedValue.replace(/[, ]/g, "");
  }
  const choiceIndex = nodeSliderChoiceIndexFromText(slider, normalizedValue);
  // choiceIndex is an array index (0..n-1). Map it through min/max/step so
  // typing the label "-1" writes domain -1, not index 0.
  const parsed = choiceIndex != null
    ? (typeof nodeSliderChoiceValueFromIndex === "function"
      ? nodeSliderChoiceValueFromIndex(slider, choiceIndex)
      : Number(slider.min) + choiceIndex)
    : (slider?.dataset?.kind === "seed" && typeof parseNodeGraphSeedInput === "function"
      ? parseNodeGraphSeedInput(normalizedValue)
      : parseNodeSliderMathExpression(normalizedValue));
  // Typed text is in the shown unit (percent, ms); store the parameter's own unit.
  const typedValue = choiceIndex == null && typeof slider.displayInverse === "function" && Number.isFinite(parsed)
    ? Number(slider.displayInverse(parsed, slider))
    : parsed;
  // Whole-number params (definition wholeNumber: true): typed entry rounds.
  const nodeId = slider.closest?.(".dsp-node")?.dataset?.node;
  const patchNode = nodeId ? nodeGraphMvp.patch.nodes.find((n) => n.id === nodeId) : null;
  const nodeType = patchNode?.type || "";
  const value = nodeType && nodeGraphParameterByKey(nodeType, slider.dataset.param)?.wholeNumber
    ? Math.round(typedValue)
    : typedValue;
  if (!Number.isFinite(value)) {
    syncNodeSliderReadout(slider);
    return;
  }

  const expanded = patchNode && nodeSliderMetadataForTypedRange(slider, value);
  if (expanded) nodeGraphApplyTypedSliderRange(slider, patchNode, expanded);

  // Domain may leave slider min/max; HTML range thumb stays in-range for display.
  const domain = normalizeNodeSliderValue(slider, value);
  // A typed value goes where a drag would (PASTE-7): an edited gradient stop's outlined slider writes the stop, a Gradient module's
  // Playhead moves the gradient. One undo step, recorded by the intercept; the base param is not written.
  if ((typeof nodeGraphGradientModuleInterceptSlider === "function"
    && nodeGraphGradientModuleInterceptSlider(slider, domain, { commit: true, interaction: "typed" }))
    || (typeof nodeGraphGradientMaybeInterceptSlider === "function"
    && nodeGraphGradientMaybeInterceptSlider(slider, domain, { commit: true, interaction: "typed" }))) {
    if (slider.dataset.gradientPendingCaptured === "1" || slider.dataset.gradientEditHeld === "1") {
      syncNodeSliderReadout(slider);
      return;
    }
    const accepted = Number(slider.dataset.domainValue);
    const shown = Number.isFinite(accepted) ? accepted : domain;
    slider.value = String(typeof nodeSliderThumbDisplayValue === "function" ? nodeSliderThumbDisplayValue(slider, shown) : shown);
    syncNodeSliderReadout(slider);
    markNodeGraphRenderPending();
    scheduleNodeGraphLiveParameterSync();
    return;
  }
  slider.dataset.domainValue = String(domain);
  const thumb = typeof nodeSliderThumbDisplayValue === "function"
    ? nodeSliderThumbDisplayValue(slider, domain)
    : domain;
  slider.value = String(thumb);
  syncNodeSliderReadout(slider);
  syncNodeGraphPatchParameterFromSlider(slider, {
    domainValue: domain,
    record: true,
    status: "parameter changed",
  });
  syncNodeGraphParameterVisualsForNodeElement(slider.closest?.(".dsp-node"));
  if (nodeGraphMvp.metadataEditorTarget === slider.id) {
    fillNodeMetadataPopover(slider);
  }
  markNodeGraphRenderPending();
  scheduleNodeGraphLiveParameterSync();
}

// Refresh parameter-driven module visuals (bug button glyph, XY pad grid/puck,
// and any future solid-module custom UI) for one node's DOM element. This is
// the single shared contract: any custom-UI body that reflects parameter values
// sets data-parameter-visual="true" and a syncFromParameters() method, and
// every parameter-change path (typed readout edit, slider drag flush, patch
// re-render) funnels through here so the visuals never lag behind the sliders.
function syncNodeGraphParameterVisualsForNodeElement(nodeElement) {
  if (!nodeElement) {
    return;
  }
  if (typeof nodeGraphSyncInactiveParamRows === "function") {
    nodeGraphSyncInactiveParamRows(nodeElement);
  }
  if (typeof nodeGraphSyncChoiceParamLabels === "function") {
    nodeGraphSyncChoiceParamLabels(nodeElement);
  }
  for (const visual of nodeElement.querySelectorAll("[data-parameter-visual]")) {
    visual.syncFromParameters?.();
  }
}

let nodeSliderDragAutosaveTimer = 0;

function scheduleNodeGraphModuleScopeDrawIfNeeded() {
  // Shared Instant Waterfall / phosphor compositor. Do not call this from a
  // generic parameter drag — one cutoff or BPM write is not a reason to paint
  // every waterfall. Live audio already runs this loop; paused traces skip.
  // Callers: mouse-up commit, graph-curve live face, raster/self-paint pumps.
  if (typeof paintNodeGraphRasterRgbFacesNow === "function") {
    try {
      paintNodeGraphRasterRgbFacesNow(window.devicePixelRatio || 1);
    } catch (_error) {
      // Invert / grade must update even when the live scope loop is idle.
    }
  }
  if (typeof scheduleNodeGraphRasterRgbPump === "function") {
    scheduleNodeGraphRasterRgbPump();
  }
  // Fast-path: if a draw rAF is already pending, the loop is self-sustaining.
  if (nodeGraphModuleScopeState?.drawFrame) return;
  if (
    typeof scheduleNodeGraphModuleScopeDraw === "function" &&
    (typeof nodeGraphModuleScopeHasDrawableSlots !== "function" || nodeGraphModuleScopeHasDrawableSlots()) &&
    (typeof nodeGraphModuleScopeTracesOff !== "function" || !nodeGraphModuleScopeTracesOff())
  ) {
    scheduleNodeGraphModuleScopeDraw();
  }
}

function clearNodeSliderDragAutosaveTimer() {
  if (nodeSliderDragAutosaveTimer) {
    window.clearTimeout(nodeSliderDragAutosaveTimer);
    nodeSliderDragAutosaveTimer = 0;
  }
}

function scheduleNodeSliderDragAutosave() {
  if (window.soemdspPerformPage || nodeGraphMvp?.layoutCanvasActive === true) {
    return;
  }
  if (nodeSliderDragAutosaveTimer) {
    return;
  }
  nodeSliderDragAutosaveTimer = window.setTimeout(() => {
    nodeSliderDragAutosaveTimer = 0;
    if (nodeGraphMvp.sliderDragging && typeof saveNodeGraphWorkingPatchToUserSettings === "function") {
      saveNodeGraphWorkingPatchToUserSettings();
      scheduleNodeSliderDragAutosave();
    }
  }, 400);
}

// Value sinks: a hidden range input that is not a module parameter (e.g. a
// Step / Smooth Graph point field on Display Settings) still drags through
// this engine with every modifier; the sink receives the values instead of
// the patch parameter write. sink.set(value, options) applies live and may
// return the value it actually kept (a limit of its own); sink.commit(value,
// status) records; sink.edit(surface) opens its own type-in.
const nodeSliderValueSinks = new WeakMap();

function registerNodeSliderValueSink(slider, sink) {
  if (slider && typeof slider === "object" && sink) {
    nodeSliderValueSinks.set(slider, sink);
  }
}

function nodeSliderValueSink(slider) {
  return slider && typeof slider === "object" ? nodeSliderValueSinks.get(slider) || null : null;
}

function commitNodeSliderDragValue(slider, status = "parameter changed") {
  clearNodeSliderDragAutosaveTimer();
  const valueSink = nodeSliderValueSink(slider);
  if (valueSink) {
    if (typeof valueSink.commit === "function") {
      valueSink.commit(Number(slider.dataset.domainValue), status);
    }
    return;
  }
  const bypassGradientSnap = slider?.dataset?.gradientBypassSnap === "1";
  if ((typeof nodeGraphGradientModuleInterceptSlider === "function"
    && nodeGraphGradientModuleInterceptSlider(slider, Number(slider?.dataset?.domainValue), { commit: true, interaction: "commit", bypassGradientSnap }))
    || (typeof nodeGraphGradientMaybeInterceptSlider === "function"
    && nodeGraphGradientMaybeInterceptSlider(slider, Number(slider?.dataset?.domainValue), { commit: true, interaction: "commit" }))) {
    markNodeGraphRenderPending();
    scheduleNodeGraphLiveParameterSync();
    delete slider.dataset.gradientBypassSnap;
    return;
  }
  if (typeof pitchMutatorMaybeInterceptSlider === "function") {
    const domainRaw = Number(slider?.dataset?.domainValue);
    if (pitchMutatorMaybeInterceptSlider(slider, domainRaw, { commit: true, interaction: "commit" })) {
      markNodeGraphRenderPending();
      scheduleNodeGraphLiveParameterSync();
      return;
    }
  }
  const domainRaw = Number(slider?.dataset?.domainValue);
  syncNodeGraphPatchParameterFromSlider(slider, {
    domainValue: Number.isFinite(domainRaw) ? domainRaw : undefined,
    record: true,
    status,
  });
  markNodeGraphRenderPending();
  scheduleNodeGraphLiveParameterSync();
}

function nodeSliderCtrlClickDefaultValue(slider) {
  const abs = Number(slider?.dataset?.paramDefault);
  if (Number.isFinite(abs)) {
    return abs;
  }
  const ui = Number(slider?.dataset?.default);
  return Number.isFinite(ui) ? ui : NaN;
}

function setNodeSliderValue(slider, value, options = {}) {
  if (options.bypassGradientSnap === true && slider?.dataset) slider.dataset.gradientBypassSnap = "1";
  const valueSink = nodeSliderValueSink(slider);
  if (valueSink) {
    const domain = normalizeNodeSliderValue(slider, value);
    slider.dataset.domainValue = String(domain);
    slider.value = String(domain);
    const applied = Number(typeof valueSink.set === "function" ? valueSink.set(domain, options) : domain);
    if (Number.isFinite(applied) && applied !== domain) {
      // The sink held its own limit: keep the value there and move each live
      // drag's anchor so motion back off the limit responds at once.
      const shift = nodeSliderTravelFromValue(slider, applied) - nodeSliderTravelFromValue(slider, domain);
      slider.dataset.domainValue = String(applied);
      slider.value = String(applied);
      if (Number.isFinite(shift)) {
        for (const drag of nodeGraphSliderDrags.values()) {
          if (drag.slider === slider) {
            drag.startTravel += shift;
          }
        }
      }
    }
    return;
  }
  if (window.soemdspPerformMode && window.soemdspPerform && typeof window.soemdspPerform._handleControllerWrite === "function") {
    const nodeId = window.soemdspPerform._nodeIdFromSlider
      ? window.soemdspPerform._nodeIdFromSlider(slider)
      : String(slider?.dataset?.node || "").trim();
    const pluginId = nodeId && window.soemdspPerform._pluginIdForNodeId
      ? window.soemdspPerform._pluginIdForNodeId(nodeId)
      : null;
    if (pluginId != null) {
      const phase = options?.performPhase || "set";
      const open = window.soemdspPerform._openGestures?.has(pluginId);
      const dragCommit = options?.interaction === "drag" && !open && phase === "set";
      if (window.soemdspPerform._handleControllerWrite(nodeId, value, phase, { dragCommit })) {
        return;
      }
    }
  }
  // An edited gradient stop (HP-24) takes moves of its outlined sliders first, then a Pitch Mutator lane.
  const intercepted = (typeof nodeGraphGradientModuleInterceptSlider === "function"
    && nodeGraphGradientModuleInterceptSlider(slider, value, { ...options, commit: false }))
    || (typeof nodeGraphGradientMaybeInterceptSlider === "function"
    && nodeGraphGradientMaybeInterceptSlider(slider, value, { ...options, commit: false }))
    || (typeof pitchMutatorMaybeInterceptSlider === "function"
    && pitchMutatorMaybeInterceptSlider(slider, value, { ...options, commit: false }));
  if (intercepted) {
    if (slider.dataset.gradientPendingCaptured === "1" || slider.dataset.gradientEditHeld === "1") {
      if (typeof syncNodeSliderReadout === "function") syncNodeSliderReadout(slider);
      return;
    }
    if (options.interaction === "drag") {
      scheduleNodeSliderReadoutUpdate(slider, Number(slider.dataset.domainValue));
    } else if (typeof syncNodeSliderReadout === "function") {
      syncNodeSliderReadout(slider);
    }
    return;
  }
  const isDrag = options.interaction === "drag";
  const domain = normalizeNodeSliderValue(slider, value);
  slider.dataset.domainValue = String(domain);
  // Drag values stay in track; typed/non-drag may exceed min/max for the thumb.
  const thumb = isDrag || typeof nodeSliderThumbDisplayValue !== "function"
    ? domain
    : nodeSliderThumbDisplayValue(slider, domain);
  slider.value = String(thumb);
  // Frame-gate painted readout work during drag. The patch + live engine must
  // still see every domain write: flushNodeSliderReadoutUpdates only paints the
  // thumb/readout — it does NOT write the patch. Skipping patch here made
  // mid-frame moves vanish from audio and snap the value on the next touch.
  const alreadyPending = isDrag && nodeGraphMvp?._pendingReadoutUpdates?.has(slider);
  if (isDrag) {
    scheduleNodeSliderReadoutUpdate(slider, domain);
  } else {
    syncNodeSliderReadout(slider);
  }
  // Tension/smoothing/steps on graph modules must refresh the face every
  // pointer move (not once per rAF), otherwise the curve / step grid only
  // jumps on mouse-up / next-frame flush.
  const graphCurveLiveParam = isDrag && (
    slider?.dataset?.param === "tension" ||
    slider?.dataset?.param === "smoothingMode" ||
    slider?.dataset?.param === "steps" ||
    slider?.dataset?.param === "segmentShape" ||
    slider?.dataset?.param === "skewOffset" || slider?.dataset?.param === "curveOffset"
  );
  // Always write domain into the patch (live sync reads from patch, rAF-coalesced).
  syncNodeGraphPatchParameterFromSlider(slider, {
    domainValue: domain,
    interaction: options.interaction,
    deferAutosave: isDrag,
    // Drag defers heavy UI; non-drag keeps the full sync path.
    deferUi: isDrag,
    // Mid-frame drag: still write domain, skip graph-face side effects.
    // Graph curve params need every sample for live face animation.
    skipGraphFace: alreadyPending && !graphCurveLiveParam,
    bypassSmoothing: Boolean(options.bypassSmoothing),
  });
  if (isDrag && slider?.dataset?.param === "bpm") {
    if (typeof paintNodeGraphTransportBpmFacesForNode === "function") {
      paintNodeGraphTransportBpmFacesForNode(slider.dataset.node);
    }
  }
  // Do not kick the shared scope compositor on drag. Waterfalls already paint
  // from the live loop; a single param is not a full-trace invalidate.
  // Graph curve faces update via skipGraphFace=false above. Knob/slider/LCD
  // faces update in flushNodeSliderReadoutUpdates (parameter-visual).
  if (isDrag) {
    scheduleNodeSliderDragAutosave();
  } else {
    syncNodeGraphFilterCurveDisplays();
    syncNodeGraphGhostSliders();
    markNodeGraphRenderPending();
  }
  // Always schedule (coalesced) so the pending live flush sees the latest patch.
  scheduleNodeGraphLiveParameterSync();
  // Module levels ↔ bottom toolbar 🔊 mirrors.
  const nodeType = slider.closest?.(".dsp-node")?.dataset?.nodeType;
  const param = slider?.dataset?.param;
  if (
    !nodeGraphMvp?._outputVolumeMirrorLock
    && param === "volume"
    && nodeType === "output"
    && typeof syncNodeGraphLiveOutputVolumeFromOutputModule === "function"
  ) {
    syncNodeGraphLiveOutputVolumeFromOutputModule();
  }
  if (
    !nodeGraphMvp?._inputVolumeMirrorLock
    && (param === "amplitude" || param === "level")
    && nodeType === "audioInput"
    && typeof syncNodeGraphLiveInputVolumeFromInputModule === "function"
  ) {
    syncNodeGraphLiveInputVolumeFromInputModule();
  }
}

function nodeSliderSegmentValueFromPointer(slider, surface, clientX) {
  const choices = parseNodeMetadataChoices(slider.dataset.choices);
  if (!choices.length) {
    return null;
  }
  const rect = surface.getBoundingClientRect();
  const width = Math.max(1, nodeSliderElementLayoutWidth(surface));
  const scale = nodeSliderElementVisualScale(surface);
  const progress = clampNodeSliderValue(((clientX - rect.left) / scale) / width, 0, 0.999999);
  const index = Math.min(choices.length - 1, Math.floor(progress * choices.length));
  return typeof nodeSliderChoiceValueFromIndex === "function"
    ? nodeSliderChoiceValueFromIndex(slider, index)
    : Number(slider.min) + index;
}

function setNodeChoiceSliderFromPointer(slider, surface, clientX, options = {}) {
  const value = nodeSliderSegmentValueFromPointer(slider, surface, clientX);
  if (!Number.isFinite(value)) {
    return false;
  }
  const current = Number(slider.value);
  if (Number.isFinite(current) && Math.round(current) === Math.round(value)) {
    return false;
  }
  setNodeSliderValue(slider, value, options);
  return true;
}

// Pointer Lock ("hide mouse while dragging") was removed app-wide -- the
// browser's own "press Esc to show your cursor" permission chrome could
// swallow the mouseup/steal focus mid-drag, which was breaking slider
// dragging outright. Dragging now always uses the plain absolute-position
// path below (see dragNodeSlider), with screen-edge wraparound
// (wrapNodeSliderDragAtScreenEdge) standing in for "infinite drag".
function clearNodeSliderDragCursorState() {
  nodeGraphDragDotEnd();
  if (typeof nodeGraphRangeCursorClearDrag === "function") nodeGraphRangeCursorClearDrag();
}

// Drag dot: one opt-in for every value drag. body.node-slider-dragging shows
// the slider-drag-dot cursor (styles.css); the surface gets value-dragging.
// Safe to call twice; End without a surface only clears the body class.
function nodeGraphDragDotBegin(surface) {
  surface?.classList?.add("value-dragging");
  document.body.classList.add("node-slider-dragging");
}

function nodeGraphDragDotEnd(surface) {
  surface?.classList?.remove("value-dragging");
  document.body.classList.remove("node-slider-dragging");
}

// Shared adjust / drag / resize cursor: the app mouse-dot
// (`--node-adjust-cursor` in styles.css). Use this instead of
// left-right, up-down, diagonal, or all-direction arrow cursors.
function nodeGraphAdjustCursor() {
  return "var(--node-adjust-cursor)";
}

// Safety net: nodeGraphMvp.sliderDragging (with nodeGraphSliderDrags, one
// drag per pointer) gates beginNodeSliderDrag and is
// ONLY ever cleared by endNodeSliderDrag, which only runs from a
// pointerup/pointercancel/mouseup event. If one of those events is ever
// missed -- e.g. the OS/browser steals the mouseup while showing its
// pointer-lock permission/notification chrome, or the window loses focus
// mid-drag for any other reason -- this flag stays stuck true forever,
// which silently disables dragging on EVERY slider in the app, not just
// the one that was mid-drag. Force-clearing on blur/tab-hide turns that
// unrecoverable, session-wide failure into, at worst, one cancelled drag.
// Every live value drag, keyed by pointerId (a drag begun from an event
// without one, e.g. a bare mousedown, uses "mouse"). Each finger drives its
// own surface; nodeGraphMvp.sliderDragging stays the newest live drag for the
// callers that only ask "is a drag running?" or read the one just begun.
// The mouse is one pointer, so a mouse drag is always the only drag.
const nodeGraphSliderDrags = new Map();

function nodeSliderDragKey(pointerId) {
  return pointerId === undefined || pointerId === null ? "mouse" : pointerId;
}

/** All live drags, oldest first. */
function nodeGraphSliderActiveDrags() {
  return [...nodeGraphSliderDrags.values()];
}

/** The live drag on a surface, or null. */
function nodeSliderDragForSurface(surface) {
  if (!surface) {
    return null;
  }
  for (const drag of nodeGraphSliderDrags.values()) {
    if (drag.surface === surface) {
      return drag;
    }
  }
  return null;
}

/**
 * The drag an event belongs to: its pointer's drag; a pointer-less event
 * (mousemove / mouseup, forced end) goes to the newest drag, as before.
 */
function nodeSliderDragForEvent(event) {
  const pointerId = event?.pointerId;
  if (pointerId !== undefined && pointerId !== null) {
    return nodeGraphSliderDrags.get(pointerId) || nodeGraphSliderDrags.get("mouse") || null;
  }
  return nodeGraphMvp.sliderDragging || null;
}

function forceEndNodeSliderDrag(reason) {
  // Every finger's drag ends (blur / tab hidden reach no pointerup at all).
  for (const drag of nodeGraphSliderActiveDrags()) {
    nodeGraphSliderDebugTrace("slider drag force-ended", { reason, sliderId: drag.slider?.id || null });
    endNodeSliderDrag({ pointerId: drag.pointerId ?? undefined }, drag);
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("blur", () => forceEndNodeSliderDrag("window blur"));
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      forceEndNodeSliderDrag("tab hidden");
    }
  });
}

function nodeSliderValueFromPointer(slider, surface, clientX, clientY) {
  return nodeSliderValueFromPointerTravel(
    slider,
    nodeSliderTravelFromPointer(slider, surface, clientX, clientY),
  );
}

function nodeSliderFineTuneScale(event) {
  return typeof nodeGraphNumericDragMultiplier === "function"
    ? nodeGraphNumericDragMultiplier(event)
    : 1;
}

function nodeSliderKeyboardStep(slider, event) {
  const choices = parseNodeMetadataChoices(slider?.dataset?.choices || "");
  if (
    nodeSliderShouldDisplayChoices(slider) &&
    nodeSliderShouldDivideChoicesVisibly(slider) &&
    choices.length > 0
  ) {
    return 1;
  }
  const declaredStep = Number(slider?.dataset?.step);
  if (Number.isFinite(declaredStep) && declaredStep > 0) {
    return declaredStep * (event.shiftKey ? 10 : 1) * (event.ctrlKey || event.metaKey ? 0.1 : 1);
  }
  const min = Number(slider?.min);
  const max = Number(slider?.max);
  const range = Number.isFinite(max - min) && max > min ? max - min : 1;
  return range * (event.shiftKey ? 0.1 : 0.01) * (event.ctrlKey || event.metaKey ? 0.1 : 1);
}

// ── Plain <input type="range"/"number"> modifier parity ──────────────────
//
// Module face sliders are a custom widget (.node-slider-readout → hidden
// input). Native Display Settings ranges cannot reuse that surface, but they
// MUST share the same modifier vocabulary:
//
//   ctrl/cmd + click          reset to default (nodeGraphNumericResetClickModifier)
//   alt + click               jump to pointer and snap smoother
//   then drag                 same as a normal click-drag (smoothing on)
//   travel                    NODE_GRAPH_DISPLAY_SETTINGS_TRAVEL_PX per full range
//   shift / ctrl / cmd        fine   (nodeGraphNumericDragMultiplier)
//   wheel                     never changes the value (APP_POLICY §21c)
//
// Range drag is relative (like beginNodeSliderDrag), not browser thumb-jump,
// so holding Ctrl while dragging fine-tunes instead of resetting / snapping.
// Opt-in numberDrag number fields drag the same way once the pointer moves
// (a still click keeps the caret for typing; Ctrl/Cmd+click resets on release).
// toControl / fromControl let a field drag in a warped control space (Skew
// taper) while the field keeps showing and storing the real value.
let nodeGraphNativeRangeDrag = null;

function nodeGraphNativeRangeBaseStep(input) {
  const declared = Number(input?.dataset?.step);
  if (Number.isFinite(declared) && declared > 0) {
    return declared;
  }
  const min = Number(input?.min);
  const max = Number(input?.max);
  const span = Number.isFinite(max - min) && max > min ? (max - min) : 1;
  return span * 0.01;
}

function nodeGraphNativeRangeSpan(input) {
  const min = Number(input?.min);
  const max = Number(input?.max);
  if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
    return { min, max, span: max - min };
  }
  return { min: 0, max: 1, span: 1 };
}

function bindNodeGraphNativeSliderModifiers(input, defaultValue, options = {}) {
  if (!input || input.dataset.nativeSliderModifiersBound === "true") {
    return;
  }
  input.dataset.nativeSliderModifiersBound = "true";
  const toControl = typeof options.toControl === "function" ? options.toControl : (value) => value;
  const fromControl = typeof options.fromControl === "function" ? options.fromControl : (value) => value;
  const numberDrag = input.type !== "range" && options.numberDrag === true;
  const fallback = Number(defaultValue);
  if (Number.isFinite(fallback)) {
    input.dataset.default = String(fallback);
  } else if (!Number.isFinite(Number(input.dataset.default))) {
    const current = Number(input.value);
    if (Number.isFinite(current)) {
      input.dataset.default = String(current);
    }
  }
  // Keep nominal step in dataset; range attribute becomes continuous so fine
  // nudges are not snapped away (e.g. hue step="1" + ctrl 0.1).
  const declaredStep = Number(input.step);
  if (Number.isFinite(declaredStep) && declaredStep > 0) {
    input.dataset.step = String(declaredStep);
  }
  if (input.type === "range") {
    input.step = "any";
  }

  const wraps = () => input.dataset.wraparound === "true";
  const clamp = (value) => {
    const { min, max } = nodeGraphNativeRangeSpan(input);
    let next = value;
    if (Number.isFinite(min)) next = Math.max(min, next);
    if (Number.isFinite(max)) next = Math.min(max, next);
    return next;
  };
  const bound = (value) => {
    if (!wraps()) {
      return clamp(value);
    }
    const { min, max } = nodeGraphNativeRangeSpan(input);
    return typeof wrapNodeSliderValue === "function"
      ? wrapNodeSliderValue(value, min, max)
      : clamp(value);
  };
  const emit = (value, { inputOnly = false } = {}) => {
    input.value = String(value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (!inputOnly) {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  };
  const fineScale = (event) => (
    typeof nodeSliderFineTuneScale === "function"
      ? nodeSliderFineTuneScale(event)
      : (typeof nodeGraphNumericDragMultiplier === "function"
        ? nodeGraphNumericDragMultiplier(event)
        : 1)
  );
  const nudge = (event, direction) => {
    const step = nodeGraphNativeRangeBaseStep(input) * fineScale(event);
    const current = Number(input.value);
    if (!Number.isFinite(current) || !Number.isFinite(step)) {
      return;
    }
    emit(Number(bound(current + step * direction).toFixed(6)));
  };
  const endDrag = (event) => {
    const drag = nodeGraphNativeRangeDrag;
    if (!drag || drag.input !== input) {
      return;
    }
    if (
      drag.pointerId !== null
      && event?.pointerId !== undefined
      && drag.pointerId !== event.pointerId
    ) {
      return;
    }
    if (drag.pending && !drag.resetClick) {
      // Still click on a numberDrag field: caret only, no value change.
      nodeGraphNativeRangeDrag = null;
      if (event?.pointerId !== undefined && input.hasPointerCapture?.(event.pointerId)) {
        try { input.releasePointerCapture(event.pointerId); } catch (_error) { /* ignore */ }
      }
      return;
    }
    if (event?.pointerId !== undefined && input.hasPointerCapture?.(event.pointerId)) {
      try { input.releasePointerCapture(event.pointerId); } catch (_error) { /* ignore */ }
    }
    nodeGraphNativeRangeDrag = null;
    if (drag.resetClick && event?.type !== "pointercancel") {
      emit(clamp(drag.resetValue));
      return;
    }
    // Final change event for commit-on-change listeners.
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const reanchorDrag = (drag, event) => {
    drag.startX = event.clientX;
    drag.startY = event.clientY;
    drag.startValue = Number(input.value);
    drag.fineScale = fineScale(event);
  };

  input.addEventListener("pointerdown", (event) => {
    if (event.button > 0) {
      return;
    }
    if (typeof nodeGraphNumericModifierReserved === "function" && nodeGraphNumericModifierReserved(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const resetValue = typeof nodeSliderCtrlClickDefaultValue === "function"
      ? nodeSliderCtrlClickDefaultValue(input)
      : Number(input.dataset.paramDefault ?? input.dataset.default);
    const resetClick = nodeGraphNumericResetClickModifier(event) && Number.isFinite(resetValue);
    // Number fields keep native caret / select behavior; Ctrl/Cmd+click resets at once.
    if (input.type !== "range" && !numberDrag) {
      if (resetClick) {
        emit(clamp(resetValue));
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    const { min, max, span } = nodeGraphNativeRangeSpan(input);
    if (numberDrag) {
      // Pending until the pointer moves; no preventDefault so a click can type.
      nodeGraphNativeRangeDrag = {
        input,
        pointerId: event.pointerId ?? null,
        startX: event.clientX,
        startY: event.clientY,
        startValue: Number(input.value),
        fineScale: fineScale(event),
        travelWidth: NODE_GRAPH_DISPLAY_SETTINGS_TRAVEL_PX,
        span,
        min,
        resetClick,
        resetValue,
        pending: true,
      };
      if (resetClick) {
        event.preventDefault();
      }
      if (event.pointerId !== undefined) {
        try { input.setPointerCapture(event.pointerId); } catch (_error) { /* ignore */ }
      }
      event.stopPropagation();
      return;
    }
    const rect = input.getBoundingClientRect();
    // Same travel as Display Settings number fields: 220 screen px per full range.
    const travelWidth = NODE_GRAPH_DISPLAY_SETTINGS_TRAVEL_PX;
    // Alt click = jump to pointer and snap smoother (same as module face sliders).
    const jumpToPointer = event.altKey && !(event.shiftKey && (event.ctrlKey || event.metaKey));
    if (jumpToPointer && travelWidth > 0) {
      const t = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width || 0)));
      emit(clamp(fromControl(min + t * span)), { inputOnly: true });
      const nodeId = input.closest?.(".dsp-node")?.dataset?.node;
      const paramKey = input.dataset?.param;
      if (nodeId && paramKey && typeof nodeGraphRequestControllerParamSnap === "function") {
        nodeGraphRequestControllerParamSnap(nodeId, paramKey);
      }
    }
    nodeGraphNativeRangeDrag = {
      input,
      pointerId: event.pointerId ?? null,
      startX: event.clientX,
      startY: event.clientY,
      startValue: Number(input.value),
      fineScale: fineScale(event),
      travelWidth,
      span,
      min,
      // Ctrl/Cmd press: release without moving = reset (shared rule with
      // Display Settings fields); moving turns it into a fine drag.
      resetClick,
      resetValue,
    };
    try {
      input.focus({ preventScroll: true });
    } catch (_error) {
      input.focus?.();
    }
    if (event.pointerId !== undefined) {
      try { input.setPointerCapture(event.pointerId); } catch (_error) { /* ignore */ }
    }
    // Own the drag — block browser thumb absolute jump.
    event.preventDefault();
    event.stopPropagation();
  });

  input.addEventListener("pointermove", (event) => {
    const drag = nodeGraphNativeRangeDrag;
    if (!drag || drag.input !== input) {
      return;
    }
    if (
      drag.pointerId !== null
      && event.pointerId !== undefined
      && drag.pointerId !== event.pointerId
    ) {
      return;
    }
    if (drag.resetClick) {
      if (!nodeGraphPointerDragExceededMoveThreshold(drag.startX, drag.startY, event.clientX, event.clientY, 2)) {
        event.preventDefault();
        return;
      }
      drag.resetClick = false;
    }
    if (drag.pending) {
      if (!nodeGraphPointerDragExceededMoveThreshold(drag.startX, drag.startY, event.clientX, event.clientY, 2)) {
        return;
      }
      drag.pending = false;
      input.blur?.();
      reanchorDrag(drag, event);
      event.preventDefault();
      return;
    }
    const scale = fineScale(event);
    if (scale !== drag.fineScale) {
      reanchorDrag(drag, event);
      event.preventDefault();
      return;
    }
    const travelDelta = typeof nodeGraphPointerDragTravelDelta === "function"
      ? nodeGraphPointerDragTravelDelta(
        drag.startX,
        drag.startY,
        event.clientX,
        event.clientY,
        drag.travelWidth,
        drag.fineScale,
      )
      : ((((event.clientX - drag.startX) + (drag.startY - event.clientY)) / drag.travelWidth)
        * drag.fineScale);
    const next = bound(fromControl(toControl(drag.startValue) + travelDelta * drag.span));
    emit(Number(next.toFixed(6)), { inputOnly: true });
    if (!wraps() && (next <= drag.min || next >= drag.min + drag.span)) {
      reanchorDrag(drag, event);
    }
    event.preventDefault();
  });

  input.addEventListener("pointerup", endDrag);
  input.addEventListener("pointercancel", endDrag);
  input.addEventListener("lostpointercapture", () => {
    if (nodeGraphNativeRangeDrag?.input === input) {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      nodeGraphNativeRangeDrag = null;
    }
  });

  input.addEventListener("keydown", (event) => {
    const isArrow = event.key === "ArrowUp" || event.key === "ArrowRight"
      || event.key === "ArrowDown" || event.key === "ArrowLeft";
    if (!isArrow) {
      return;
    }
    const wrap = wraps();
    // Number fields keep left/right for the caret. Range inputs, and
    // wraparound number fields on up/down, use the same nudge as drag.
    if (input.type !== "range" && !wrap) {
      return;
    }
    if (input.type !== "range" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      return;
    }
    event.preventDefault();
    nudge(event, (event.key === "ArrowUp" || event.key === "ArrowRight") ? 1 : -1);
  });
}

/** Bind every native range/number under a Display Settings (or similar) host. */
function bindNodeGraphNativeSliderModifiersIn(root, defaultsByKey = null) {
  if (!root?.querySelectorAll) {
    return;
  }
  for (const input of root.querySelectorAll('input[type="range"], input[type="number"]')) {
    let fallback = Number(input.dataset.default);
    if (!Number.isFinite(fallback) && defaultsByKey && typeof defaultsByKey === "object") {
      for (const attr of input.getAttributeNames?.() || []) {
        if (!attr.startsWith("data-") || attr === "data-default" || attr === "data-step") {
          continue;
        }
        const key = input.getAttribute(attr);
        if (key && Object.prototype.hasOwnProperty.call(defaultsByKey, key)) {
          fallback = Number(defaultsByKey[key]);
          break;
        }
      }
    }
    bindNodeGraphNativeSliderModifiers(input, fallback);
  }
}

function nodeGraphKnobFaceIsSliderLook(face) {
  return Boolean(
    face?.classList?.contains("is-slider-look")
    || face?.dataset?.knobLook === "slider"
    || face?.dataset?.nodeType === "pluginSlider",
  );
}

/** Circular hit for a knob dial: the GL face's dial hit span (layout rect). */
function nodeGraphCircularKnobHitElement(host) {
  if (!host) {
    return null;
  }
  return host.querySelector(":scope > .node-controller-face-hit") || host;
}

/** Visible knob circle in screen pixels — drag min→max spans this, not the plate. */
function nodeSliderKnobDragMetrics(surface) {
  // Generic drag surface (Pitch Mod Wheel): the element's own box on its axis.
  const axis = surface?.dataset?.sliderDragSurface;
  if (axis === "vertical" || axis === "horizontal") {
    const rect = surface.getBoundingClientRect?.();
    if (!rect || !(rect.width > 1) || !(rect.height > 1)) {
      return null;
    }
    // data-slider-drag-span: pixels for the full range (small fields stay usable).
    const span = Number(surface.dataset.sliderDragSpan);
    const travelWidth = span > 0 ? span : (axis === "vertical" ? rect.height : rect.width);
    return { rect, travelWidth: Math.max(8, travelWidth), visualScale: 1, axis };
  }
  if (!surface?.classList?.contains("node-knob-face")) {
    return null;
  }
  if (nodeGraphKnobFaceIsSliderLook(surface)) {
    const bar = surface.querySelector(":scope > .node-controller-face-hit") || surface;
    const rect = bar.getBoundingClientRect?.();
    if (!rect || !(rect.width > 2) || !(rect.height > 1)) {
      return null;
    }
    return { rect, travelWidth: Math.max(8, rect.width), visualScale: 1 };
  }
  const el = nodeGraphCircularKnobHitElement(surface) || surface;
  const rect = el.getBoundingClientRect?.();
  if (!rect || !(rect.width > 2) || !(rect.height > 2)) {
    return null;
  }
  const span = Math.max(8, Math.min(rect.width, rect.height));
  return { rect, travelWidth: span, visualScale: 1 };
}

function nodeGraphPointInCircularKnob(host, clientX, clientY) {
  const el = nodeGraphCircularKnobHitElement(host);
  if (!el) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  const rx = rect.width / 2;
  const ry = rect.height / 2;
  if (!(rx > 0) || !(ry > 0)) {
    return false;
  }
  const dx = clientX - (rect.left + rx);
  const dy = clientY - (rect.top + ry);
  const r = Math.min(rx, ry);
  return (dx * dx) + (dy * dy) <= (r * r);
}

function nodeGraphResetSliderSurface(surface) {
  const slider = document.getElementById(surface?.dataset?.sliderTarget || "");
  const reset = nodeSliderCtrlClickDefaultValue(slider);
  if (!slider || !Number.isFinite(reset)) return false;
  const nodeId = slider.closest?.(".dsp-node")?.dataset?.node;
  const node = nodeId && typeof nodeGraphPatchNode === "function" ? nodeGraphPatchNode(nodeId) : null;
  const bypassGradientSnap = node?.type === "gradient" && slider.dataset?.param === "playhead";
  setNodeSliderValue(slider, reset, { interaction: "drag", bypassGradientSnap });
  commitNodeSliderDragValue(slider, "parameter reset to default");
  return true;
}

/** True if `el` is a surface that drives a range slider via data-slider-target. */
function nodeSliderIsDragSurface(el) {
  return Boolean(
    el?.classList?.contains("node-slider-readout")
    || el?.classList?.contains("node-knob-face")
    || el?.classList?.contains("node-plugin-slider-face")
    || el?.classList?.contains("node-transport-bpm-face")
    || el?.dataset?.sliderDragSurface,
  );
}

/**
 * The one binding for a face that drives a parameter like the Bias readout
 * (Knob face, Slider face, Pitch Mod Wheel): press, drag, release and keys go
 * through beginNodeSliderDrag, so every surface gets the same modifiers:
 *   click-drag            relative from the current value (never jumps)
 *   alt + click           jump to the pointer, then drag relative
 *   shift or ctrl/cmd     fine drag (x0.1), shift + ctrl/cmd finer (x0.01)
 *   ctrl/cmd + click      reset to default
 *   double-click          type-in (unless data-slider-type-in="off")
 *   touch                 relative drag; double-tap resets, long hold types in
 * Generic surfaces opt in with data-slider-target (the slider id) and
 * data-slider-drag-surface="vertical" | "horizontal" (travel axis for the
 * span and the Alt jump). data-slider-spring="default" returns the value to
 * its default on release. Returns false when already bound.
 */
function bindNodeSliderDragSurface(surface) {
  if (!surface || surface.dataset.sliderDragBound === "true") {
    return false;
  }
  surface.dataset.sliderDragBound = "true";
  surface.addEventListener("pointerdown", beginNodeSliderDrag);
  surface.addEventListener("mousedown", beginNodeSliderDrag);
  surface.addEventListener("lostpointercapture", endNodeSliderDrag);
  surface.addEventListener("keydown", stepNodeSliderFromKeyboard);
  return true;
}

/**
 * Resolve the drag surface for a pointer/keyboard event.
 * Knob face mirrors Bias `.node-slider-readout` (same modifiers + path).
 */
function nodeSliderDragSurfaceFromEvent(event) {
  if (nodeSliderIsDragSurface(event?.currentTarget)) {
    return event.currentTarget;
  }
  const direct = event?.target?.closest?.(
    ".node-slider-readout, .node-knob-face, .node-plugin-slider-face, .node-transport-bpm-face, [data-slider-drag-surface]",
  );
  if (direct) {
    return direct;
  }
  // Padding and the gap between parameter rows belong to the parameter, not module drag.
  if (event?.target?.closest?.(".node-port, .node-param-port")) {
    return null;
  }
  const row = event?.target?.closest?.(".node-parameter-row");
  return row?.querySelector?.(".node-slider-readout") || null;
}

/** Type-in edit for a surface (knob face → face overlay; plugin face → body readout). */
function beginNodeSliderSurfaceEdit(surface) {
  if (!surface) {
    return;
  }
  if (typeof nodeGraphPatchIsLocked === "function" && nodeGraphPatchIsLocked()) {
    return;
  }
  // A value-sink field opens its own type-in.
  const sinkSlider = document.getElementById(surface.dataset?.sliderTarget || "");
  const valueSink = nodeSliderValueSink(sinkSlider);
  if (valueSink) {
    if (typeof valueSink.edit === "function") {
      valueSink.edit(surface);
    }
    return;
  }
  // Knob: face-local type-in (canvas-safe). Never the Bias body row readout.
  if (surface.classList.contains("node-knob-face")) {
    if (typeof beginNodeGraphKnobFaceValueEdit === "function") {
      beginNodeGraphKnobFaceValueEdit(surface);
    }
    return;
  }
  if (typeof beginNodeSliderReadoutEdit !== "function") {
    return;
  }
  if (
    surface.classList.contains("node-plugin-slider-face")
    || surface.classList.contains("node-transport-bpm-face")
  ) {
    if (typeof beginNodeSliderFaceValueEdit === "function" && beginNodeSliderFaceValueEdit(surface)) {
      return;
    }
    const sliderId = String(surface.dataset.sliderTarget || "").trim();
    if (!sliderId) {
      return;
    }
    let linked = document.querySelector(
      `.node-slider-readout[data-slider-target="${CSS.escape(sliderId)}"]`,
    );
    if (!linked) {
      const slider = document.getElementById(sliderId);
      linked = slider?.closest?.("label")?.querySelector?.(".node-slider-readout") || null;
    }
    if (linked) {
      beginNodeSliderReadoutEdit(linked);
    }
    return;
  }
  beginNodeSliderReadoutEdit(surface);
}

function stepNodeSliderFromKeyboard(event) {
  // Type-in / caret: leave arrow keys to the editor.
  const typeIn = event?.target;
  if (typeIn && (typeIn.tagName === "INPUT" || typeIn.tagName === "TEXTAREA" || typeIn.isContentEditable)) {
    return false;
  }
  const surface = nodeSliderDragSurfaceFromEvent(event);
  const slider = document.getElementById(surface?.dataset?.sliderTarget || "");
  if (!surface || !slider) {
    return false;
  }

  const keySteps = {
    ArrowDown: -1,
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: 1,
    PageDown: -10,
    PageUp: 10,
  };
  const min = Number(slider.min);
  const max = Number(slider.max);
  const current = nodeSliderDomainForTravel(slider);
  let nextValue = current;
  if (event.key === "Home") {
    nextValue = min;
  } else if (event.key === "End") {
    nextValue = max;
  } else if (Object.hasOwn(keySteps, event.key)) {
    const delta = keySteps[event.key] * nodeSliderKeyboardStep(slider, event);
    nextValue = nodeSliderUsesContourTaper(slider)
      ? nodeSliderValueFromTravel(slider, nodeSliderTravelFromValue(slider, current) + delta / (max - min))
      : current + delta;
  } else {
    return false;
  }

  if (event.key !== "Home" && event.key !== "End"
      && typeof nodeSliderShouldWraparound === "function"
      && nodeSliderShouldWraparound(slider)
      && typeof wrapNodeSliderValue === "function") {
    const lo = Number.isFinite(min) ? min : 0;
    const hi = Number.isFinite(max) && max > lo ? max : lo + 1;
    nextValue = wrapNodeSliderValue(nextValue, lo, hi);
  }

  setNodeSliderValue(slider, quantizeNodeSliderDragValue(slider, nextValue));
  if (nodeSliderValueSink(slider)) {
    commitNodeSliderDragValue(slider);
  } else {
    syncNodeGraphPatchParameterFromSlider(slider, {
      record: true,
      status: "parameter changed",
    });
  }
  event.preventDefault();
  event.stopPropagation();
  return true;
}

function nodeSliderDomainForTravel(slider) {
  const fromDomain = Number(slider?.dataset?.domainValue);
  if (Number.isFinite(fromDomain)) {
    return fromDomain;
  }
  const fromValue = Number(slider?.value);
  return Number.isFinite(fromValue) ? fromValue : 0;
}

function reanchorNodeSliderDragAtPointer(drag, event) {
  // Re-anchor from domain (not the clamped HTML thumb) so relative drag stays
  // continuous for values outside min/max.
  drag.startTravel = nodeSliderTravelFromValue(drag.slider, nodeSliderDomainForTravel(drag.slider));
  drag.startX = event.clientX;
  drag.startY = event.clientY;
  if (drag.integerPixelStep) {
    drag.startDomain = nodeSliderDomainForTravel(drag.slider);
  }
}

function nodeGraphMetronomeFaceUnit(surface, event) {
  const rect = surface.getBoundingClientRect();
  const w = Math.max(1, rect.width || 1);
  const h = Math.max(1, rect.height || 1);
  const u = (event.clientX - rect.left) / w;
  const v = (rect.bottom - event.clientY) / h;
  return Math.max(0, Math.min(1, (u + v) * 0.5));
}

const NODE_SLIDER_WRAP_MARGIN = 30;
function wrapNodeSliderDragAtScreenEdge(drag, event) {
  const x = event.clientX;
  const y = event.clientY;
  const { innerWidth: w, innerHeight: h } = window;
  if (x > NODE_SLIDER_WRAP_MARGIN && x < w - NODE_SLIDER_WRAP_MARGIN &&
      y > NODE_SLIDER_WRAP_MARGIN && y < h - NODE_SLIDER_WRAP_MARGIN) {
    return;
  }
  reanchorNodeSliderDragAtPointer(drag, event);
}

function nodeSliderValueAtPointer(slider, surface, event) {
  if (!slider || !surface || !event) {
    return NaN;
  }
  return nodeSliderShouldDisplayChoices(slider) && nodeSliderShouldDivideChoicesVisibly(slider)
    ? nodeSliderSegmentValueFromPointer(slider, surface, event.clientX)
    : nodeSliderValueFromPointer(slider, surface, event.clientX, event.clientY);
}

function setNodeSliderValueAtPointer(slider, surface, event, options = {}) {
  const value = nodeSliderValueAtPointer(slider, surface, event);
  if (!Number.isFinite(value)) {
    return false;
  }
  // Alt absolute jump: set domain and snap smoother for this write only.
  setNodeSliderValue(slider, quantizeNodeSliderDragValue(slider, value), {
    ...options,
    bypassSmoothing: options.bypassSmoothing !== false,
  });
  return true;
}

/** True when every live drag is a touch/pen pointer (none from the mouse). */
function nodeGraphActiveDragsAreTouch() {
  for (const drag of nodeGraphSliderDrags.values()) {
    if (drag.pointerType === "mouse" || typeof drag.pointerId !== "number") {
      return false;
    }
  }
  return nodeGraphSliderDrags.size > 0;
}

function beginNodeSliderDrag(event) {
  // Multi-touch: another finger may start its own drag on another surface.
  // A mouse press (or a bare mousedown) still waits for any drag to end, and
  // nothing joins a running mouse drag, so the mouse stays one pointer.
  const activeDrag = nodeGraphMvp.sliderDragging;
  const extraTouch = Boolean(activeDrag)
    && event.button <= 0
    && typeof event.pointerId === "number"
    && event.pointerType !== "mouse"
    && !nodeGraphSliderDrags.has(event.pointerId)
    && nodeGraphActiveDragsAreTouch();
  if (extraTouch) {
    const surfaceInUse = nodeSliderDragForSurface(nodeSliderDragSurfaceFromEvent(event));
    if (surfaceInUse) {
      // A second finger on a surface already being dragged: the first keeps it.
      event.preventDefault();
      event.stopPropagation();
      return;
    }
  }
  if ((activeDrag && !extraTouch) || event.button > 0) {
    // If sliderDragging is already set, EVERY slider ignores pointerdown
    // until it clears -- if the drag that set it never reaches
    // endNodeSliderDrag (e.g. its pointerup/mouseup got swallowed
    // somewhere), this single stuck flag silently breaks dragging on every
    // slider in the app, not just the one being dragged. Tracing this
    // specific branch is what would surface that: if this fires repeatedly
    // for different sliders in a row, sliderDragging is stuck.
    nodeGraphSliderDebugTrace("slider pointerdown ignored, drag already active", {
      button: event.button,
      hasSliderDragging: Boolean(nodeGraphMvp.sliderDragging),
    });
    return;
  }
  if (typeof nodeGraphNumericModifierReserved === "function" && nodeGraphNumericModifierReserved(event)) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (typeof nodeGraphSettingsTextControlFromTarget === "function" && nodeGraphSettingsTextControlFromTarget(event.target)) {
    return;
  }

  const surface = nodeSliderDragSurfaceFromEvent(event);
  if (!surface) {
    return;
  }
  if (
    surface.classList.contains("node-knob-face")
    && !nodeGraphKnobFaceIsSliderLook(surface)
    && !nodeGraphPointInCircularKnob(surface, event.clientX, event.clientY)
  ) {
    return;
  }

  // Mouse double-click -> type-in edit, detected from pointerdown timing
  // instead of the native "dblclick" event. Touch/pen uses the shared gesture
  // layer: double-tap resets to default, long hold (500 ms) opens type-in.
  const lastDown = nodeGraphMvp.sliderLastPointerDown;
  const now = performance.now();
  const altClick = Boolean(event.altKey);
  const touch = typeof nodeGraphTouchGestureIsTouch === "function" && nodeGraphTouchGestureIsTouch(event);
  const touchKey = `slider:${surface.dataset.sliderTarget || ""}`;
  const touchGesture = touch && typeof nodeGraphTouchGestureDown === "function"
    ? nodeGraphTouchGestureDown(touchKey, event)
    : { touch: false, doubleTap: false };
  // No type-in on this surface: a second press is just another drag.
  const noTypeIn = surface.dataset?.sliderTypeIn === "off";
  const isDoubleClick = !touch && !altClick && !noTypeIn && (
    event.detail > 1 ||
    (lastDown &&
      lastDown.surface === surface &&
      now - lastDown.time < 400 &&
      Math.abs(event.clientX - lastDown.x) < 6 &&
      Math.abs(event.clientY - lastDown.y) < 6)
  );
  nodeGraphMvp.sliderLastPointerDown = { surface, time: now, x: event.clientX, y: event.clientY };
  // Button faces: double-click must not open type-in. Knob face does (Bias type-in).
  const skipTypeIn = surface.classList.contains("node-plugin-slider-face")
    || surface.classList.contains("node-plugin-toggle-button")
    || surface.closest?.(".node-plugin-button-shell, .node-bug-button-face, .node-plugin-toggle-button");
  if ((isDoubleClick || touchGesture.doubleTap) && skipTypeIn) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  if (isDoubleClick) {
    nodeGraphMvp.sliderLastPointerDown = null;
    event.preventDefault();
    event.stopPropagation();
    if (surface.dataset?.sliderTypeIn === "reset") {
      nodeGraphResetSliderSurface(surface);
      return;
    }
    beginNodeSliderSurfaceEdit(surface);
    return;
  }
  if (touchGesture.doubleTap) {
    nodeGraphMvp.sliderLastPointerDown = null;
    event.preventDefault();
    event.stopPropagation();
    nodeGraphResetSliderSurface(surface);
    return;
  }
  const slider = document.getElementById(surface.dataset.sliderTarget);
  if (!slider) {
    return;
  }

  const knobMetrics = typeof nodeSliderKnobDragMetrics === "function"
    ? nodeSliderKnobDragMetrics(surface)
    : null;
  const lane = nodeSliderVisualLane(surface, slider);
  if (typeof nodeSliderElementLayoutWidth === "function") {
    // Other fingers' drags keep their measured lanes.
    const kept = nodeGraphSliderDrags.size ? nodeSliderDragWidthCache : null;
    nodeSliderDragWidthCache = null;
    const width = nodeSliderElementLayoutWidth(surface);
    nodeSliderDragWidthCache = kept || new Map();
    nodeSliderDragWidthCache.set(surface, width);
  }
  const resetToDefaultOnClick = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
  const jumpToPointerOnClick = event.altKey && !(event.shiftKey && (event.ctrlKey || event.metaKey));
  const pointerMode = "relative";
  // Start relative drag from domainValue so a stale/clamped HTML thumb cannot
  // jump the parameter when the pointer first moves.
  let startTravel = nodeSliderTravelFromValue(slider, nodeSliderDomainForTravel(slider));
  const metronomePixels = surface.classList.contains("node-transport-bpm-face");
  if (jumpToPointerOnClick && metronomePixels) {
    const t = nodeGraphMetronomeFaceUnit(surface, event);
    const min = Number(slider.min);
    const max = Number(slider.max);
    const lo = Number.isFinite(min) ? min : 0;
    const hi = Number.isFinite(max) && max > lo ? max : lo + 1;
    const jump = quantizeNodeSliderDragValue(slider, lo + t * (hi - lo));
    if (jump !== nodeSliderDomainForTravel(slider)) {
      setNodeSliderValue(slider, jump, { interaction: "drag" });
    }
    startTravel = nodeSliderTravelFromValue(slider, nodeSliderDomainForTravel(slider));
  } else if (jumpToPointerOnClick) {
    if (setNodeSliderValueAtPointer(slider, surface, event, { interaction: "drag" })) {
      startTravel = nodeSliderTravelFromValue(slider, nodeSliderDomainForTravel(slider));
    }
  } else if (!resetToDefaultOnClick && nodeSliderShouldDisplayChoices(slider) && nodeSliderShouldDivideChoicesVisibly(slider)) {
    setNodeChoiceSliderFromPointer(slider, surface, event.clientX, { interaction: "drag" });
    startTravel = nodeSliderTravelFromValue(slider, nodeSliderDomainForTravel(slider));
  }
  const dragState = {
    moved: false,
    pointerId: event.pointerId ?? null,
    pointerType: event.pointerType || "",
    pointerMode,
    resetToDefaultOnClick,
    slider,
    surface,
    startTravel,
    startX: event.clientX,
    startY: event.clientY,
    fineScale: nodeSliderFineTuneScale(event),
    integerPixelStep: metronomePixels,
    startDomain: nodeSliderDomainForTravel(slider),
    visualScale: knobMetrics ? 1 : nodeSliderElementVisualScale(surface),
    width: knobMetrics ? knobMetrics.travelWidth : lane.travelWidth,
    touchKey: touch ? touchKey : "",
  };
  dragState.key = nodeSliderDragKey(dragState.pointerId);
  nodeGraphSliderDrags.set(dragState.key, dragState);
  nodeGraphMvp.sliderDragging = dragState;
  if (touch && !skipTypeIn && !noTypeIn && typeof nodeGraphTouchGestureArmHold === "function") {
    nodeGraphTouchGestureArmHold(touchKey, event, () => {
      // This finger's drag, still live and still: hold opens type-in.
      const drag = dragState;
      if (nodeGraphSliderDrags.get(drag.key) !== drag || drag.touchMoved) {
        return;
      }
      endNodeSliderDrag({ pointerId: drag.pointerId }, drag);
      beginNodeSliderSurfaceEdit(surface);
      if (typeof nodeGraphTooltipShowTouch === "function") {
        nodeGraphTooltipShowTouch(surface, event);
      }
    });
  }
  nodeGraphDragDotBegin(surface);
  if (typeof nodeGraphRangeCursorBeginDragForSlider === "function") {
    nodeGraphRangeCursorBeginDragForSlider(slider, surface);
  }
  // soemdspPerformDragBegin
  if (window.soemdspPerformMode && window.soemdspPerform && slider && !nodeSliderValueSink(slider)) {
    const nodeId = window.soemdspPerform._nodeIdFromSlider
      ? window.soemdspPerform._nodeIdFromSlider(slider)
      : String(slider?.dataset?.node || "").trim();
    const domain = Number(slider.dataset?.domainValue);
    window.soemdspPerform._handleControllerWrite?.(
      nodeId,
      Number.isFinite(domain) ? domain : Number(slider.value),
      "begin",
    );
  }
  nodeGraphWireInteractions?.clearHover?.();
  if (event.pointerId !== undefined) {
    try { surface.setPointerCapture(event.pointerId); } catch (_) {}
  }
  event.preventDefault();
  event.stopPropagation();
}

function dragNodeSlider(event) {
  const drag = nodeSliderDragForEvent(event);
  if (
    !drag ||
    (drag.pointerId !== null && event.pointerId !== undefined && drag.pointerId !== event.pointerId)
  ) {
    return;
  }

  // Pointer events already cover the mouse; ignore the duplicate mousemove
  // (and the same event re-dispatched by a second document listener).
  if (event.type === "mousemove" && typeof drag.pointerId === "number") {
    return;
  }
  if (drag._lastMoveEvent === event) {
    return;
  }
  drag._lastMoveEvent = event;

  if (
    typeof nodeGraphPointerDragExceededMoveThreshold === "function"
      ? nodeGraphPointerDragExceededMoveThreshold(drag.startX, drag.startY, event.clientX, event.clientY, 1)
      : (Math.abs(event.clientX - drag.startX) > 1 || Math.abs(drag.startY - event.clientY) > 1)
  ) {
    drag.moved = true;
  }
  if (drag.touchKey && typeof nodeGraphTouchGestureMove === "function" && nodeGraphTouchGestureMove(drag.touchKey, event)) {
    drag.touchMoved = true;
  }

  // Alt-click already snapped on pointerdown. Further motion (incl. alt-drag)
  // is relative chase so Parameter Settings smoothing runs again.

  // Fine/coarse scale from modifier keys — live per-event.
  // Re-anchor travel AND pointer origin when scale changes so releasing Shift
  // mid-drag does not apply the whole path at the new scale (RS-MET style).
  const currentFineScale = nodeSliderFineTuneScale(event);
  if (currentFineScale !== drag.fineScale) {
    reanchorNodeSliderDragAtPointer(drag, event);
    drag.fineScale = currentFineScale;
    event.preventDefault();
    return;
  }

  // Wrap pointer at screen edges to approximate infinite drag.
  wrapNodeSliderDragAtScreenEdge(drag, event);

  if (drag.integerPixelStep) {
    wrapNodeSliderDragAtScreenEdge(drag, event);
    const delta = typeof nodeGraphPointerDragScreenDelta === "function"
      ? nodeGraphPointerDragScreenDelta(drag.startX, drag.startY, event.clientX, event.clientY)
      : null;
    const pixels = delta
      ? delta.combined
      : ((event.clientX - drag.startX) + (drag.startY - event.clientY));
    const next = quantizeNodeSliderDragValue(
      drag.slider,
      Number(drag.startDomain) + pixels * Number(drag.fineScale || 1),
    );
    // Same step as now: no patch write / live sync (a BPM re-send is not free).
    if (next !== nodeSliderDomainForTravel(drag.slider)) {
      setNodeSliderValue(drag.slider, next, {
        interaction: "drag",
        status: "slider adjusted",
      });
    }
    event.preventDefault();
    return;
  }

  const visualTravelWidth = Math.max(1, drag.width * (nodeGraphFiniteNumber(drag.visualScale, 1)));
  // App-wide diagonal policy: right + up increase (see nodeGraphPointerDragTravelDelta).
  const travelDelta = typeof nodeGraphPointerDragTravelDelta === "function"
    ? nodeGraphPointerDragTravelDelta(drag.startX, drag.startY, event.clientX, event.clientY, visualTravelWidth, drag.fineScale)
    : (((event.clientX - drag.startX) + (drag.startY - event.clientY)) / visualTravelWidth) * drag.fineScale;
  const nextTravel = drag.startTravel + travelDelta;
  setNodeSliderValue(
    drag.slider,
    quantizeNodeSliderDragValue(
      drag.slider,
      nodeSliderValueFromRelativeTravel(drag.slider, nextTravel),
    ),
    { interaction: "drag" },
  );
  // Non-wrapping sliders re-anchor at 0/1 so further motion is not dead
  // after the value has already clamped. Wraparound sliders must not:
  // travel may go outside [0,1] and the value wraps into min/max, so
  // gesture direction continues through the seam.
  const wraps = typeof nodeSliderShouldWraparound === "function"
    && nodeSliderShouldWraparound(drag.slider);
  if (!wraps && (nextTravel <= 0 || nextTravel >= 1)) {
    reanchorNodeSliderDragAtPointer(drag, event);
  }
  event.preventDefault();
}

function endNodeSliderDrag(event, explicitDrag = null) {
  const drag = explicitDrag || nodeSliderDragForEvent(event);
  // soemdspPerformEndHook
  if (window.soemdspPerformMode && drag?.slider && !nodeSliderValueSink(drag.slider) && window.soemdspPerform?._handleControllerWrite) {
    const nodeId = window.soemdspPerform._nodeIdFromSlider
      ? window.soemdspPerform._nodeIdFromSlider(drag.slider)
      : String(drag.slider?.dataset?.node || "").trim();
    const domain = Number(drag.slider?.dataset?.domainValue);
    window.soemdspPerform._handleControllerWrite(
      nodeId,
      Number.isFinite(domain) ? domain : Number(drag.slider?.value),
      "end",
    );
  }
  if (
    !drag ||
    (drag.pointerId !== null && event.pointerId !== undefined && drag.pointerId !== event.pointerId)
  ) {
    return;
  }

  // Drop this pointer's drag first so re-entrant ends (lostpointercapture from
  // the release below) find nothing to end twice.
  nodeGraphSliderDrags.delete(drag.key ?? nodeSliderDragKey(drag.pointerId));
  drag.surface.classList.remove("value-dragging");
  if (!nodeGraphSliderDrags.size) {
    clearNodeSliderDragCursorState();
  }
  if (event.pointerId !== undefined && drag.surface.hasPointerCapture?.(event.pointerId)) {
    drag.surface.releasePointerCapture(event.pointerId);
  }
  // Spring surface (data-slider-spring="default"): back to default on release.
  const springBack = drag.surface?.dataset?.sliderSpring === "default";
  if ((drag.resetToDefaultOnClick && !drag.moved) || springBack) {
    const reset = nodeSliderCtrlClickDefaultValue(drag.slider);
    if (Number.isFinite(reset)) {
      setNodeSliderValue(drag.slider, reset, { interaction: "drag" });
    }
  }
  commitNodeSliderDragValue(
    drag.slider,
    drag.resetToDefaultOnClick && !drag.moved
      ? "parameter reset to default"
      : (springBack ? "parameter returned to default" : "parameter changed"),
  );
  nodeGraphSliderDebugTrace("slider drag ended", { sliderId: drag.slider?.id || null, moved: drag.moved });
  const remaining = nodeGraphSliderActiveDrags();
  if (nodeGraphMvp.sliderDragging === drag || !remaining.length) {
    nodeGraphMvp.sliderDragging = remaining.length ? remaining[remaining.length - 1] : null;
  }
  if (!remaining.length) {
    nodeSliderDragWidthCache = null;
  } else {
    nodeSliderDragWidthCache?.delete?.(drag.surface);
  }
}

// ── Deferred readout display (decouples value from display, C++ ParameterPrototype pattern) ──
// Moving the slider calls scheduleNodeSliderReadoutUpdate() which queues the display update.
// The queue owns its animation frame so it also works without a visible scope.

function scheduleNodeSliderReadoutUpdate(slider, normalized) {
  if (!nodeGraphMvp._pendingReadoutUpdates) {
    nodeGraphMvp._pendingReadoutUpdates = new Map();
  }
  nodeGraphMvp._pendingReadoutUpdates.set(slider, normalized);
  if (!nodeGraphMvp._pendingReadoutFrame) {
    nodeGraphMvp._pendingReadoutFrame = window.requestAnimationFrame(() => {
      nodeGraphMvp._pendingReadoutFrame = 0;
      flushNodeSliderReadoutUpdates();
    });
  }
}

function flushNodeSliderReadoutUpdates() {
  const pending = nodeGraphMvp?._pendingReadoutUpdates;
  if (!pending?.size) return;
  const touchedNodes = new Set();
  for (const [slider, normalized] of pending) {
    slider.value = String(normalized);
    syncNodeSliderReadout(slider);
    const nodeElement = slider.closest?.(".dsp-node");
    if (nodeElement) {
      touchedNodes.add(nodeElement);
    }
  }
  pending.clear();
  const liveDrags = nodeGraphSliderActiveDrags();
  const onlyBpmDrag = liveDrags.length > 0 && liveDrags.every((drag) => drag.slider?.dataset?.param === "bpm");
  // Keep parameter-driven visuals (bug button glyph, XY pad grid/puck, filter
  // curves, etc.) tracking the slider live during a drag. Slider drags don't
  // dispatch "input" events and the deferred-UI path skips visual sync, so
  // without this the visual only catches up on mouse-up / re-render.
  if (!onlyBpmDrag) {
    for (const nodeElement of touchedNodes) {
      syncNodeGraphParameterVisualsForNodeElement(nodeElement);
    }
  }
  // Metaparameter→metaparameter ghosts: source/dest values are live on the
  // inputs, but drag uses deferUi and skips the full sync path — refresh
  // ghosts once per frame here so the ghost handle tracks while dragging.
  if (!onlyBpmDrag && typeof syncNodeGraphGhostSliders === "function") {
    syncNodeGraphGhostSliders();
  }
  // Any param change can feed a filter curve (own cutoff or a modulator source
  // that ghosts into another node's cutoff) — coalesce one redraw for all faces.
  if (!onlyBpmDrag && typeof scheduleNodeGraphFilterCurveDraw === "function") {
    scheduleNodeGraphFilterCurveDraw();
  }
  if (nodeGraphMvp._needsHeaderSync && typeof syncNodeGraphCurrentSavedPatchHeader === "function") {
    nodeGraphMvp._needsHeaderSync = false;
    syncNodeGraphCurrentSavedPatchHeader();
  }
}

