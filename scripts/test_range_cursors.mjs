// Range min/max cursors: assets, CSS vars, hover hooks, and drag override.
//   node scripts/test_range_cursors.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

const checks = [];
const check = (ok, msg) => {
  checks.push({ ok: Boolean(ok), msg });
};

const styles = read("public/styles.css");
const face = read("public/node-graph-module-face.js");
const waveform = read("public/node-graph-sample-waveform.js");
const minSvg = read("public/cursors/range-min.svg");
const maxSvg = read("public/cursors/range-max.svg");
const indexHtml = read("public/index.html");
const performHtml = read("public/perform.html");

check(
  /--node-range-min-cursor\s*:\s*url\("\.\/cursors\/range-min\.svg"\)\s*4 8,\s*crosshair/.test(styles),
  "styles.css defines --node-range-min-cursor with hotspot 4 8 and crosshair fallback",
);
check(
  /--node-range-max-cursor\s*:\s*url\("\.\/cursors\/range-max\.svg"\)\s*11 8,\s*crosshair/.test(styles),
  "styles.css defines --node-range-max-cursor with hotspot 11 8 and crosshair fallback",
);
check(!/ew-resize/.test(styles) || !/--node-range-(min|max)-cursor[^;]*ew-resize/.test(styles),
  "range cursor fallbacks do not use ew-resize");

const minRule = styles.indexOf("body.node-range-min-dragging");
const maxRule = styles.indexOf("body.node-range-max-dragging");
const dragDot = styles.indexOf("body.node-slider-dragging *");
check(minRule > dragDot && dragDot >= 0, "min range-dragging rule comes after the slider-drag-dot body rule");
check(maxRule > dragDot && dragDot >= 0, "max range-dragging rule comes after the slider-drag-dot body rule");
check(
  /\.node-range-min-cursor[\s\S]{0,200}cursor\s*:\s*var\(\s*--node-range-min-cursor\s*\)\s*!important/.test(styles),
  "styles.css has .node-range-min-cursor !important so it wins during drag",
);
check(
  /\.node-range-max-cursor[\s\S]{0,200}cursor\s*:\s*var\(\s*--node-range-max-cursor\s*\)\s*!important/.test(styles),
  "styles.css has .node-range-max-cursor !important so it wins during drag",
);

