function nodeInteractionHelpText(target) {
  if (!(target instanceof Element)) {
    return "";
  }
  const helpTarget = target.closest(
    "[data-interaction-help], [data-tooltip-key], [data-native-title-disabled], button, input, textarea, select, .node-slider-readout, .node-knob-face, .node-plugin-slider-face, .node-transport-bpm-face, .node-port, .node-io-row, .node-param-port, .node-wire-hit-path, .node-wire-path, .node-execution-order-badge, .node-execution-order li[data-node], .dsp-node, #nodeGraphZoomSurface, #nodeGraphWorldLayer, #nodeGraphWorkspace",
  );
  if (!helpTarget) {
    return "";
  }
  return "";
}

function nodeGraphInteractionHelpEventTarget(event) {
  const native = event?.target;
  if (!(native instanceof Element)) {
    return native;
  }
  const workspace = document.getElementById("nodeGraphWorkspace");
  if (!workspace || !workspace.classList.contains("gl-graph-on") || !workspace.contains(native)) {
    return native;
  }
  // A control under a module drawn in front of it is not under the pointer: the front module's chrome answers.
  const covered = typeof nodeGraphGlHitNativeCovered === "function" && typeof nodeGraphGlHitPoint === "function"
    && nodeGraphGlHitNativeCovered(native, nodeGraphGlHitPoint(event));
  if (!covered && typeof nodeGraphGlHitIsLiveHtml === "function" && nodeGraphGlHitIsLiveHtml(native)) {
    return native;
  }
  // Face widgets keep native pointer events, so GPU chrome never sees them.
  // Map the widget under the cursor to the hidden param control (dataset.tooltip).
  if (!covered && typeof nodeGraphModuleFaceHoverControl === "function") {
    const faceControl = nodeGraphModuleFaceHoverControl(event);
    if (faceControl) {
      return faceControl;
    }
  }
  if (!covered && typeof nodeGraphGlHitKeepsNativeTarget === "function" && nodeGraphGlHitKeepsNativeTarget(native)) {
    return native;
  }
  if (typeof nodeGraphGlHitHoverElement === "function") {
    const hit = nodeGraphGlHitHoverElement(event);
    if (hit) {
      return hit;
    }
  }
  return native;
}

function nodeGraphSelectionHelpText() {
  return "";
}

function composeNodeInteractionHelpText(text = "") {
  const selectionText = nodeGraphSelectionHelpText();
  // The wiring view (a pill click opened View B): tell new users how to leave it.
  const viewHint = typeof nodeGraphIoViewHintText === "function" ? nodeGraphIoViewHintText() : "";
  const extra = [selectionText, viewHint].filter(Boolean).join("\n");
  if (!extra) {
    return text;
  }
  return text ? `${text}\n${extra}` : extra;
}

