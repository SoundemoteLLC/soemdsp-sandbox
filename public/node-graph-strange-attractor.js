// Offline / main-thread glue for strange_attractor.wasm (optional native path).
// Live and Render Sample run the same DSP inside graph_engine. Silent (0,0,0)
// until the wasm finishes loading.

const nodeGraphStrangeAttractorWasm = { promise: null, exports: null, failed: false };

function nodeGraphStrangeAttractorLoadWasm() {
  if (nodeGraphStrangeAttractorWasm.promise || typeof fetch !== "function" || typeof WebAssembly === "undefined") {
    return;
  }
  nodeGraphStrangeAttractorWasm.promise = fetch("/native_modules/strange_attractor/strange_attractor.wasm")
    .then((response) => response.arrayBuffer())
    .then((bytes) => WebAssembly.instantiate(bytes, {}))
    .then((result) => {
      nodeGraphStrangeAttractorWasm.exports = result.instance.exports;
    })
    .catch(() => {
      nodeGraphStrangeAttractorWasm.failed = true;
    });
}

function createNodeGraphStrangeAttractorState() {
  return { nativeHandle: 0 };
}

function destroyNodeGraphStrangeAttractorNativeState(state) {
  const wasm = nodeGraphStrangeAttractorWasm.exports;
  if (state?.nativeHandle && wasm?.soemdsp_strange_attractor_destroy) {
    wasm.soemdsp_strange_attractor_destroy(state.nativeHandle);
    state.nativeHandle = 0;
  }
}

function nodeGraphStrangeAttractorSample(options = {}) {
  nodeGraphStrangeAttractorLoadWasm();
  const wasm = nodeGraphStrangeAttractorWasm.exports;
  if (!wasm?.soemdsp_strange_attractor_create || !wasm?.soemdsp_strange_attractor_sample) {
    return { x: 0, y: 0, z: 0 };
  }
  const state = options.state || createNodeGraphStrangeAttractorState();
  if (!state.nativeHandle) {
    state.nativeHandle = wasm.soemdsp_strange_attractor_create();
  }
  if (!state.nativeHandle) {
    return { x: 0, y: 0, z: 0 };
  }
  wasm.soemdsp_strange_attractor_sample(
    state.nativeHandle,
    nodeGraphFiniteNumber(options.reset),
    nodeGraphFiniteNumber(options.algorithm),
    nodeGraphFiniteNumber(options.speed),
    nodeGraphFiniteNumber(options.coefA),
    nodeGraphFiniteNumber(options.coefB),
    nodeGraphFiniteNumber(options.coefC),
    nodeGraphFiniteNumber(options.coefD),
    nodeGraphFiniteNumber(options.coefE),
    nodeGraphFiniteNumber(options.coefF),
    nodeGraphFiniteNumber(options.coefG),
    nodeGraphFiniteNumber(options.rotateX),
    nodeGraphFiniteNumber(options.rotateY),
    nodeGraphFiniteNumber(options.rotateZ),
    nodeGraphFiniteNumber(options.sampleRate, 44100),
  );
  const x = wasm.soemdsp_strange_attractor_x(state.nativeHandle);
  const y = wasm.soemdsp_strange_attractor_y(state.nativeHandle);
  const z = wasm.soemdsp_strange_attractor_z(state.nativeHandle);
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    z: Number.isFinite(z) ? z : 0,
  };
}
