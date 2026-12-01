// Circuit view on the 📺 picture pipeline (one path):
//   Viewport In     source: the circuit view (before Viewport Out replaces it) on its 📺 out, one frame behind.
//   Viewport Out   sink: its 📺 in replaces the circuit area on screen.
//   Screen Space Shader  picture effect: 📺 in -> GLSL -> 📺 out, like Aberration.
// Each frame: the GL graph's workspace canvases (plates, cables, dots, faces)
// composite into one scene texture; the screen is Viewport Out's picture, or the
// scene when there is none; that final picture lands on #nodeScreenFxCanvas. The scene itself
// is copied into Viewport In's ping-pong pair for the next frame, so In -> Out shows the
// circuit unchanged (feedback is up to the effects in between). Every texture is
// double-buffered: nothing is read and written in the same frame.
//
// Module displays on the same pipeline (docs/DISPLAYS_IN_OUT_PLAN.md):
//   Display In      source: the module-display layer (every display tile, nothing else) on its 📺 out, one frame behind.
//   Display Out     sink: while its chain is fed, every display tile shows its own rect of its 📺 in.
// gl-line-renderer reports where each display face lands in the workspace plates pass (nodeGraphDisplayFxFor). Each frame
// the RAW face textures are copied into a screen-sized layer at those rects and published on Display In; the faces then
// sample Display Out's picture instead of their own texture, so Viewport In already sees processed displays. The layer is
// always built from the raw faces, never from what was drawn: a picture module's own face in the layer is a one-frame
// hall of mirrors that cannot freeze. Plates, cables, dots, parameter faces and display ink are never in the layer.
// Hold R to peek: the plain circuit with raw displays, while both chains keep running.

const NODE_GRAPH_SCREEN_FX_MAX = 4096;

const nodeGraphScreenFxState = {
  active: false,
  kit: null,
  scene: null,
  views: [null, null],
  outputs: new Map(), // Screen Space Shader nodeId -> [surface, surface]
  viewIndex: 0,
  programs: new Map(), // nodeId -> { source, program, uniforms, error }
  status: new Map(), // nodeId -> label text
  frames: 0,
  raf: 0,
  // Peek (hold R): the plain circuit with raw displays while the Viewport Out and Display Out chains keep running.
  peek: false,
  // Display In / Display Out: faces = face texture entry -> where it lands in the workspace canvas (device px, top-down),
  // in draw order; layers = the raw layer ping-pong; out = Display Out's picture the faces sample (null = raw faces).
  display: { on: false, faces: new Map(), layers: [null, null], layerIndex: 0, out: null, outKey: "", typeNodes: null, pictureIds: new Set() },
  // Last composited screen (texture + size). Reused when this frame has no
  // source face textures yet, so a mid-pan plate rebuild cannot blank the view.
  lastFinal: null,
};

const NODE_GRAPH_SCREEN_FX_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Face textures are top-down; the scene is FBO-style (row 0 = bottom) like every 📺 picture.
const NODE_GRAPH_SCREEN_FX_LAYER_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
out vec4 outColor;
void main() {
  outColor = texture(uTex, vec2(vUv.x, 1.0 - vUv.y));
}`;

// One display face into the layer: uRect = (left, bottom, right, top) in layer uv (row 0 = bottom); faces are top-down.
const NODE_GRAPH_SCREEN_FX_FACE_VS = `#version 300 es
in vec2 aPos;
uniform vec4 uRect;
out vec2 vUv;
void main() {
  vec2 t = aPos * 0.5 + 0.5;
  vUv = vec2(t.x, 1.0 - t.y);
  gl_Position = vec4(mix(uRect.xy, uRect.zw, t) * 2.0 - 1.0, 0.0, 1.0);
}`;

const NODE_GRAPH_SCREEN_FX_COPY_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
out vec4 outColor;
void main() {
  outColor = texture(uTex, vUv);
}`;

function nodeGraphScreenFxShaderHeader() {
  return `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fxColor;
uniform sampler2D uScene;
uniform vec2 uResolution;
uniform float uTime;
// scene() reads the module's 📺 in (black when nothing is wired).
vec4 scene(vec2 uv) { return texture(uScene, uv); }
#line 1
`;
}

function nodeGraphScreenFxCompile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) || gl.isContextLost()) return { shader };
  const log = String(gl.getShaderInfoLog(shader) || "compile failed");
  gl.deleteShader(shader);
  return { error: log };
}