function normalizeNodeInteractionButtonLabel(value = "") {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function nodeInteractionButtonLabel(button) {
  if (!button) {
    return "";
  }
  return normalizeNodeInteractionButtonLabel(
    button.getAttribute("aria-label") ||
      button.getAttribute("title") ||
      button.title ||
      button.textContent ||
      "",
  );
}







// Fit the tip to its box without live layout probes on hover.
// The old binary search wrote font-size ~10 times per change and read
// scrollHeight each time; that was the performance hit. This path:
//   1. returns immediately when the composed text is unchanged (setNodeInteractionHelp)
//   2. caches by text + box WxH + UIDEV minimum, so the same tip is free
//   3. binary-searches with canvas measureText (no layout) on a cache miss
//   4. applies one inline font-size; if CSS wrapping still overflows, one
//      short live shrink from that size down to the minimum, then clip
// UIDEV --node-tooltip-text-size is the floor. Short tips grow to fill the
// box. Phone auto-height + scroll skips the search (overflow-y is auto).
const nodeInteractionHelpAbsoluteMaxFontPx = 120;
const nodeInteractionHelpLineHeight = 1.25;
const nodeInteractionHelpFitCache = { key: "", sizePx: 0 };
let nodeInteractionHelpResizeObserver = null;
let nodeInteractionHelpFitRaf = 0;

// Text widths come from the shared GL text atlas (no Canvas2D in app code).
// Same measureText(text).width shape as a 2D context, so the wrap math reads
// the same; fontPx / family / weight are set per fit attempt.
const nodeInteractionHelpMeasure = {
  fontPx: 12,
  family: "Consolas, monospace",
  weight: 400,
  measureText(text) {
    const str = String(text ?? "");
    const width = typeof nodeGraphGlLinesMeasureText === "function"
      ? nodeGraphGlLinesMeasureText(str, this.fontPx, this.family, this.weight)
      : str.length * this.fontPx * 0.6;
    return { width };
  },
};

function nodeInteractionHelpMinFontPx(cs) {
  const raw = Number.parseFloat(cs.getPropertyValue("--node-tooltip-text-size"));
  if (Number.isFinite(raw) && raw > 0) {
    return Math.max(8, Math.min(96, raw));
  }
  return 12;
}

function nodeInteractionHelpWrapHeightPx(ctx, text, contentW) {
  const fontPx = ctx.fontPx;
  const lineH = fontPx * nodeInteractionHelpLineHeight;
  let lines = 0;
  const paragraphs = String(text).split("\n");
  for (let p = 0; p < paragraphs.length; p += 1) {
    const para = paragraphs[p];
    if (!para) {
      lines += 1;
      continue;
    }
    const words = para.split(" ");
    let current = "";
    for (let i = 0; i < words.length; i += 1) {
      const word = words[i];
      const trial = current ? `${current} ${word}` : word;
      if (ctx.measureText(trial).width <= contentW) {
        current = trial;
        continue;
      }
      if (current) {
        lines += 1;
        current = "";
      }
      if (ctx.measureText(word).width <= contentW) {
        current = word;
        continue;
      }
      let rest = word;
      while (rest) {
        if (ctx.measureText(rest).width <= contentW) {
          current = rest;
          rest = "";
          break;
        }
        let lo = 1;
        let hi = rest.length;
        while (lo < hi) {
          const mid = Math.floor((lo + hi + 1) / 2);
          if (ctx.measureText(rest.slice(0, mid)).width <= contentW) {
            lo = mid;
          } else {
            hi = mid - 1;
          }
        }
        if (lo < 1) {
          return Number.POSITIVE_INFINITY;
        }
        lines += 1;
        rest = rest.slice(lo);
      }
    }
    if (current) {
      lines += 1;
    }
  }
  return lines * lineH;
}

function nodeInteractionHelpCanvasFits(ctx, text, fontPx, fontFamily, contentW, contentH) {
  ctx.fontPx = fontPx;
  ctx.family = fontFamily;
  return nodeInteractionHelpWrapHeightPx(ctx, text, contentW) <= contentH + 0.5;
}

function nodeInteractionHelpLiveOverflows(help) {
  return help.scrollHeight > help.clientHeight + 0.5
    || help.scrollWidth > help.clientWidth + 0.5;
}

function ensureNodeInteractionHelpResizeObserver(help) {
  if (typeof ResizeObserver !== "function") {
    return;
  }
  if (!nodeInteractionHelpResizeObserver) {
    nodeInteractionHelpResizeObserver = new ResizeObserver(() => {
      if (nodeInteractionHelpFitRaf) {
        return;
      }
      nodeInteractionHelpFitRaf = requestAnimationFrame(() => {
        nodeInteractionHelpFitRaf = 0;
        const el = document.getElementById("nodeInteractionHelp");
        if (el) {
          fitNodeInteractionHelpText(el);
        }
      });
    });
  }
  if (help.dataset.fitResizeObserved === "true") {
    return;
  }
  nodeInteractionHelpResizeObserver.observe(help);
  help.dataset.fitResizeObserved = "true";
}

function fitNodeInteractionHelpText(help = document.getElementById("nodeInteractionHelp")) {
  if (!help) {
    return;
  }
  ensureNodeInteractionHelpResizeObserver(help);
  const text = help.textContent || "";
  if (!text) {
    help.style.removeProperty("font-size");
    help.style.removeProperty("align-items");
    nodeInteractionHelpFitCache.key = "";
    return;
  }
  const boxW = help.clientWidth;
  const boxH = help.clientHeight;
  if (boxW <= 0 || boxH <= 0) {
    return;
  }
  const cs = window.getComputedStyle(help);
  const minFont = nodeInteractionHelpMinFontPx(cs);
  if (cs.overflowY === "auto" || cs.overflowY === "scroll") {
    help.style.fontSize = `${minFont.toFixed(2)}px`;
    help.style.removeProperty("align-items");
    nodeInteractionHelpFitCache.key = "";
    return;
  }
  const cacheKey = `${minFont}|${Math.round(boxW)}|${Math.round(boxH)}|${text}`;
  if (nodeInteractionHelpFitCache.key === cacheKey) {
    const cached = `${nodeInteractionHelpFitCache.sizePx.toFixed(2)}px`;
    if (help.style.fontSize !== cached) {
      help.style.fontSize = cached;
    }
    return;
  }
  const padX = (Number.parseFloat(cs.paddingLeft) || 0) + (Number.parseFloat(cs.paddingRight) || 0);
  const padY = (Number.parseFloat(cs.paddingTop) || 0) + (Number.parseFloat(cs.paddingBottom) || 0);
  const contentW = Math.max(1, boxW - padX);
  const contentH = Math.max(1, boxH - padY);
  const fontFamily = cs.fontFamily || "Consolas, monospace";
  const maxFont = Math.max(
    minFont,
    Math.min(contentH / nodeInteractionHelpLineHeight, nodeInteractionHelpAbsoluteMaxFontPx),
  );
  const ctx = nodeInteractionHelpMeasure;
  ctx.weight = Number.parseFloat(cs.fontWeight) || 400;
  let low = minFont;
  let high = maxFont;
  let chosen = minFont;
  if (nodeInteractionHelpCanvasFits(ctx, text, high, fontFamily, contentW, contentH)) {
    chosen = high;
  } else if (!nodeInteractionHelpCanvasFits(ctx, text, low, fontFamily, contentW, contentH)) {
    chosen = minFont;
  } else {
    for (let i = 0; i < 10; i += 1) {
      const mid = (low + high) * 0.5;
      if (nodeInteractionHelpCanvasFits(ctx, text, mid, fontFamily, contentW, contentH)) {
        low = mid;
      } else {
        high = mid;
      }
    }
    chosen = low;
  }
  help.style.fontSize = `${chosen.toFixed(2)}px`;
  if (chosen > minFont) {
    const previousAlign = help.style.alignItems;
    help.style.alignItems = "flex-start";
    if (nodeInteractionHelpLiveOverflows(help)) {
      low = minFont;
      high = chosen;
      for (let i = 0; i < 8; i += 1) {
        const mid = (low + high) * 0.5;
        help.style.fontSize = `${mid.toFixed(2)}px`;
        if (nodeInteractionHelpLiveOverflows(help)) {
          high = mid;
        } else {
          low = mid;
        }
      }
      chosen = low;
      help.style.fontSize = `${chosen.toFixed(2)}px`;
    }
    if (previousAlign) {
      help.style.alignItems = previousAlign;
    } else {
      help.style.removeProperty("align-items");
    }
  }
  nodeInteractionHelpFitCache.key = cacheKey;
  nodeInteractionHelpFitCache.sizePx = chosen;
}

function setNodeInteractionHelp(text = "") {
  const help = document.getElementById("nodeInteractionHelp");
  if (help) {
    const composedText = composeNodeInteractionHelpText(text);
    if (help.textContent === composedText) {
      return;
    }
    help.textContent = composedText;
    fitNodeInteractionHelpText(help);
  }
}

function handleNodeInteractionHelp(event) {
  setNodeInteractionHelp(nodeInteractionHelpText(nodeGraphInteractionHelpEventTarget(event)));
}

function attachNodeInteractionHelpTarget(element) {
  element.dataset.interactionHelpReady = "true";
  const showHelp = () => setNodeInteractionHelp(nodeInteractionHelpText(element));
  element.addEventListener("pointerover", showHelp);
  element.addEventListener("mouseover", showHelp);
  element.addEventListener("pointerdown", showHelp);
  element.addEventListener("click", showHelp);
  element.addEventListener("focus", showHelp);
}