check(/function\s+nodeGraphModuleFaceRangeCursorAt\s*\(/.test(face), "nodeGraphModuleFaceRangeCursorAt exists");
check(/wd\.type === "band"/.test(face) && /mode === "lo"/.test(face) && /mode === "hi"/.test(face),
  "band widgets map lo -> min cursor and hi -> max cursor");
check(/wd\.type === "span"/.test(face) && /grab\.single === 0/.test(face),
  "span widgets map the first handle to the min cursor and the last to the max cursor");
check(/wd\.type === "filter"/.test(face) && /mode === "hpf"/.test(face) && /mode === "lpf"/.test(face),
  "filter widgets map hpf -> min cursor and lpf -> max cursor");
check(/function\s+nodeGraphModuleFaceApplyRangeCursor\s*\(/.test(face),
  "hover/gesture apply range cursors through nodeGraphModuleFaceApplyRangeCursor");
check(/captureOpts\.rangeCursor/.test(face) && /node-range-min-dragging/.test(face),
  "face capture keeps the range cursor on body during a handle drag");
check(/which === "start"/.test(waveform) && /--node-range-min-cursor/.test(waveform)
  && /which === "end"/.test(waveform) && /--node-range-max-cursor/.test(waveform),
  "Music/Sample Player waveform start/end handles use the same range cursors");
check(/function\s+nodeGraphSampleWaveformApplyCursor\s*\(/.test(waveform)
  && /_sampleWaveRangeDrag/.test(waveform)
  && /nodeGraphSampleWaveformRangeDraggingClass/.test(waveform),
  "waveform start/end keep the range cursor on body during a handle drag");
check(/nodeGraphSampleWaveformHandleHitWidthPx\s*=\s*3/.test(waveform)
  && /nodeGraphSampleWaveformHandleHitWidthPx \* zoom \* 0\.5/.test(waveform),
  "waveform start/end hitbox is 3 screen px at zoom 1 and scales with graph zoom");

check(/M4 2\.5v11M4 8h6/.test(minSvg), "range-min.svg draws the |- shape, bar on the left");
check(/M11 2\.5v11M11 8H5/.test(maxSvg), "range-max.svg draws the -| shape, bar on the right");

check(indexHtml.includes("styles.css?v=") && indexHtml.includes("cursor-minmax1"),
  "index.html cache-busts styles.css with cursor-minmax1");
check(indexHtml.includes("node-graph-module-face.js?v=") && /node-graph-module-face\.js\?v=[^"]*cursor-minmax1/.test(indexHtml),
  "index.html cache-busts node-graph-module-face.js with cursor-minmax1");
check(performHtml.includes("cursor-minmax1") && /styles\.css\?v=[^"]*cursor-minmax1/.test(performHtml),
  "perform.html cache-busts styles.css with cursor-minmax1");
check(/node-graph-module-face\.js\?v=[^"]*cursor-minmax1/.test(performHtml),
  "perform.html cache-busts node-graph-module-face.js with cursor-minmax1");
check(/node-graph-sample-waveform\.js\?v=[^"]*cursor-span-drag1/.test(indexHtml),
  "index.html cache-busts node-graph-sample-waveform.js with cursor-span-drag1");
check(/node-graph-sample-waveform\.js\?v=[^"]*cursor-span-drag1/.test(performHtml),
  "perform.html cache-busts node-graph-sample-waveform.js with cursor-span-drag1");

const dragging = read("public/node-graph-slider-dragging.js");
const readout = read("public/node-graph-slider-readout.js");
const bindings = read("public/node-graph-slider-event-bindings.js");
const clock = read("public/modules/clock/clock-display.js");

check(/function\s+nodeGraphRangeCursorRoleForTypeKey\s*\(/.test(face)
  && /function\s+nodeGraphRangeCursorRoleForElement\s*\(/.test(face),
  "shared helpers classify min/max param pairs and face span/band/filter ends");
check(face.includes('["inLow", "inHigh"]') && face.includes('["inputMin", "inputMax"]')
  && face.includes('["portaTimeMin", "portaTimeMax"]') && face.includes('["accentLow", "accentHigh"]')
  && face.includes('["hpfFrequency", "lpfFrequency"]') && face.includes('["ampStart", "ampEnd"]')
  && face.includes('["slopeStart", "slopeEnd"]'),
  "pair list covers Range, Graph In, Formant porta, Acid accent, chorus/ensemble/reverb HPF/LPF, Pulse Train, Additive Out");
check(/function\s+nodeGraphClockFaceRangeCursorAt\s*\(/.test(clock)
  && /captureOpts\.rangeCursor/.test(clock)
  && /nodeGraphModuleFaceApplyRangeCursor/.test(clock),
  "Clock display gate ends use |- / -| on hover and keep them during a handle drag");
check(/nodeGraphRangeCursorBeginDragForSlider/.test(dragging)
  && /nodeGraphRangeCursorClearDrag/.test(dragging),
  "slider drags on min/max params keep the range cursor via body classes");
check(/nodeGraphRangeCursorApplyToReadout/.test(readout),
  "slider readouts for min/max params get the range-cursor classes");
check(/nodeGraphRangeCursorSyncHover/.test(bindings),
  "slider hover binding updates the workspace range-cursor hover class under the GPU graph");
check(
  /#nodeGraphWorkspace\.node-range-min-hover[\s\S]{0,200}cursor\s*:\s*var\(\s*--node-range-min-cursor\s*\)\s*!important/.test(styles),
  "styles.css has #nodeGraphWorkspace.node-range-min-hover !important (no descendant *)",
);
check(
  /#nodeGraphWorkspace\.node-range-max-hover[\s\S]{0,200}cursor\s*:\s*var\(\s*--node-range-max-cursor\s*\)\s*!important/.test(styles),
  "styles.css has #nodeGraphWorkspace.node-range-max-hover !important (no descendant *)",
);

check(indexHtml.includes("cursor-minmax2") && /styles\.css\?v=[^"]*cursor-minmax2/.test(indexHtml),
  "index.html cache-busts styles.css with cursor-minmax2");
check(/node-graph-module-face\.js\?v=[^"]*cursor-minmax2/.test(indexHtml)
  && /node-graph-slider-dragging\.js\?v=[^"]*cursor-minmax2/.test(indexHtml)
  && /modules\/clock\/clock-display\.js\?v=[^"]*cursor-minmax2/.test(indexHtml),
  "index.html cache-busts face, slider-dragging, and clock-display with cursor-minmax2");
check(performHtml.includes("cursor-minmax2") && /styles\.css\?v=[^"]*cursor-minmax2/.test(performHtml)
  && /node-graph-module-face\.js\?v=[^"]*cursor-minmax2/.test(performHtml)
  && /modules\/clock\/clock-display\.js\?v=[^"]*cursor-minmax2/.test(performHtml),
  "perform.html cache-busts styles, face, and clock-display with cursor-minmax2");

let bad = 0;
for (const c of checks) {
  if (!c.ok) bad += 1;
  console.log(`${c.ok ? "ok  " : "FAIL"} ${c.msg}`);
}
if (bad) {
  console.error(`FAIL test_range_cursors: ${bad} issue(s)`);
  process.exit(1);
}
console.log("ok   test_range_cursors");