function nodeGraphScreenFxLink(gl, vsSource, fsSource) {
  const vs = nodeGraphScreenFxCompile(gl, gl.VERTEX_SHADER, vsSource);
  if (vs.error) return { error: vs.error };
  const fs = nodeGraphScreenFxCompile(gl, gl.FRAGMENT_SHADER, fsSource);
  if (fs.error) {
    gl.deleteShader(vs.shader);
    return { error: fs.error };
  }
  const program = gl.createProgram();
  gl.attachShader(program, vs.shader);
  gl.attachShader(program, fs.shader);
  gl.bindAttribLocation(program, 0, "aPos");
  gl.linkProgram(program);
  gl.deleteShader(vs.shader);
  gl.deleteShader(fs.shader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const log = String(gl.getProgramInfoLog(program) || "link failed");
    gl.deleteProgram(program);
    return { error: log };
  }
  return { program };
}

/** First error line, short: "line 4: 'foo' : undeclared identifier". */
function nodeGraphScreenFxErrorLabel(log) {
  const first = String(log || "").split("\n").map((line) => line.trim()).find(Boolean) || "error";
  const m = first.match(/^ERROR:\s*\d+:(\d+):\s*(.*)$/);
  return (m ? `line ${m[1]}: ${m[2]}` : first.replace(/^ERROR:\s*/, "")).slice(0, 120);
}

function nodeGraphScreenFxSurface(gl, w, h, surface) {
  if (surface && surface.w === w && surface.h === h) return surface;
  if (surface) {
    gl.deleteFramebuffer(surface.fbo);
    gl.deleteTexture(surface.texture);
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { texture, fbo, w, h };
}

function nodeGraphScreenFxKit(gl) {
  const st = nodeGraphScreenFxState;
  if (st.kit?.gl === gl && !gl.isContextLost()) return st.kit;
  st.programs.clear();
  st.scene = null;
  st.views = [null, null];
  st.outputs.clear();
  st.display.layers = [null, null];
  st.display.out = null;
  const layer = nodeGraphScreenFxLink(gl, NODE_GRAPH_SCREEN_FX_VS, NODE_GRAPH_SCREEN_FX_LAYER_FS);
  const copy = nodeGraphScreenFxLink(gl, NODE_GRAPH_SCREEN_FX_VS, NODE_GRAPH_SCREEN_FX_COPY_FS);
  const face = nodeGraphScreenFxLink(gl, NODE_GRAPH_SCREEN_FX_FACE_VS, NODE_GRAPH_SCREEN_FX_COPY_FS);
  if (!layer.program || !copy.program || !face.program) {
    if (typeof nodeGraphDisplayGlFailed === "function") nodeGraphDisplayGlFailed(null, "Screen FX: GL program link failed");
    st.kit = null;
    return null;
  }
  const black = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, black);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.bindTexture(gl.TEXTURE_2D, null);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  st.kit = {
    gl,
    vao,
    black,
    layer: layer.program,
    layerTex: gl.getUniformLocation(layer.program, "uTex"),
    copy: copy.program,
    copyTex: gl.getUniformLocation(copy.program, "uTex"),
    face: face.program,
    faceTex: gl.getUniformLocation(face.program, "uTex"),
    faceRect: gl.getUniformLocation(face.program, "uRect"),
  };
  return st.kit;
}

/** Compiled program for a node's current source (cached per source). */
function nodeGraphScreenFxProgram(gl, nodeId, script) {
  const st = nodeGraphScreenFxState;
  const cached = st.programs.get(nodeId);
  if (cached && cached.source === script.source) return cached;
  if (cached?.program) gl.deleteProgram(cached.program);
  const linked = nodeGraphScreenFxLink(
    gl,
    NODE_GRAPH_SCREEN_FX_VS,
    `${nodeGraphScreenFxShaderHeader()}${script.source}\nvoid main() { fxColor = effect(vUv); }\n`,
  );
  const entry = { source: script.source, program: linked.program || null, error: linked.error ? nodeGraphScreenFxErrorLabel(linked.error) : "" };
  if (entry.program) {
    const p = entry.program;
    entry.uScene = gl.getUniformLocation(p, "uScene");
    entry.uResolution = gl.getUniformLocation(p, "uResolution");
    entry.uTime = gl.getUniformLocation(p, "uTime");
    entry.floats = script.floats.map((name) => [name, gl.getUniformLocation(p, name)]);
    entry.samplers = script.samplers.map((name) => [name, gl.getUniformLocation(p, name)]);
  }
  st.programs.set(nodeId, entry);
  return entry;
}

