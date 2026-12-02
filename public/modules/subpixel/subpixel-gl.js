const NODE_GRAPH_SUBPIXEL_GL_REV = 4;
const NODE_GRAPH_SUBPIXEL_MAX = 4096;

(function initNodeGraphSubpixelGl(global) {
  const KEY = "_subpixelGl";
  let sharedDevice = null;
  let linkFailedGl = null;

  function reportFailure(host, reason) {
    if (host && typeof nodeGraphDisplayGlFailed === "function") nodeGraphDisplayGlFailed(host, reason);
  }

  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  // Subpixel pixelates IN PLACE, in the incoming picture's own pixel space (for Display In that is each display on
  // its own, anchored at its top-left; for Viewport In the screen). The picture is never magnified, panned or moved: the output pixel at
  // destPx shows the picture at destPx, grouped into cells of Pixel Size x Pixel Size picture pixels, and each
  // cell is split into R, G and B sites. Nothing here reads graph zoom, graph pan, gl_FragCoord, the face rect
  // or devicePixelRatio. Below 1.5 px the grid fades to the plain picture; above 4 px it is fully the triad look.
  // No extra clamp: the 8-bit target clips on write.
  const FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uPic;
    uniform float uHasPic;
    uniform vec2 uOutSize;
    uniform float uPixelSize;
    uniform float uLayout;
    uniform float uGap;
    uniform float uGlow;
    uniform float uScanlines;
    uniform float uCompensate;
    uniform float uSpace;

    vec3 srgbToLin(vec3 c) {
      vec3 lo = c / 12.92;
      vec3 hi = pow((c + 0.055) / 1.055, vec3(2.4));
      vec3 t = step(c, vec3(0.04045));
      return mix(hi, lo, t);
    }

    vec3 linToSrgb(vec3 c) {
      c = max(c, vec3(0.0));
      vec3 lo = 12.92 * c;
      vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
      vec3 t = step(c, vec3(0.0031308));
      return mix(hi, lo, t);
    }

    float profile(float dist, float halfWidth) {
      float hw = max(halfWidth, 1e-5);
      float inner = hw * (1.0 - 0.85 * uGlow);
      float outer = hw + (0.35 * hw + 0.06) * uGlow;
      return 1.0 - smoothstep(inner, max(outer, inner + 1e-5), dist);
    }

    // Mask glow: same profile as above at the default Gap of 0.2 or below, so the
    // default look is unchanged. Above that, the inward and outward spreads grow
    // from the default-gap stripe softness (half-width 2/15) by gap / 0.2, so the
    // halo keeps bleeding into the widening dark matrix instead of shrinking with
    // the core. Scanlines keep calling profile() and are unaffected.
    float maskProfile(float dist, float halfWidth) {
      float hw = max(halfWidth, 1e-5);
      float gap = clamp(uGap, 0.0, 1.0);
      float useRef = step(0.20001, gap);
      float scale = gap / 0.2;
      float refHw = 2.0 / 15.0;
      float spreadIn = mix(hw * 0.85 * uGlow, refHw * 0.85 * uGlow * scale, useRef);
      float spreadOut = mix((0.35 * hw + 0.06) * uGlow, (0.35 * refHw + 0.06) * uGlow * scale, useRef);
      float inner = max(hw - spreadIn, 0.0);
      float outer = hw + spreadOut;
      return 1.0 - smoothstep(inner, max(outer, inner + 1e-5), dist);
    }

    float scanAt(float fy) {
      if (uScanlines <= 1e-5) return 1.0;
      float halfY = 0.5 * (1.0 - 0.85 * uScanlines);
      return profile(abs(fy - 0.5), halfY);
    }

    vec3 stripeMask(vec2 frac, bool bgr, bool horizontal, bool soft) {
      vec2 f = horizontal ? frac.yx : frac;
      float third = 1.0 / 3.0;
      float usable = third * (1.0 - clamp(uGap, 0.0, 1.0));
      float halfW = 0.5 * usable;
      if (soft) halfW *= 0.92;
      float scan = scanAt(f.y);
      vec3 mask;
      mask.r = maskProfile(abs(f.x - (1.0 / 6.0)), halfW) * scan;
      mask.g = maskProfile(abs(f.x - 0.5), halfW) * scan;
      mask.b = maskProfile(abs(f.x - (5.0 / 6.0)), halfW) * scan;
      return bgr ? mask.bgr : mask;
    }

    vec3 discMask(vec2 p, vec2 c, float radius) {
      return vec3(maskProfile(length(p - c), radius));
    }

    vec3 pentileMask(vec2 frac) {
      float radius = 0.25 * (1.0 - 0.85 * clamp(uGap, 0.0, 1.0));
      vec3 mask = vec3(0.0);
      mask.r = discMask(frac, vec2(0.75, 0.25), radius).r;
      mask.b = discMask(frac, vec2(0.25, 0.75), radius).b;
      mask.g = max(
        discMask(frac, vec2(0.25, 0.25), radius).g,
        discMask(frac, vec2(0.75, 0.75), radius).g
      );
      return mask * scanAt(frac.y);
    }

    vec3 shadowMask(vec2 frac) {
      float radius = 0.22 * (1.0 - 0.85 * clamp(uGap, 0.0, 1.0));
      vec3 mask = vec3(0.0);
      mask.r = discMask(frac, vec2(0.50, 0.30), radius).r;
      mask.g = discMask(frac, vec2(0.28, 0.72), radius).g;
      mask.b = discMask(frac, vec2(0.72, 0.72), radius).b;
      return mask * scanAt(frac.y);
    }

    vec3 layoutMask(vec2 frac, vec2 cell) {
      float id = uLayout;
      if (id < 0.5) return stripeMask(frac, false, false, false);
      if (id < 1.5) return stripeMask(frac, true, false, false);
      if (id < 2.5) return stripeMask(frac, false, true, false);
      if (id < 3.5) return pentileMask(frac);
      if (id < 4.5) return stripeMask(frac, false, false, true);
      // Shadow mask: odd rows shift half a cell so the triads pack as a delta lattice.
      float stagger = mod(cell.y, 2.0) * 0.5;
      vec2 shifted = vec2(fract(frac.x - stagger), frac.y);
      return shadowMask(shifted);
    }

    vec3 maskIntegral() {
      float gap = clamp(uGap, 0.0, 1.0);
      float scan = mix(1.0, 0.15, uScanlines);
      float glowBoost = mix(1.0, 1.12, uGlow);
      float stripe = (1.0 / 3.0) * (1.0 - gap) * scan * glowBoost;
      float discArea = 3.14159265 * pow(0.22 * (1.0 - 0.85 * gap), 2.0) * scan * glowBoost;
      float pentiR = 3.14159265 * pow(0.25 * (1.0 - 0.85 * gap), 2.0) * scan * glowBoost;
      float id = uLayout;
      if (id < 2.5) return vec3(max(stripe, 1e-4));
      if (id < 3.5) return max(vec3(pentiR, pentiR * 2.0, pentiR), vec3(1e-4));
      if (id < 4.5) return vec3(max(stripe * 0.9, 1e-4));
      return vec3(max(discArea, 1e-4));
    }

    vec3 sampleAt(vec2 uv) {
      if (uHasPic < 0.5) return vec3(0.0);
      vec4 t = texture2D(uPic, uv);
      return t.a > 1e-4 ? t.rgb / t.a : vec3(0.0);
    }

    // Average of the picture over one cell (4 x 4 taps) so a cell takes the mean colour, not one point sample.
    vec3 cellAverage(vec2 centerPx, float size) {
      vec3 acc = vec3(0.0);
      for (int j = 0; j < 4; j++) {
        for (int i = 0; i < 4; i++) {
          vec2 off = (vec2(float(i), float(j)) + 0.5) / 4.0 - 0.5;
          acc += sampleAt((centerPx + off * size) / uOutSize);
        }
      }
      return acc / 16.0;
    }

    void main() {
      vec2 outSize = max(uOutSize, vec2(1.0));
      float pixelSize = max(uPixelSize, 1.0);
      vec2 destPx = vUv * outSize;
      vec2 cellF = destPx / pixelSize;
      vec2 cell = floor(cellF);
      vec2 frac = cellF - cell;
      vec3 filtered = sampleAt(vUv);
      vec3 src = cellAverage((cell + 0.5) * pixelSize, pixelSize);
      vec3 mask = layoutMask(frac, cell);
      vec3 comp = mix(vec3(1.0), 1.0 / maskIntegral(), clamp(uCompensate, 0.0, 1.0));
      vec3 gridded = src * mask * comp;
      if (uSpace > 0.5) {
        filtered = srgbToLin(filtered);
        gridded = srgbToLin(src) * mask * comp;
      }
      float fade = smoothstep(1.5, 4.0, pixelSize);
      vec3 col = mix(filtered, gridded, fade);
      if (uSpace > 0.5) col = linToSrgb(col);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function link(gl, vsSrc, fsSrc) {
    return SoemGl.link(gl, vsSrc, fsSrc, "subpixel-gl.js");
  }

  function createSurface(gl, w, h) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const internal = (gl.RGBA8 !== undefined) ? gl.RGBA8 : gl.RGBA;
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    if (!ok) {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
      return null;
    }
    return { texture, framebuffer, width: w, height: h };
  }

  function destroySurface(gl, surface) {
    if (!surface || !gl) return;
    if (surface.framebuffer) gl.deleteFramebuffer(surface.framebuffer);
    if (surface.texture) gl.deleteTexture(surface.texture);
  }

  function getSharedDevice() {
    if (sharedDevice?.gl && !sharedDevice.gl.isContextLost() && sharedDevice.rev === NODE_GRAPH_SUBPIXEL_GL_REV) {
      return sharedDevice;
    }
    sharedDevice = null;
    const picture = typeof nodeGraphPictureDevice === "function" ? nodeGraphPictureDevice() : null;
    if (!picture?.gl) return null;
    const { gl } = picture;
    if (linkFailedGl === gl && !gl.isContextLost()) return null;
    const program = link(gl, VERT, FRAG);
    if (!program) {
      linkFailedGl = gl;
      return null;
    }
    sharedDevice = {
      rev: NODE_GRAPH_SUBPIXEL_GL_REV,
      gl,
      quad: SoemGl.quad(gl),
      program,
      aPos: gl.getAttribLocation(program, "aPos"),
      uPic: gl.getUniformLocation(program, "uPic"),
      uHasPic: gl.getUniformLocation(program, "uHasPic"),
      uOutSize: gl.getUniformLocation(program, "uOutSize"),
      uPixelSize: gl.getUniformLocation(program, "uPixelSize"),
      uLayout: gl.getUniformLocation(program, "uLayout"),
      uGap: gl.getUniformLocation(program, "uGap"),
      uGlow: gl.getUniformLocation(program, "uGlow"),
      uScanlines: gl.getUniformLocation(program, "uScanlines"),
      uCompensate: gl.getUniformLocation(program, "uCompensate"),
      uSpace: gl.getUniformLocation(program, "uSpace"),
    };
    return sharedDevice;
  }

  function ensureRenderer(host, width, height) {
    const device = getSharedDevice();
    if (!host) return null;
    if (!device?.gl) {
      if (linkFailedGl) reportFailure(host, "Subpixel: GL program link failed");
      return null;
    }
    const gl = device.gl;
    const w = Math.max(8, Math.min(NODE_GRAPH_SUBPIXEL_MAX, width | 0));
    const h = Math.max(8, Math.min(NODE_GRAPH_SUBPIXEL_MAX, height | 0));
    let renderer = host[KEY];
    if (renderer?.alive && renderer.width === w && renderer.height === h && renderer.rev === NODE_GRAPH_SUBPIXEL_GL_REV) {
      renderer.device = device;
      renderer.gl = gl;
      return renderer;
    }
    const size = `${w}x${h}`;
    if (host[KEY + "Failed"] === size) return null;
    disposeRenderer(host);
    const shown = createSurface(gl, w, h);
    const spare = createSurface(gl, w, h);
    if (!shown || !spare) {
      destroySurface(gl, shown);
      destroySurface(gl, spare);
      host[KEY + "Failed"] = size;
      reportFailure(host, "Subpixel: framebuffer incomplete");
      return null;
    }
    host[KEY + "Failed"] = "";
    const blackTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, blackTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.bindTexture(gl.TEXTURE_2D, null);
    renderer = {
      alive: true,
      rev: NODE_GRAPH_SUBPIXEL_GL_REV,
      gl,
      device,
      shown,
      spare,
      width: w,
      height: h,
      blackTex,
    };
    host[KEY] = renderer;
    return renderer;
  }

  function disposeRenderer(host) {
    const renderer = host?.[KEY];
    if (!renderer) return;
    renderer.alive = false;
    const gl = renderer.gl;
    if (gl && !gl.isContextLost()) {
      destroySurface(gl, renderer.shown);
      destroySurface(gl, renderer.spare);
      if (renderer.blackTex) gl.deleteTexture(renderer.blackTex);
    }
    host[KEY] = null;
  }

  function wipeRenderer(host) {
    const renderer = host?.[KEY];
    if (!renderer?.alive) return;
    const gl = renderer.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, renderer.shown.framebuffer);
    gl.viewport(0, 0, renderer.width, renderer.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, renderer.spare.framebuffer);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function step(host, options) {
    const renderer = host?.[KEY];
    if (!renderer?.alive) return false;
    const { gl, device } = renderer;
    const picTex = options.picture?.texture || renderer.blackTex;
    gl.bindFramebuffer(gl.FRAMEBUFFER, renderer.spare.framebuffer);
    gl.viewport(0, 0, renderer.width, renderer.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(device.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, device.quad);
    gl.enableVertexAttribArray(device.aPos);
    gl.vertexAttribPointer(device.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, picTex);
    gl.uniform1i(device.uPic, 0);
    gl.uniform1f(device.uHasPic, options.picture?.texture ? 1 : 0);
    gl.uniform2f(device.uOutSize, renderer.width, renderer.height);
    gl.uniform1f(device.uPixelSize, Number(options.pixelSize) > 0 ? Number(options.pixelSize) : 8);
    gl.uniform1f(device.uLayout, Number(options.layout) || 0);
    gl.uniform1f(device.uGap, Number.isFinite(Number(options.gap)) ? Number(options.gap) : 0.2);
    gl.uniform1f(device.uGlow, Number.isFinite(Number(options.glow)) ? Number(options.glow) : 0.25);
    gl.uniform1f(device.uScanlines, Number(options.scanlines) || 0);
    gl.uniform1f(device.uCompensate, Number.isFinite(Number(options.compensate)) ? Number(options.compensate) : 1);
    gl.uniform1f(device.uSpace, Number(options.space) || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    const finished = renderer.spare;
    renderer.spare = renderer.shown;
    renderer.shown = finished;
    if (options.nodeId && typeof nodeGraphPicturePublish === "function") {
      nodeGraphPicturePublish(options.nodeId, renderer.shown.texture, renderer.width, renderer.height, { byReference: true });
    }
    return true;
  }

  function presentTo(host, destCtx, width, height) {
    const renderer = host?.[KEY];
    if (!renderer?.alive || !destCtx) return false;
    if (typeof nodeGraphPicturePresent !== "function") return false;
    return nodeGraphPicturePresent(
      renderer.shown.texture,
      renderer.width,
      renderer.height,
      destCtx?.canvas || destCtx,
      width,
      height,
    );
  }

  global.nodeGraphSubpixelGlEnsure = ensureRenderer;
  global.nodeGraphSubpixelGlDispose = disposeRenderer;
  global.nodeGraphSubpixelGlWipe = wipeRenderer;
  global.nodeGraphSubpixelGlStep = step;
  global.nodeGraphSubpixelGlPresent = presentTo;
})(typeof globalThis !== "undefined" ? globalThis : window);
