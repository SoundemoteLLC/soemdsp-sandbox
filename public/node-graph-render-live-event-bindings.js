// Rendered sample file name = the patch name (header title / file stem):
// smoke_test.json renders to smoke_test.wav. Untitled patches use
// sandbox_sample. Downloads in one page session count up per name:
// smoke_test.wav, smoke_test_2.wav, smoke_test_3.wav, ...
function nodeGraphRenderedSampleBaseName() {
  const title = typeof nodeGraphHeaderPatchTitleSource === "function"
    ? nodeGraphHeaderPatchTitleSource()
    : null;
  const name = title?.filled ? title.name : "";
  return String(name)
    .trim()
    .replace(/[^\w.-]+/g, "_")
    .replace(/^[_.-]+|[_.-]+$/g, "") || "sandbox_sample";
}

function nodeGraphRenderedSampleDownloadName() {
  return `${nodeGraphRenderedSampleBaseName()}.wav`;
}

const nodeGraphRenderedSampleDownloadCounts = new Map();

function nodeGraphRenderedSampleNextDownloadName() {
  const base = nodeGraphRenderedSampleBaseName();
  const n = (nodeGraphRenderedSampleDownloadCounts.get(base) || 0) + 1;
  nodeGraphRenderedSampleDownloadCounts.set(base, n);
  return n === 1 ? `${base}.wav` : `${base}_${n}.wav`;
}

function downloadNodeGraphRenderedSample() {
  if (!nodeGraphMvp?.rendered?.samples?.length) {
    if (typeof setNodeInteractionHelp === "function") {
      setNodeInteractionHelp("Render a sample first.");
    }
    return false;
  }
  if (typeof renderedNodeGraphWavBlob !== "function") {
    return false;
  }
  const blob = renderedNodeGraphWavBlob(nodeGraphMvp.rendered);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = nodeGraphRenderedSampleNextDownloadName();
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

function nodeGraphBlobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("read failed"));
    reader.readAsDataURL(blob);
  });
}

// The recording becomes a real WAV File and goes through the same load path
// as Load File / a desktop drop (decode -> sample buffer -> patch sample ->
// node pointer -> one commit). A new player is added without its own history
// step (record: false) so it is in the patch right away; showNodeGraphModule
// otherwise defers the add by two frames and the sample pointer is written
// onto a patch that does not have the node yet.
async function spawnNodeGraphSamplePlayerFromRendered(clientX, clientY, targetNodeId = "") {
  if (!nodeGraphMvp?.rendered?.samples?.length || typeof renderedNodeGraphWavBlob !== "function") {
    if (typeof setNodeInteractionHelp === "function") {
      setNodeInteractionHelp("Render a sample first.");
    }
    return "";
  }
  const blob = renderedNodeGraphWavBlob(nodeGraphMvp.rendered);
  const name = nodeGraphRenderedSampleDownloadName();
  const file = new File([blob], name, { type: "audio/wav", lastModified: Date.now() });
  const point = typeof nodeGraphClientPoint === "function"
    ? nodeGraphClientPoint({ clientX, clientY })
    : null;
  const nodeId = targetNodeId || (typeof showNodeGraphModule === "function"
    ? showNodeGraphModule("samplePlayer", point, { status: "sample player added", record: false })
    : "");
  if (!nodeId || !nodeGraphPatchNode(nodeId)) {
    return "";
  }
  // Unique location per recording so a second recording does not replace the
  // first one's PCM (the sample id comes from the source path).
  const loaded = await loadNodeGraphAudioFileIntoSamplePlayer(nodeId, file, {
    sourcePath: `recording-${Date.now()}/${name}`,
  });
  return loaded ? nodeId : "";
}

let nodeGraphRenderedSampleDropMenu = null;

function closeNodeGraphRenderedSampleDropMenu() {
  const state = nodeGraphRenderedSampleDropMenu;
  if (!state) return;
  document.removeEventListener("pointerdown", state.outside, true);
  document.removeEventListener("keydown", state.escape, true);
  state.menu.remove();
  nodeGraphRenderedSampleDropMenu = null;
}