/** Plain on-face label: compile error, or the input count. */
function nodeGraphScreenFxSetStatus(nodeId, text) {
  const st = nodeGraphScreenFxState;
  if (st.status.get(nodeId) === text) return;
  st.status.set(nodeId, text);
  const el = document.querySelector(`.node-screen-space-shader-body[data-node="${CSS.escape(nodeId)}"] [data-screen-space-shader-status]`);
  if (el) {
    el.textContent = text;
    el.classList.toggle("is-error", !text.startsWith("ok"));
  }
}

function nodeGraphScreenFxStatusFor(nodeId, script) {
  return nodeGraphScreenFxState.status.get(nodeId) || `ok · ${script.inputs.length} in`;
}

function nodeGraphScreenFxNodes() {
  const nodes = nodeGraphMvp?.patch?.nodes;
  const shaders = [];
  const viewOuts = [];
  const screenOuts = [];
  const displayIns = [];
  const displayOuts = [];
  if (!Array.isArray(nodes)) return { shaders, viewOuts, screenOuts, displayIns, displayOuts };
  const bypassed = new Set(nodeGraphMvp?.patch?.bypassedNodes || []);
  for (const node of nodes) {
    if (!node?.id || bypassed.has(node.id) || node.bypass === true) continue;
    const id = String(node.id);
    if (node.type === "screenSpaceShader") {
      const script = normalizeNodeGraphScreenSpaceShader(node.screenSpaceShader);
      // A shader nothing reads (no cable leaves its 📺 out) does no work.
      if (script.enabled && (typeof nodeGraphPictureHasConsumer !== "function" || nodeGraphPictureHasConsumer(id))) shaders.push({ id, script });
    } else if (node.type === "viewOut") viewOuts.push(id);
    else if (node.type === "screenOut") screenOuts.push(id);
    else if (node.type === "displayIn") displayIns.push(node);
    else if (node.type === "displayOut") displayOuts.push(node);
  }
  // Shaders feeding shaders run upstream first (patch order otherwise).
  const ids = new Set(shaders.map((s) => s.id));
  const upstream = typeof nodeGraphPictureEdges === "function" ? nodeGraphPictureEdges().upstream : new Map();
  const ordered = [];
  const seen = new Set();
  const visit = (entry, depth) => {
    if (seen.has(entry.id) || depth > 64) return;
    seen.add(entry.id);
    for (const src of upstream.get(entry.id) || []) {
      if (ids.has(src)) visit(shaders.find((s) => s.id === src), depth + 1);
    }
    ordered.push(entry);
  };
  shaders.forEach((entry) => visit(entry, 0));
  return { shaders: ordered, viewOuts, screenOuts, displayIns, displayOuts };
}

function nodeGraphScreenFxSources() {
  if (typeof nodeGraphGlGraphState === "undefined") return [];
  const g = nodeGraphGlGraphState;
  // Back to front, as the GL graph stacks them: the cables' canvas first (it carries the room-dark quad that sits UNDER the cables and
  // the modules), then the plates / faces / screens, then the cable end dots. Cables on top of the plates would darken every screen.
  return [g.wireCanvas, g.canvas, g.dotsCanvas].filter((canvas) => canvas?.isConnected);
}

function nodeGraphScreenFxOverlay(host) {
  let canvas = document.getElementById("nodeScreenFxCanvas");
  if (!canvas || canvas.parentElement !== host) {
    canvas?.remove();
    canvas = document.createElement("canvas");
    canvas.id = "nodeScreenFxCanvas";
    canvas.className = "node-screen-fx-canvas";
    canvas.setAttribute("aria-hidden", "true");
    host.prepend(canvas);
  }
  return canvas;
}

