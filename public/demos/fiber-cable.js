// Spectrum cable placeholder preview (fiber-optic look). No audio graph,
// module registration or STFT engine: blocks are drawn labels only.
// The look lives in gl-line-renderer.js: SPECTRAL_FIBER_OPTIC_STYLE + fiberOpticColour().
(() => {
  const style = { ...nodeGraphSpectralFiberStyle };
  const canvas = document.getElementById("preview"), scene = canvas.parentElement;
  const pauseButton = document.getElementById("pause");
  const nodes = [
    { x: 60, y: 200, label: "STFT In" },
    { x: 400, y: 120, label: "Smear" },
    { x: 740, y: 260, label: "STFT Out" },
  ];
  const BW = 160, BH = 112;
  let frame = 0, lastTime = null, dragging = null, W = 1, H = 1, ratio = 1, visible = true;
  let paused = new URLSearchParams(location.search).has("still");
  const debug = { style, draws: 0 };
  window.spectrumFiberDemo = debug;

  function curve(a, b) {
    const points = new Float32Array(130), reach = Math.max(70, Math.abs(b.x - a.x) * .55);
    for (let i = 0; i <= 64; i++) {
      const t = i / 64, u = 1 - t;
      points[i * 2] = u * u * u * a.x + 3 * u * u * t * (a.x + reach) + 3 * u * t * t * (b.x - reach) + t * t * t * b.x;
      points[i * 2 + 1] = u * u * u * a.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * b.y;
    }
    return points;
  }
  function resize() {
    W = scene.clientWidth; H = scene.clientHeight;
    const limit = nodeGraphPictureDevice()?.canvas.width || 4096;
    ratio = Math.min(3, window.devicePixelRatio || 1, limit / Math.max(1, W, H));
    canvas.width = Math.max(1, Math.round(W * ratio)); canvas.height = Math.max(1, Math.round(H * ratio));
    requestDraw();
  }
  function requestDraw() { if (!frame && !document.hidden && visible) frame = requestAnimationFrame(draw); }
  function draw(time) {
    frame = 0;
    if (document.hidden || !visible) { lastTime = null; return; }
    if (!paused && lastTime !== null) style.phase += style.fiberPulseSpeed * (time - lastTime) / 1000;
    lastTime = paused ? null : time;
    const zoom = Math.min(1.4, W / 980, H / 520), camera = { x: 480 - W / (2 * zoom), y: 250 - H / (2 * zoom), zoom };
    const batch = nodeGraphGlLinesBegin(canvas, [.035, .045, .055, 1], { edge: "chrome", camera, scale: ratio, spectralWire: style });
    if (!batch) return;
    const text = (s, x, y, px = 15, rgba = [.88, .9, .88, 1]) => nodeGraphGlLinesText(batch, s, x, y, { px, family: "monospace", rgba });
    for (let x = -200; x <= 1200; x += 28) nodeGraphGlLinesSegment(batch, x, -200, x, 740, .15, 1, [.18, .24, .26, .35]);
    for (let y = -200; y <= 740; y += 28) nodeGraphGlLinesSegment(batch, -200, y, 1200, y, .15, 1, [.18, .24, .26, .35]);
    const jack = nodeGraphGlLinesCss(nodeGraphJackChannelCssColor("magenta"));
    const audio = [.89, .65, .4, 1];
    const outOf = (n) => ({ x: n.x + BW, y: n.y + 65 }), inTo = (n) => ({ x: n.x, y: n.y + 65 });
    // Ordinary audio cables in/out of the chain, for comparison.
    nodeGraphGlLinesRibbon(batch, curve({ x: -120, y: 265 }, inTo(nodes[0])), 1.5, 2, audio, 0, .5);
    nodeGraphGlLinesRibbon(batch, curve(outOf(nodes[2]), { x: 1080, y: 325 }), 1.5, 2, audio, 0, .5);
    // Spectrum cables (frames) between the chain blocks.
    const ends = [];
    for (let i = 0; i < 2; i++) {
      const a = outOf(nodes[i]), b = inTo(nodes[i + 1]);
      nodeGraphGlLinesRibbon(batch, curve(a, b), style.width / 2, 2, jack, 0, .5, { spectral: true });
      ends.push(a, b);
    }
    nodeGraphGlLinesRibbon(batch, new Float32Array([240, 470, 720, 470]), style.width / 2, 2, jack, 0, .5, { spectral: true });
    text("Straight reference", 480, 445, 13, [.62, .68, .69, 1]);
    for (const n of nodes) {
      nodeGraphGlLinesRect(batch, n.x, n.y, BW, BH, [.22, .29, .32, 1]);
      nodeGraphGlLinesRect(batch, n.x + 1, n.y + 1, BW - 2, BH - 2, [.025, .035, .045, 1]);
      text(n.label, n.x + BW / 2, n.y + 30, 18); text("Spectrum", n.x + BW / 2, n.y + 87, 13, jack);
    }
    for (const p of ends) { nodeGraphGlLinesDot(batch, p.x, p.y, 5.5, 1, jack); nodeGraphGlLinesDot(batch, p.x, p.y, 3.5, 1, [.055, .07, .085, 1]); }
    nodeGraphGlLinesEnd(batch);
    debug.draws++;
    if (!paused) requestDraw();
  }
  function world(event) {
    const r = canvas.getBoundingClientRect(), zoom = Math.min(1.4, W / 980, H / 520);
    return { x: 480 + (event.clientX - r.left - W / 2) / zoom, y: 250 + (event.clientY - r.top - H / 2) / zoom };
  }
  canvas.addEventListener("pointerdown", (event) => {
    const p = world(event), node = nodes.find((n) => p.x >= n.x && p.x <= n.x + BW && p.y >= n.y && p.y <= n.y + BH);
    if (!node) return;
    dragging = { node, x: p.x - node.x, y: p.y - node.y }; canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const p = world(event); dragging.node.x = p.x - dragging.x; dragging.node.y = p.y - dragging.y; requestDraw();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(type, () => { dragging = null; });
  pauseButton.textContent = paused ? "▶" : "⏸";
  pauseButton.addEventListener("click", () => {
    paused = !paused; pauseButton.textContent = paused ? "▶" : "⏸";
    pauseButton.setAttribute("aria-label", paused ? "Play light pulses" : "Pause light pulses"); requestDraw();
  });
  document.addEventListener("visibilitychange", () => { lastTime = null; if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; } else requestDraw(); });
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting; lastTime = null;
    if (!visible && frame) { cancelAnimationFrame(frame); frame = 0; } else requestDraw();
  }).observe(canvas);
  new ResizeObserver(resize).observe(scene);
})();
