import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const modulePath = path.join(root, "native_modules/sample_player/sample_player.wasm");
const { instance } = await WebAssembly.instantiate(fs.readFileSync(modulePath), {});
const api = instance.exports;
const handle = api.soemdsp_sample_player_create();
assert.ok(handle > 0, "Sample Player instance is created");
assert.equal(api.soemdsp_sample_player_set_pcm(handle, 101, 48000, 1), 1, "PCM is accepted");
let memory = new Float32Array(api.memory.buffer);
const pcmPtr = api.soemdsp_sample_player_l_ptr(handle) >>> 2;
for (let i = 0; i < 101; i += 1) memory[pcmPtr + i] = i / 100;

const start = 0.1;
const loopStart = 0.4;
const end = 0.7;
const sample = () => api.soemdsp_sample_player_sample(
  handle, 1, 2, 1, start, loopStart, end, 1, 48000,
);
const first = sample();
assert.ok(Math.abs(first - start) < 0.015, `first output begins at Start (${first}), not Loop Start (${loopStart})`);

let previousPhase = api.soemdsp_sample_player_phase(handle);
let looped = false;
for (let i = 0; i < 100; i += 1) {
  sample();
  const phase = api.soemdsp_sample_player_phase(handle);
  if (previousPhase > end - 0.03 && phase >= loopStart - 0.01 && phase < loopStart + 0.03) {
    looped = true;
    break;
  }
  previousPhase = phase;
}
assert.ok(looped, `playback returns to Loop Start (${loopStart}) after reaching End (${end})`);
api.soemdsp_sample_player_destroy(handle);

// Music Player isolation check required by SAMPLE-PLAYER-1: its face still
// has the playlist scrub control, and its WebGL face retains zoom/speed HUD
// and the shared panel-shape settings path.
const definitions = fs.readFileSync(path.join(root, "public/node-graph-module-definitions.js"), "utf8");
const waveform = fs.readFileSync(path.join(root, "public/node-graph-sample-waveform.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "public/styles.css"), "utf8");
const audioPlayerStart = definitions.indexOf("  audioPlayer: {");
const audioPlayerEnd = definitions.indexOf("  pitchModWheel: {", audioPlayerStart);
const audioPlayerDefinition = definitions.slice(audioPlayerStart, audioPlayerEnd);
assert.ok(audioPlayerDefinition.includes('["playlistScrub", "Playlist"'), "Music Player retains its playlist control");
assert.ok(waveform.includes('if (node?.type !== "samplePlayer" && (face === "wave" || face === "waveplay"))'), "Music Player retains its zoom percentage HUD");
assert.ok(waveform.includes("nodeGraphSampleWaveformPaintSpeedLabel(batch, nodeId, node"), "Music Player retains its speed HUD");
assert.ok(waveform.includes("applyNodeGraphSampleWaveformPanelShape("), "Music Player still uses its rounded panel settings");
assert.ok(styles.includes("border-radius: var(--sample-waveform-radius)"), "Music Player retains configurable rounded waveform panels");
console.log("Sample Player Start / Loop Start behavior and Music Player feature isolation verified.");