function nodeGraphScreenFxBackground(host) {
  const st = nodeGraphScreenFxState;
  const gen = typeof nodeGraphGlGraphState !== "undefined" ? nodeGraphGlGraphState.gen : 0;
  if (st.bgGen === gen && st.bg) return st.bg;
  st.bgGen = gen;
  const css = getComputedStyle(host).backgroundColor;
  st.bg = typeof nodeGraphGlGraphParseCssColor === "function"
    ? nodeGraphGlGraphParseCssColor(css, [0, 0, 0, 1])
    : [0, 0, 0, 1];
  st.bg[3] = 1;
  return st.bg;
}

function nodeGraphScreenFxSetActive(host, on) {
  const st = nodeGraphScreenFxState;
  if (st.active === on) return;
  st.active = on;
  host?.classList.toggle("screen-fx-on", on);
  for (const canvas of nodeGraphScreenFxSources()) {
    if (on) canvas.dataset.screenFxSource = "1";
    else delete canvas.dataset.screenFxSource;
  }
  if (!on) {
    // Only clear when the patch no longer has Viewport In/Out. A one-frame
    // drop of gl-graph-on / source canvases used to wipe the overlay and look
    // like the viewport shaders vanished, then came back.
    const nodes = typeof nodeGraphScreenFxNodes === "function" ? nodeGraphScreenFxNodes() : null;
    const stillWanted = Boolean(nodes && (nodes.viewOuts.length || nodes.screenOuts.length));
    if (!stillWanted) {
      const overlay = document.getElementById("nodeScreenFxCanvas");
      overlay?.getContext("2d")?.clearRect(0, 0, overlay.width, overlay.height);
      st.lastFinal = null;
    }
  }
  // Sources switch between 2D bitmaps and face textures: repaint them once.
  if (typeof nodeGraphGlGraphPresentSoon === "function") nodeGraphGlGraphPresentSoon();
}

function nodeGraphScreenFxDraw(kit, target, program, textures) {
  const gl = kit.gl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(0, 0, target.w, target.h);
  gl.useProgram(program);
  for (let i = 0; i < textures.length; i += 1) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]);
  }
  gl.bindVertexArray(kit.vao);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bindVertexArray(null);
}

function nodeGraphScreenFxRunShader(kit, id, script, w, h, now) {
  const st = nodeGraphScreenFxState;
  const gl = kit.gl;
  const entry = nodeGraphScreenFxProgram(gl, id, script);
  if (!entry.program) {
    nodeGraphScreenFxSetStatus(id, entry.error);
    return;
  }
  nodeGraphScreenFxSetStatus(id, `ok · ${script.inputs.length} in`);
  const input = typeof nodeGraphPictureRead === "function" ? nodeGraphPictureRead(id, "rgba") : null;
  const pair = st.outputs.get(id) || [null, null];
  pair[0] = nodeGraphScreenFxSurface(gl, w, h, pair[0]);
  pair[1] = nodeGraphScreenFxSurface(gl, w, h, pair[1]);
  st.outputs.set(id, pair);
  // pair[0] is published (read by consumers); draw into pair[1], then swap.
  const target = pair[1];
  gl.useProgram(entry.program);
  gl.uniform1i(entry.uScene, 0);
  gl.uniform2f(entry.uResolution, w, h);
  gl.uniform1f(entry.uTime, now);
  for (const [name, loc] of entry.floats) {
    const v = typeof nodeGraphVideoGraphAudioLatest === "function" ? nodeGraphVideoGraphAudioLatest(id, name) : 0;
    gl.uniform1f(loc, Number.isFinite(v) ? v : 0);
  }
  const textures = [input?.texture || kit.black];
  entry.samplers.forEach(([name, loc], i) => {
    const pic = typeof nodeGraphPictureRead === "function" ? nodeGraphPictureRead(id, name) : null;
    gl.uniform1i(loc, i + 1);
    textures.push(pic?.texture || kit.black);
  });
  nodeGraphScreenFxDraw(kit, target, entry.program, textures);
  pair[1] = pair[0];
  pair[0] = target;
  if (typeof nodeGraphPicturePublish === "function") {
    nodeGraphPicturePublish(id, target.texture, w, h, { byReference: true });
  }
}

/**
 * True when the picture chain behind this node is fed all the way back: every effect on the way has its 📺 in connected to a
 * live source (Viewport In, a Vector RGB, ...; not a disabled one). An effect with nothing plugged in only makes black, so Viewport Out ignores
 * such a chain and the plain circuit shows (the shaders are off).
 */
