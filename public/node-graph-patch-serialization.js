/** Drop canvas pins / meta buckets for node ids that are no longer in the patch. */
function nodeGraphPruneViewCanvasesToExistingNodes(view, nodes) {
  if (!view || typeof view !== "object") return view;
  const nodeList = Array.isArray(nodes) ? nodes : [];
  const aliveIds = new Set(
    nodeList.map((n) => String(n?.id || "").trim()).filter(Boolean),
  );
  const aliveMetaIds = new Set(
    nodeList
      .filter((n) => {
        const t = String(n?.type || "");
        return typeof nodeGraphIsContainerShellType === "function"
          ? nodeGraphIsContainerShellType(t)
          : t === "metamodule" || t === "voices";
      })
      .map((n) => String(n.id || "").trim())
      .filter(Boolean),
  );
  const canvases = view.canvases;
  if (!canvases || typeof canvases !== "object") return view;
  const pruneBucket = (bucket) => {
    const els = Array.isArray(bucket?.elements) ? bucket.elements : [];
    const next = { elements: els.filter((el) => aliveIds.has(String(el?.nodeId || "").trim())) };
    // Canvas background image rides with its bucket.
    if (bucket?.background) next.background = bucket.background;
    return next;
  };
  const root = pruneBucket(canvases.root);
  const byMetamodule = {};
  const src = canvases.byMetamodule && typeof canvases.byMetamodule === "object"
    ? canvases.byMetamodule
    : {};
  for (const [metaIdRaw, bucket] of Object.entries(src)) {
    const metaId = String(metaIdRaw || "").trim();
    if (!metaId || !aliveMetaIds.has(metaId)) continue;
    const next = pruneBucket(bucket);
    if (next.elements.length || next.background) byMetamodule[metaId] = next;
  }
  return {
    ...view,
    canvases: { root, byMetamodule },
  };
}

/**
 * Saved patches sit centred on the origin: shift every root module by one whole-grid offset so their
 * bounding box is centred on X 0, Y 0, and move the world-space things drawn with them (wire trace
 * points, drawings, camera frames, the Patch View box) by the same pixels. Relative positions, wires and
 * groups are untouched; modules inside a metamodule keep their own view's space. Mutates `patch`;
 * returns the offset in grid units.
 */
function nodeGraphCenterPatchOnOrigin(patch) {
  const roots = (patch?.nodes || []).filter((node) => node
    && !String(node.ownerMetamoduleId || "").trim()
    && Number.isFinite(Number(node.gx)) && Number.isFinite(Number(node.gy)));
  if (!roots.length) return { dx: 0, dy: 0 };
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const node of roots) {
    const rect = nodeGraphPatchNodeGridRect({ ...node, gx: Number(node.gx), gy: Number(node.gy) });
    left = Math.min(left, rect.left); top = Math.min(top, rect.top);
    right = Math.max(right, rect.right); bottom = Math.max(bottom, rect.bottom);
  }
  const dx = -Math.round((left + right) / 2) || 0;
  const dy = -Math.round((top + bottom) / 2) || 0;
  if (!dx && !dy) return { dx, dy };
  const grid = normalizeNodeGraphPatchGrid(patch.grid);
  const px = dx * grid.widthPx, py = dy * grid.heightPx;
  const move = (point) => {
    if (point && Number.isFinite(Number(point.x)) && Number.isFinite(Number(point.y))) {
      point.x = Number(point.x) + px; point.y = Number(point.y) + py;
    }
  };
  const rootIds = new Set(roots.map((node) => String(node.id)));
  for (const node of roots) { node.gx = Number(node.gx) + dx; node.gy = Number(node.gy) + dy; }
  for (const edges of [patch.connections, patch.modulations, patch.graphConnections]) {
    for (const edge of edges || []) {
      if (rootIds.has(String(edge?.sourceNode)) && Array.isArray(edge.tracePoints)) edge.tracePoints.forEach(move);
    }
  }
  for (const drawing of patch.drawings || []) (drawing?.points || []).forEach(move);
  for (const camera of patch.cameras || []) move(camera);
  move(patch.patchView);
  return { dx, dy };
}

