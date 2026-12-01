// Shared SVG curve drawing for the Gradient and Pitch Mutator Command Center editors.
(function (root) {
  const NS = "http://www.w3.org/2000/svg";
  function render(svg, { series = [], guides = [], playhead = null } = {}) {
    if (!svg) return;
    // SVGSVGElement.clientWidth/clientHeight are zero in some browsers. Derive the drawing
    // viewport from the rendered box and remove its CSS border; using the outer bounds makes
    // preserveAspectRatio="none" scale X and Y differently, stretching square pins vertically.
    const rect = svg.getBoundingClientRect();
    const style = getComputedStyle(svg);
    const borderX = (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0);
    const borderY = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    const width = Math.max(1, svg.clientWidth || rect.width - borderX || 320);
    const height = Math.max(1, svg.clientHeight || rect.height - borderY || 120);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");
    const x = (v) => 8 + Math.max(0, Math.min(1, v)) * (width - 16);
    const y = (v) => 6 + (1 - Math.max(0, Math.min(1, v))) * (height - 12);
    const parts = [];
    for (const guide of guides) {
      const gx = x(guide.x).toFixed(2);
      parts.push(`<line x1="${gx}" x2="${gx}" y1="0" y2="${height}" stroke="#aab2c0" stroke-opacity=".24" stroke-dasharray="2 4"/>`);
    }
    for (const item of series) {
      const points = item.points || [];
      const selected = !!item.selected;
      const seriesId = encodeURIComponent(item.id);
      if (points.length > 1) {
        let d = `M ${x(points[0].x).toFixed(2)} ${y(points[0].y).toFixed(2)}`;
        for (let i = 0; i < points.length - 1; i++) {
          const a = points[i], b = points[i + 1], steps = 24;
          if (item.stepped) {
            // Snap: a's value up to the midpoint, then b's (the playhead goes to the nearest stop).
            const mid = x((a.x + b.x) * 0.5).toFixed(2);
            d += ` L ${mid} ${y(a.y).toFixed(2)} L ${mid} ${y(b.y).toFixed(2)} L ${x(b.x).toFixed(2)} ${y(b.y).toFixed(2)}`;
            continue;
          }
          for (let j = 1; j <= steps; j++) {
            const t = j / steps;
            const shape = root.nodeGraphSegmentCurve01 ? root.nodeGraphSegmentCurve01(t, a.shape || "linear", a.skew || 0) : t;
            d += ` L ${x(a.x + (b.x - a.x) * t).toFixed(2)} ${y(a.y + (b.y - a.y) * shape).toFixed(2)}`;
          }
        }
        parts.push(`<path data-curve-series="${seriesId}" d="${d}" fill="none" stroke="${item.color}" stroke-width="${selected ? 2.6 : 1.25}" stroke-opacity="${selected ? 1 : .38}" vector-effect="non-scaling-stroke"/>`);
        // Wide transparent stroke provides a forgiving curve selection target without changing cursor policy.
        parts.push(`<path data-curve-series-hit="${seriesId}" d="${d}" fill="none" stroke="transparent" stroke-width="14"/>`);
      }
      points.forEach((point, index) => {
        const size = 12;
        // Keep both the geometry and raster alignment identical as selection changes. The series
        // line carries selection emphasis; changing the pin's fill/stroke made its apparent size jump.
        const px = Math.round(x(point.x) - size / 2) + .5;
        const py = Math.round(y(point.y) - size / 2) + .5;
        parts.push(`<rect class="pm-pin ${selected ? "pm-pin-selected" : "pm-pin-other"}" data-curve-series="${seriesId}" data-curve-point="${index}" x="${px}" y="${py}" width="${size}" height="${size}" rx="2" fill="${item.color}" fill-opacity=".78" stroke="#fff" stroke-opacity=".72" stroke-width="1" vector-effect="non-scaling-stroke"/>`);
      });
    }
    if (playhead !== null && Number.isFinite(playhead)) {
      const px = x(playhead).toFixed(2);
      parts.push(`<line data-curve-playhead="1" data-pm="playhead-line" x1="${px}" x2="${px}" y1="0" y2="${height}" stroke="#fff" stroke-width="1.3" stroke-opacity=".9" vector-effect="non-scaling-stroke"/>`);
    }
    svg.innerHTML = parts.join("");
  }
  root.NodeGraphCurveGraph = Object.freeze({ render });
})(window);