function nodeGraphScreenFxChainFed(nodeId) {
  const table = typeof nodeGraphPictureEdges === "function" ? nodeGraphPictureEdges() : null;
  const nodes = nodeGraphMvp?.patch?.nodes;
  if (!table || !Array.isArray(nodes)) return true;
  const typeOf = new Map(nodes.map((n) => [String(n?.id || ""), String(n?.type || "")]));
  const seen = new Set();
  const fed = (id) => {
    if (seen.has(id)) return true; // a feedback loop: not a missing source
    seen.add(id);
    const def = nodeGraphModuleDefinitions?.[typeOf.get(id)];
    if (!def || !Array.isArray(def.inputs) || !def.inputs.includes("rgba")) {
      // A source. A disabled one (Viewport In bypassed) makes nothing new: its last picture would just sit there, frozen.
      return !(typeof nodeGraphNodeIsBypassed === "function" && nodeGraphNodeIsBypassed(id));
    }
    const feeds = table.inlets.get(`${id}\u0000rgba`);
    if (!feeds || !feeds.length) return false;
    return feeds.some((feed) => fed(feed));
  };
  return fed(nodeId);
}

/** One frame. Returns the surface to show, or null when the screen is not involved. */
function nodeGraphScreenFxRender(host, nodes, onScreen) {
  const st = nodeGraphScreenFxState;
  const dev = typeof nodeGraphPictureDevice === "function" ? nodeGraphPictureDevice() : null;
  const gl = dev?.gl;
  if (!gl || gl.isContextLost()) return null;
  const kit = nodeGraphScreenFxKit(gl);
  if (!kit) return null;
  const sources = nodeGraphScreenFxSources();
  const base = sources[0];
  const w = Math.max(1, Math.min(NODE_GRAPH_SCREEN_FX_MAX, (base?.width | 0) || 512));
  const h = Math.max(1, Math.min(NODE_GRAPH_SCREEN_FX_MAX, (base?.height | 0) || 512));
  const prevProgram = gl.getParameter(gl.CURRENT_PROGRAM);
  const prevActive = gl.getParameter(gl.ACTIVE_TEXTURE);
  gl.disable(gl.SCISSOR_TEST);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  // 0. Display In: this frame's raw module-display layer, before the effects that read it.
  nodeGraphDisplayFxCapture(kit, nodes);
  // 1. Picture effects (Screen Space Shaders), upstream first.
  const now = performance.now() / 1000;
  for (const { id, script } of nodes.shaders) nodeGraphScreenFxRunShader(kit, id, script, w, h, now);
  // 1b. Display Out: the picture the display faces sample on their next plates replay (before the scene below).
  nodeGraphDisplayFxResolve(nodes);
  let final = null;
  if (onScreen && base) {
    // 2. Scene: workspace background, then each layer in z order (premultiplied alpha).
    st.scene = nodeGraphScreenFxSurface(gl, w, h, st.scene);
    const bg = nodeGraphScreenFxBackground(host);
    gl.bindFramebuffer(gl.FRAMEBUFFER, st.scene.fbo);
    gl.viewport(0, 0, w, h);
    gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    // The layer textures are premultiplied (every picture / face texture is): ONE, not SRC_ALPHA, or anything partly transparent
    // (a lit screen over a dimmed plate, glows, text edges) gets multiplied by its alpha twice and goes dark.
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.useProgram(kit.layer);
    gl.uniform1i(kit.layerTex, 0);
    let sourceTextures = 0;
    for (const canvas of sources) {
      const face = typeof nodeGraphSharedGlFaceTexture === "function" ? nodeGraphSharedGlFaceTexture(canvas) : null;
      if (face?.texture) {
        sourceTextures += 1;
        nodeGraphScreenFxDraw(kit, st.scene, kit.layer, [face.texture]);
      }
    }
    gl.disable(gl.BLEND);
    // Mid-rebuild the graph canvases can exist without a face texture for a
    // frame (resize or a present still in flight). Compositing that empty
    // scene would flash the raw/blank view through the overlay.
    if (!sourceTextures && st.lastFinal?.texture) {
      for (let i = 0; i < 5; i += 1) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(prevActive);
      gl.useProgram(prevProgram);
      return st.lastFinal;
    }
    // 3. Screen: Viewport Out's picture, else the plain scene.
    let screen = null;
    for (const id of (st.peek ? [] : nodes.screenOuts)) {
      // Viewport Out only replaces the screen while its chain is fed. With nothing plugged into an effect on the way (Screen
      // Space In disconnected) it would only be black, so the shaders are simply off: the plain circuit shows.
      if (!nodeGraphScreenFxChainFed(id)) continue;
      screen = typeof nodeGraphPictureRead === "function" ? nodeGraphPictureRead(id, "rgba") : null;
      if (screen?.texture) break;
    }
    final = st.scene;
    if (screen?.texture) {
      st.screen = nodeGraphScreenFxSurface(gl, w, h, st.screen);
      gl.useProgram(kit.copy);
      gl.uniform1i(kit.copyTex, 0);
      nodeGraphScreenFxDraw(kit, st.screen, kit.copy, [screen.texture]);
      final = st.screen;
    }
    // 4. Viewport In: this frame's SCENE (not the final screen) into the view texture nobody reads now, published for the
    // next frame. Using the final screen here made In -> Out a closed loop that never took in a new frame (frozen view).
    if (nodes.viewOuts.length) {
      st.views[0] = nodeGraphScreenFxSurface(gl, w, h, st.views[0]);
      st.views[1] = nodeGraphScreenFxSurface(gl, w, h, st.views[1]);
      const view = st.views[st.viewIndex];
      gl.useProgram(kit.copy);
      gl.uniform1i(kit.copyTex, 0);
      nodeGraphScreenFxDraw(kit, view, kit.copy, [st.scene.texture]);
      for (const id of nodes.viewOuts) {
        if (typeof nodeGraphPicturePublish === "function") nodeGraphPicturePublish(id, view.texture, w, h, { byReference: true });
      }
      st.viewIndex ^= 1;
    }
  }
  for (let i = 0; i < 5; i += 1) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.activeTexture(prevActive);
  gl.useProgram(prevProgram);
  if (final?.texture) st.lastFinal = final;
  return final;
}