function serializeNodeGraphPatch(patch = nodeGraphMvp.patch, options = {}) {
  const cameraState = normalizeNodeGraphPatchCameras(patch.cameras, patch.activeCameraId);
  // Prefer live header FPS when serializing the active patch so save/share
  // always carries the value even if patch.view was not synced yet.
  const viewSource = (patch === nodeGraphMvp?.patch || patch === nodeGraphMvp?.workingPatch)
    && typeof nodeGraphMvp?.moduleScopeFramesPerSecond !== "undefined"
    ? {
      ...(patch.view || {}),
      moduleScopeFramesPerSecond: nodeGraphMvp.moduleScopeFramesPerSecond,
    }
    : patch.view;
  const nodesOut = Array.isArray(patch.nodes)
    ? patch.nodes.map((node) => {
      if (node?.type === "audioPlayer" && node.playlist && typeof nodeGraphAudioPlayerPlaylistForPersist === "function") {
        return { ...node, playlist: nodeGraphAudioPlayerPlaylistForPersist(node.playlist) };
      }
      return node;
    })
    : patch.nodes;
  // A deleted Output / Input keeps its canvas pin for its respawn.
  const viewPruned = nodeGraphPruneViewCanvasesToExistingNodes(
    typeof normalizeNodeGraphPatchView === "function"
      ? normalizeNodeGraphPatchView(viewSource)
      : viewSource,
    [
      ...(nodesOut || []),
      ...Object.keys(patch.ioModuleSettings || {}).map((type) => ({ id: type, type })),
    ],
  );
  const payload = {
    activeCameraId: cameraState.activeCameraId,
    audio: normalizeNodeGraphPatchAudio(patch.audio),
    bypassedNodes: (patch.bypassedNodes || []).filter((id) =>
      (nodesOut || []).some((n) => String(n?.id) === String(id)),
    ),
    cameras: cameraState.cameras,
    codeScreen: typeof normalizeNodeGraphCodeScreen === "function"
      ? normalizeNodeGraphCodeScreen(patch.codeScreen)
      : patch.codeScreen,
    connections: patch.connections,
    format: { ...nodeGraphPatchFormat },
    graphConnections: patch.graphConnections || [],
    grid: patch.grid,
    info: normalizeNodeGraphPatchInfo(patch.info),
    ...(patch.tags !== undefined ? {tags:normalizeNodeGraphPatchTags(patch.tags)} : {}),
    ...(patch.previewBehavior !== undefined ? {previewBehavior:normalizeNodeGraphPreviewBehavior(patch.previewBehavior)} : {}),
    ...(normalizeNodeGraphPatchExplorer(patch.explorer) ? {explorer:normalizeNodeGraphPatchExplorer(patch.explorer)} : {}),
    ...(patch.ioModuleSettings ? { ioModuleSettings: patch.ioModuleSettings } : {}),
    masterSeed: patch.masterSeed,
    modularOnlyControlsVisible: Boolean(patch.modularOnlyControlsVisible),
    modulations: patch.modulations || [],
    nodes: nodesOut,
    requiredAssets: typeof nodeGraphRequiredAssetsForPatch === "function"
      ? nodeGraphRequiredAssetsForPatch(patch)
      : [],
    samples: typeof nodeGraphPatchSamplesWithoutEmbeddedAudio === "function"
      ? nodeGraphPatchSamplesWithoutEmbeddedAudio(patch.samples)
      : (typeof normalizeNodeGraphPatchSamples === "function"
        ? normalizeNodeGraphPatchSamples(patch.samples)
        : []),
    timing: normalizeNodeGraphPatchTiming(patch.timing),
    uiItems: normalizeNodeGraphPatchUiItems(patch.uiItems, {
      nodeIds: new Set((nodesOut || []).map((n) => String(n?.id || "")).filter(Boolean)),
    }),
    drawings: normalizeNodeGraphPatchDrawings(patch.drawings),
    view: viewPruned,
    visual: normalizeNodeGraphPatchVisual(patch.visual),
    windows: typeof normalizeNodeGraphPatchWindows === "function"
      ? normalizeNodeGraphPatchWindows(patch.windows)
      : patch.windows,
    ...(typeof normalizeNodeGraphPatchViewBox === "function"
      && normalizeNodeGraphPatchViewBox(patch.patchView)
      ? { patchView: normalizeNodeGraphPatchViewBox(patch.patchView) }
      : {}),
    // Omitted when empty (patches without gradients serialize as before) and when asked to (the fingerprint, below).
    ...(!options.omitGradients && typeof nodeGraphNormalizeGradients === "function" && nodeGraphNormalizeGradients(patch.gradients).length
      ? { gradients: nodeGraphNormalizeGradients(patch.gradients) }
      : {}),
  };
  // Saves (not history, the script view or copies) ask for the patch centred on the origin.
  const out = options.centerOnOrigin ? JSON.parse(JSON.stringify(payload)) : payload;
  if (options.centerOnOrigin) nodeGraphCenterPatchOnOrigin(out);
  return options.pretty === false
    ? JSON.stringify(out)
    : JSON.stringify(out, null, 2);
}

