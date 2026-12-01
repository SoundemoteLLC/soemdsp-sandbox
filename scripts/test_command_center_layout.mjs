// Command Center layout: PDC uses a three-column row, transport sits under
// module search, the first Play click starts immediately, a fast second click / left double-click adds the lock, and Forward
// uses the shared under-construction treatment (not disabled / greyed).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const index = read("public/index.html");
const perform = read("public/perform.html");
const css = read("public/styles.css");
const js = read("public/node-graph-live-control-rendering.js");

for (const [name, html] of [["index.html", index], ["perform.html", perform]]) {
  const search = html.indexOf('id="nodeCommandCenterModuleSearch"');
  const transport = html.indexOf('id="nodeSceneTransportGroup"');
  const undo = html.indexOf('id="nodeSceneUndoButton"');
  assert.ok(search !== -1 && transport !== -1 && undo !== -1, name + " missing markers");
  assert.equal((html.match(/id="nodeSceneTransportGroup"/g) || []).length, 1, name + " transport duplicated");
  assert.ok(search < transport && transport < undo, name + " transport is not under search above Undo");
  const forwards = [...html.matchAll(/<button[^>]*data-transport-action="forward"[^>]*>/g)].map((m) => m[0]);
  assert.ok(forwards.length >= 1, name + " missing forward button");
  for (const tag of forwards) {
    assert.ok(!/\bdisabled\b/.test(tag), name + " forward still disabled: " + tag);
    assert.ok(tag.includes("node-under-construction-view-button"), name + " forward missing shared under-construction class");
  }
}

assert.ok(!css.includes("grid-template-columns: 18% 82%"), "PDC still uses the two-column grid");
assert.ok(css.includes("minmax(3.2em, 28%)"), "PDC three-column grid missing");
assert.ok(css.includes("#nodeSceneDelayCompensationTotal"), "PDC readout styles missing");
assert.ok(js.includes("button.disabled = false"), "forward bind should leave the button enabled");
assert.ok(!js.includes("button.disabled = true"), "forward bind should not disable the button");
assert.ok(js.includes('addEventListener("dblclick"'), "missing play-button dblclick handler");
assert.ok(js.includes("nodeGraphLiveToggleKeepPlayingWhenUnfocused"), "dblclick should reuse the existing lock toggle");
assert.ok(js.includes("event.button !== 0"), "dblclick must ignore non-left buttons");
assert.ok(js.includes("event.detail >= 2"), "second click of a double-click must not toggle play");
assert.ok(!js.includes("nodeGraphTransportPlayClickTimer"), "play click must not use a delay timer");
assert.ok(!js.includes("}, 280)"), "280 ms play-click delay must be removed");

console.log("test_command_center_layout: ok");