/** A module's parameter as a number. The fallback is its definition's default (definitions are the only source). */
function nodeGraphDisplayFxParam(node, key) {
  const def = nodeGraphModuleDefinitions?.[node?.type]?.parameters?.find((p) => p.key === key);
  return nodeGraphNodeParamNumber(node, key, Number(def?.defaultValue));
}

const NODE_GRAPH_DISPLAY_FX_PICTURE_TYPES = new Set(["screenSpaceShader", "viewOut", "screenOut", "displayIn", "displayOut"]);

/**
 * Picture modules: their face previews a 📺 picture they make or read (the video-graph types, Screen Space Shader, Viewport
 * and Display In / Out). Include Picture Modules (Display In) decides whether their faces join the layer.
 */
function nodeGraphDisplayFxIsPicture(nodeId) {
  const d = nodeGraphScreenFxState.display;
  const nodes = nodeGraphMvp?.patch?.nodes;
  if (d.typeNodes !== nodes) {
    d.typeNodes = nodes;
    d.pictureIds = new Set();
    for (const node of Array.isArray(nodes) ? nodes : []) {
      const type = String(node?.type || "");
      if (NODE_GRAPH_DISPLAY_FX_PICTURE_TYPES.has(type)
        || (typeof nodeGraphVideoGraphIsVideoType === "function" && nodeGraphVideoGraphIsVideoType(type))) {
        d.pictureIds.add(String(node.id));
      }
    }
  }
  return d.pictureIds.has(String(nodeId || ""));
}

/** Display In or Display Out joined or left the patch. Off forgets every face record and shows raw faces again. */
function nodeGraphDisplayFxSetOn(on) {
  const d = nodeGraphScreenFxState.display;
  if (d.on === on) return;
  d.on = on;
  if (on) {
    // Learn where the faces are now (the next plates pass reports them).
    if (typeof nodeGraphGlGraphPresentDisplaysSoon === "function") nodeGraphGlGraphPresentDisplaysSoon();
    return;
  }
  d.faces = new Map();
  if (d.out) {
    d.out = null;
    d.outKey = "";
    if (typeof nodeGraphGlGraphPresentDisplaysSoon === "function") nodeGraphGlGraphPresentDisplaysSoon();
  }
}

/**
 * gl-line-renderer, start of any batch draw. A new workspace plates pass re-reports every face it draws, so drop the old
 * records, but keep faces that left the workspace for the Performance view (a display tile or a whole-module tile): they
 * stay in the layer at the rect they had in the circuit, so the Performance view crops the same processed picture.
 */