function nodeGraphShareProjectData(patch = nodeGraphMvp.patch) {
  const patchToShare = typeof nodeGraphPatchWithLiveHeaderInfo === "function"
    ? nodeGraphPatchWithLiveHeaderInfo(patch)
    : patch;
  const info = normalizeNodeGraphPatchInfo(patchToShare.info);
  return {
    kind: "sandbox_patch",
    version: 1,
    title: (typeof nodeGraphPatchFileStem === "function"
      ? nodeGraphPatchFileStem(nodeGraphMvp?.currentSavedPatchFilename || nodeGraphMvp?.loadedPatchSlug || "")
      : "") || "Untitled Project",
    bank_name: info.bankName || "",
    patch_data: JSON.parse(serializeNodeGraphPatch(patchToShare)),
    assets: typeof nodeGraphRequiredAssetsForPatch === "function"
      ? nodeGraphRequiredAssetsForPatch(patchToShare)
      : [],
    created_with: {
      app: "soemdsp-sandbox",
      patch_format: { ...nodeGraphPatchFormat },
    },
  };
}

function nodeGraphSharePayload(patch = nodeGraphMvp.patch) {
  const projectData = nodeGraphShareProjectData(patch);
  return {
    title: projectData.title,
    visibility: "unlisted",
    project_data: projectData,
  };
}

function nodeGraphEncodeSharePayload(payload) {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function nodeGraphDecodeSharePayload(encoded = "") {
  const normalized = String(encoded || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function nodeGraphPatchFromShareProjectData(projectData = {}) {
  if (projectData?.kind !== "sandbox_patch") {
    throw new Error(`unsupported share kind: ${projectData?.kind || "unknown"}`);
  }
  if (!projectData.patch_data) {
    throw new Error("share payload is missing patch_data");
  }
  return loadNodeGraphPatchFromScript(JSON.stringify(projectData.patch_data));
}

function nodeGraphSharePayloadFromUrl(search = window.location.search) {
  const params = new URLSearchParams(search || "");
  const encoded = params.get("share");
  return encoded ? nodeGraphDecodeSharePayload(encoded) : null;
}

function nodeGraphShareLinkForPatch(patch = nodeGraphMvp.patch) {
  const payload = nodeGraphSharePayload(patch);
  const encoded = nodeGraphEncodeSharePayload(payload);
  const url = new URL(
    window.location.hostname === "soundemote.io"
      ? window.location.href
      : "https://soundemote.io/sandbox",
  );
  url.searchParams.set("share", encoded);
  url.hash = "";
  return url.toString();
}

function nodeGraphPatchFingerprint(patch = nodeGraphMvp.patch) {
  // Gradients are left out (docs/MODULE_GRADIENTS_AND_PRESETS_PLAN.md 11.6): moving a gradient position or stop is a parameter update, never a
  // reason to rebuild the plan.
  const text = typeof patch === "string" ? patch : serializeNodeGraphPatch(patch, { omitGradients: true });
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