function openNodeGraphRenderedSampleDropMenu(clientX, clientY) {
  closeNodeGraphRenderedSampleDropMenu();
  const menu = document.createElement("div");
  menu.className = "node-rendered-sample-drop-menu";
  menu.setAttribute("role", "menu");
  const choices = [
    { label: "Sample", disabled: false, action: () => spawnNodeGraphSamplePlayerFromRendered(clientX, clientY) },
    { label: "Spectral — under construction", disabled: true },
    { label: "Additive — under construction", disabled: true },
  ];
  for (const choice of choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.label;
    button.disabled = choice.disabled;
    button.setAttribute("role", "menuitem");
    if (choice.action) {
      button.addEventListener("click", () => {
        closeNodeGraphRenderedSampleDropMenu();
        choice.action();
      });
    }
    menu.append(button);
  }
  document.body.append(menu);
  const rect = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(4, Math.min(clientX, window.innerWidth - rect.width - 4))}px`;
  menu.style.top = `${Math.max(4, Math.min(clientY, window.innerHeight - rect.height - 4))}px`;
  const outside = (event) => {
    if (!menu.contains(event.target)) closeNodeGraphRenderedSampleDropMenu();
  };
  const escape = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeNodeGraphRenderedSampleDropMenu();
    }
  };
  nodeGraphRenderedSampleDropMenu = { menu, outside, escape };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", escape, true);
  menu.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
}

// Module under a drop point. Modules are drawn by the GL graph, so the DOM
// module (pointer-events off) is not what elementFromPoint returns; fall back
// to the GL plate boxes, topmost first, the same boxes the pointer hit test uses.
function nodeGraphDropTargetModuleAt(clientX, clientY) {
  const el = document.elementFromPoint(clientX, clientY)?.closest?.("[data-node][data-node-type]");
  if (el) {
    return { id: String(el.dataset.node || ""), type: String(el.dataset.nodeType || "") };
  }
  const plates = typeof nodeGraphGlGraphState === "object" ? (nodeGraphGlGraphState?.plates || []) : [];
  const point = plates.length && typeof nodeGraphClientToZoomSurfacePoint === "function"
    ? nodeGraphClientToZoomSurfacePoint(clientX, clientY)
    : null;
  if (!point) {
    return null;
  }
  for (let i = plates.length - 1; i >= 0; i -= 1) {
    const plate = plates[i];
    if (plate.textBox) continue;
    if (point.x >= plate.x && point.x <= plate.x + plate.w && point.y >= plate.y && point.y <= plate.y + plate.h) {
      const id = String(plate.id || "");
      return { id, type: String(nodeGraphPatchNode(id)?.type || "") };
    }
  }
  return null;
}

function dropNodeGraphRenderedSampleAt(clientX, clientY) {
  const target = nodeGraphDropTargetModuleAt(clientX, clientY);
  if (target) {
    if (target.type === "samplePlayer") {
      spawnNodeGraphSamplePlayerFromRendered(clientX, clientY, target.id);
    }
    return Boolean(target.type === "samplePlayer");
  }
  openNodeGraphRenderedSampleDropMenu(clientX, clientY);
  return true;
}

const nodeGraphSampleFileDropPattern = /\.(wav|wave|mp3|ogg|oga|opus|flac|m4a|aac)$/i;

function nodeGraphDragHasFiles(event) {
  return [...(event.dataTransfer?.types || [])].includes("Files");
}

// Audio file from the desktop dropped on a Sample Player: decode and attach it
// the same way the Sample Player's Load File input does (one file, one commit).
async function dropNodeGraphAudioFileOnSamplePlayer(clientX, clientY, files) {
  const target = nodeGraphDropTargetModuleAt(clientX, clientY);
  if (!target || target.type !== "samplePlayer") {
    if (typeof setNodeInteractionHelp === "function") {
      setNodeInteractionHelp("Drop audio files on a Sample Player.");
    }
    return false;
  }
  const file = [...(files || [])].find((candidate) => String(candidate?.type || "").startsWith("audio/")
    || nodeGraphSampleFileDropPattern.test(String(candidate?.name || "")));
  if (!file || typeof loadNodeGraphSampleForNode !== "function") {
    if (typeof setNodeInteractionHelp === "function") {
      setNodeInteractionHelp("That is not an audio file.");
    }
    return false;
  }
  return loadNodeGraphAudioFileIntoSamplePlayer(target.id, file);
}

// One audio File into one Sample Player, the way its Load File input does it.
async function loadNodeGraphAudioFileIntoSamplePlayer(nodeId, file, loadOptions = {}) {
  beginNodeGraphSampleLoadLock({ total: 1, title: "Loading sample" });
  updateNodeGraphSampleLoadLock({ index: 1, total: 1, name: file.name || "audio" });
  let loaded = 0;
  let error = "";
  try {
    if (nodeGraphSampleRamWouldExceed(0)) {
      error = "Memory budget reached.";
    } else {
      await loadNodeGraphSampleForNode(nodeId, file, {
        ...loadOptions,
        commit: false,
        persist: false,
        livePlan: false,
        record: false,
        syncDisplay: false,
      });
      loaded = 1;
    }
  } catch (loadError) {
    error = String(loadError?.message || loadError || "load failed");
    nodeGraphMvp.sampleLoadErrors?.set?.(nodeId, error);
  }
  await finishNodeGraphSampleLoadBatch(nodeId, { count: loaded, playlist: false, error });
  if (loaded && typeof setNodeGraphNodeSelection === "function") {
    setNodeGraphNodeSelection([nodeId]);
  }
  return Boolean(loaded);
}

function bindNodeGraphRenderedSampleDownloadDrag() {
  const button = document.getElementById("nodeDownloadSampleButton");
  if (!button) {
    return;
  }
  button.addEventListener("click", (event) => {
    event.preventDefault();
    downloadNodeGraphRenderedSample();
  });
  button.addEventListener("dragstart", (event) => {
    if (!nodeGraphMvp?.rendered?.samples?.length) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("application/x-soemdsp-rendered-sample", "1");
    event.dataTransfer.setData("text/plain", nodeGraphRenderedSampleDownloadName());
    const ghost = document.createElement("div");
    ghost.className = "node-sample-drag-ghost";
    ghost.textContent = "Sample";
    document.body.append(ghost);
    event.dataTransfer.setDragImage(ghost, 16, 16);
    window.setTimeout(() => ghost.remove(), 0);
    button.dataset.draggingSample = "true";
  });
  button.addEventListener("dragend", () => {
    delete button.dataset.draggingSample;
  });
  const workspace = document.getElementById("nodeGraphWorkspace");
  if (!workspace || workspace.dataset.renderedSampleDropBound === "true") {
    return;
  }
  workspace.dataset.renderedSampleDropBound = "true";
  workspace.addEventListener("dragover", (event) => {
    if (nodeGraphDragHasFiles(event)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      return;
    }
    if (![...event.dataTransfer.types].includes("application/x-soemdsp-rendered-sample")) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  });
  workspace.addEventListener("drop", (event) => {
    if (nodeGraphDragHasFiles(event)) {
      event.preventDefault();
      dropNodeGraphAudioFileOnSamplePlayer(event.clientX, event.clientY, event.dataTransfer.files);
      return;
    }
    if (![...event.dataTransfer.types].includes("application/x-soemdsp-rendered-sample")) {
      return;
    }
    event.preventDefault();
    dropNodeGraphRenderedSampleAt(event.clientX, event.clientY);
  });
}

function bindNodeGraphRenderLiveControlEvents() {
  document.getElementById("nodeRenderButton")?.addEventListener("click", (event) => {
    const button = event.currentTarget;
    const hasSample = typeof nodeGraphHasRecordedSample === "function"
      ? nodeGraphHasRecordedSample()
      : (nodeGraphMvp?.rendered?.frames || 0) > 0;
    if (hasSample && typeof confirmNodeGraphDefaultButtonClick === "function") {
      if (!confirmNodeGraphDefaultButtonClick(button, null, { confirmText: "Confirm" })) {
        return;
      }
    }
    if (nodeGraphMvp?.liveRecording?.active || nodeGraphMvp?.liveRecordingPending) {
      nodeGraphMvp.discardLiveRecording = true;
      nodeGraphMvp.liveRecordingPending = false;
      if (typeof nodeGraphStopLiveRecording === "function") {
        nodeGraphStopLiveRecording();
      }
    }
    renderNodeGraphAudio();
  });
  // Transport clicks (boot-defer may miss window "load").
  if (typeof bindNodeGraphTransportButtons === "function") {
    bindNodeGraphTransportButtons();
  }
  bindNodeGraphRenderedSampleDownloadDrag();
  // Debug-only copy/export/mock controls — optional in release (stubs or omitted).
  // Visibility menu (Debug-only items) + live audio controls row.
  if (typeof downloadNodeGraphLivePlanJson === "function") {
    document.getElementById("nodeExportLivePlanButton")?.addEventListener("click", downloadNodeGraphLivePlanJson);
  }
  document.getElementById("nodeBadValueMonitorButton")?.addEventListener("click", toggleNodeGraphBadValueMonitor);
  document.getElementById("nodeLiveInputButton")?.addEventListener("click", toggleNodeGraphLiveInput);
  if (typeof startNodeGraphMockInputDebug === "function") {
    document
      .getElementById("nodeStartMockInputDebugButton")
      ?.addEventListener("click", () => startNodeGraphMockInputDebug());
  }
  if (typeof stopNodeGraphMockInputDebug === "function") {
    document
      .getElementById("nodeStopMockInputDebugButton")
      ?.addEventListener("click", stopNodeGraphMockInputDebug);
  }
  document
    .getElementById("nodeLiveInputDeviceSelect")
    ?.addEventListener("change", handleNodeGraphLiveInputDeviceChange);
  document.getElementById("nodeLiveOutputButton")?.addEventListener("click", toggleNodeGraphLiveOutput);
  document.getElementById("nodeLiveMidiButton")?.addEventListener("click", () => {
    toggleNodeGraphMidiInput();
  });
  renderNodeGraphMidiToggleButton();
  renderNodeGraphBadValueMonitorEvidence();
}