function nodeGraphDisplayFxBatchStart(batch) {
  const d = nodeGraphScreenFxState.display;
  if (!d.on || typeof nodeGraphGlGraphState === "undefined") return;
  const g = nodeGraphGlGraphState;
  if (g.view || !batch || batch.canvas !== g.canvas) return;
  const host = document.getElementById("nodeGraphWorkspace");
  const kept = new Map();
  for (const [face, rec] of d.faces) {
    const owner = face.owner;
    if (face.texture && owner?.isConnected && host && !host.contains(owner)) kept.set(face, rec);
  }
  d.faces = kept;
}

/**
 * gl-line-renderer drawImages, once per display face quad. In the workspace plates pass it records where the face lands
 * (quad: snapped zoom-1 world box). Returns what the face should sample instead of its own texture, or null:
 * { texture, rect: layer uv at the quad's top-left and bottom-right, spill: world box to grow the quad to (Mask Off) }.
 */
function nodeGraphDisplayFxFor(batch, im, face, quad) {
  const d = nodeGraphScreenFxState.display;
  if (!d.on || typeof nodeGraphGlGraphState === "undefined") return null;
  const g = nodeGraphGlGraphState;
  const cam = batch.camera;
  const workspace = !g.view && batch.canvas === g.canvas && Boolean(cam);
  let rec = null;
  if (workspace) {
    const k = (cam.zoom > 0 ? cam.zoom : 1) * (batch.scale > 0 ? batch.scale : 1);
    const cx = cam.x || 0;
    const cy = cam.y || 0;
    rec = {
      nodeId: String(im.nodeId || ""),
      picture: nodeGraphDisplayFxIsPicture(im.nodeId),
      nearest: Boolean(im.nearest),
      x0: (quad.x0 - cx) * k,
      y0: (quad.y0 - cy) * k,
      x1: (quad.x1 - cx) * k,
      y1: (quad.y1 - cy) * k,
      W: batch.w,
      H: batch.h,
    };
    // Re-insert: the map keeps this pass's draw order (back to front) for the layer.
    d.faces.delete(face);
    d.faces.set(face, rec);
  } else {
    rec = d.faces.get(face) || null;
  }
  const out = d.out;
  if (!out || !rec || (rec.picture && !out.include)) return null;
  const rect = [rec.x0 / rec.W, 1 - rec.y0 / rec.H, rec.x1 / rec.W, 1 - rec.y1 / rec.H];
  const plate = workspace && !out.mask ? im.plate : null;
  const spill = plate ? { x0: plate.x, y0: plate.y, x1: plate.x + plate.w, y1: plate.y + plate.h } : null;
  return { texture: out.texture, rect, spill };
}

/**
 * Display In: copy every recorded raw face texture into the layer buffer nobody reads now (transparent elsewhere, the
 * workspace canvas's device size) and publish it for the next frame. Skipped while nothing reads Display In.
 */
function nodeGraphDisplayFxCapture(kit, nodes) {
  const d = nodeGraphScreenFxState.display;
  const input = nodes.displayIns[0];
  if (!input || typeof nodeGraphGlGraphState === "undefined") return;
  const id = String(input.id);
  if (typeof nodeGraphPictureHasConsumer === "function" && !nodeGraphPictureHasConsumer(id)) return;
  const canvas = nodeGraphGlGraphState.canvas;
  const w = Math.max(1, Math.min(NODE_GRAPH_SCREEN_FX_MAX, (canvas?.width | 0) || 1));
  const h = Math.max(1, Math.min(NODE_GRAPH_SCREEN_FX_MAX, (canvas?.height | 0) || 1));
  const gl = kit.gl;
  d.layers[0] = nodeGraphScreenFxSurface(gl, w, h, d.layers[0]);
  d.layers[1] = nodeGraphScreenFxSurface(gl, w, h, d.layers[1]);
  const target = d.layers[d.layerIndex];
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const include = nodeGraphDisplayFxParam(input, "includePictureModules") !== 0;
  gl.useProgram(kit.face);
  gl.uniform1i(kit.faceTex, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(kit.vao);
  for (const [face, rec] of d.faces) {
    if (!face.texture || (rec.picture && !include)) continue;
    const l = rec.x0 / rec.W;
    const r = rec.x1 / rec.W;
    const b = 1 - rec.y1 / rec.H;
    const t = 1 - rec.y0 / rec.H;
    if (r <= 0 || l >= 1 || t <= 0 || b >= 1) continue;
    gl.bindTexture(gl.TEXTURE_2D, face.texture);
    // Same filter as the face's own quad (nearest past 2.5x or a pinned face).
    const filter = rec.nearest ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.uniform4f(kit.faceRect, l, b, r, t);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  gl.bindVertexArray(null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  if (typeof nodeGraphPicturePublish === "function") nodeGraphPicturePublish(id, target.texture, w, h, { byReference: true });
  d.layerIndex ^= 1;
}

/**
 * Display Out: while its chain is fed and R peek is off, its picture is what the display faces sample (null = their raw
 * textures). Its picture changes every frame, so the plates batch replays every frame while it is on, and once when it
 * turns off or its switches change.
 */
function nodeGraphDisplayFxResolve(nodes) {
  const st = nodeGraphScreenFxState;
  const d = st.display;
  const output = nodes.displayOuts[0];
  let out = null;
  if (d.on && output && !st.peek && nodeGraphScreenFxChainFed(String(output.id))) {
    const picture = typeof nodeGraphPictureRead === "function" ? nodeGraphPictureRead(String(output.id), "rgba") : null;
    if (picture?.texture) {
      const input = nodes.displayIns[0];
      out = {
        texture: picture.texture,
        mask: nodeGraphDisplayFxParam(output, "maskToTiles") !== 0,
        include: nodeGraphDisplayFxParam(input || { type: "displayIn" }, "includePictureModules") !== 0,
      };
    }
  }
  const key = out ? `${out.mask ? 1 : 0}${out.include ? 1 : 0}` : "";
  const changed = key !== d.outKey;
  d.out = out;
  d.outKey = key;
  if ((out || changed) && typeof nodeGraphGlGraphPresentDisplaysSoon === "function") nodeGraphGlGraphPresentDisplaysSoon();
}

function nodeGraphScreenFxTick() {
  const st = nodeGraphScreenFxState;
  st.raf = requestAnimationFrame(nodeGraphScreenFxTick);
  const host = document.getElementById("nodeGraphWorkspace");
  if (!host) return;
  const nodes = nodeGraphScreenFxNodes();
  const displayOn = nodes.displayIns.length > 0 || nodes.displayOuts.length > 0;
  nodeGraphDisplayFxSetOn(displayOn);
  // The circuit view is a picture only while Viewport In or Viewport Out is in the patch.
  const onScreen = (nodes.viewOuts.length > 0 || nodes.screenOuts.length > 0)
    && host.classList.contains("gl-graph-on") && host.clientWidth > 0;
  nodeGraphScreenFxSetActive(host, onScreen);
  for (const id of st.programs.keys()) {
    if (!nodes.shaders.some((s) => s.id === id)) st.programs.delete(id);
  }
  for (const id of st.outputs.keys()) {
    if (!nodes.shaders.some((s) => s.id === id)) st.outputs.delete(id);
  }
  if (!onScreen && !nodes.shaders.length && !displayOn) return;
  if (onScreen) {
    // The GL graph can recreate its canvases: keep every source on face textures.
    for (const canvas of nodeGraphScreenFxSources()) {
      if (canvas.dataset.screenFxSource !== "1") {
        canvas.dataset.screenFxSource = "1";
        if (typeof nodeGraphGlGraphPresentSoon === "function") nodeGraphGlGraphPresentSoon();
      }
    }
  }
  const final = nodeGraphScreenFxRender(host, nodes, onScreen);
  st.frames += 1;
  if (!final) return;
  const overlay = nodeGraphScreenFxOverlay(host);
  if (overlay.width !== final.w || overlay.height !== final.h) {
    overlay.width = final.w;
    overlay.height = final.h;
  }
  if (typeof nodeGraphPicturePresent === "function") {
    nodeGraphPicturePresent(final.texture, final.w, final.h, overlay, final.w, final.h);
  }
}

if (typeof window !== "undefined" && !nodeGraphScreenFxState.raf) {
  nodeGraphScreenFxState.raf = requestAnimationFrame(nodeGraphScreenFxTick);
}
