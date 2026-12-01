#!/usr/bin/env node
// Cache File lastModified is preserved from the fileKey stamp so a restore
// does not mint a new key and miss the cache on the next refresh.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(root, "public/modules/audioPlayer/audio-player-library.js"), "utf8");
function assert(c, m) { if (!c) throw new Error(m); }

const from = src.indexOf("function nodeGraphAudioPlayerCacheLastModified");
const to = src.indexOf("/** The cached file for a fileKey, or null. */");
assert(from > 0 && to > from, "cache lastModified helpers not found");
const block = src.slice(from, to);

const ctx = {
  nodeGraphFiniteNumber: (v, f = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : f;
  },
  File,
};
vm.createContext(ctx);
vm.runInContext(block + "\nglobalThis.LastModified = nodeGraphAudioPlayerCacheLastModified;\nglobalThis.CacheFile = nodeGraphAudioPlayerCacheFile;", ctx);

const key = "Pavlina-010-Lucid-Dreaming.mp3:5591084:1153857194000";
assert(ctx.LastModified(key, {}, null) === 1153857194000, "fileKey stamp must be used when meta has no lastModified");
assert(ctx.LastModified(key, { lastModified: 42 }, null) === 42, "meta lastModified must win");

const blob = new Blob([new Uint8Array([1, 2, 3])], { type: "audio/mpeg" });
const file = ctx.CacheFile(key, blob, { name: "Pavlina-010-Lucid-Dreaming.mp3", type: "audio/mpeg" });
assert(file.lastModified === 1153857194000, "restored File must keep the original lastModified, got " + file.lastModified);
assert(file.name === "Pavlina-010-Lucid-Dreaming.mp3", "name must be preserved");
assert(file.type === "audio/mpeg", "type must be preserved");

const loader = fs.readFileSync(path.join(root, "public/node-graph-samples.js"), "utf8");
assert(
  loader.includes('String(options.fileKey || "").trim() || nodeGraphSampleFileKeyFromFile(file)'),
  "loadNodeGraphSampleForNode must keep a provided fileKey",
);
const gestures = fs.readFileSync(path.join(root, "public/node-graph-touch-gestures.js"), "utf8");
assert(gestures.includes("nodeGraphAudioPlayerRestoreOnGesture"), "first gesture must retry Music Player restore");
assert(src.includes("nodeGraphAudioPlayerRestoreOnGesture"), "library must export gesture restore");
assert(src.includes('ask: false'), "boot restore must try a granted handle without prompting");

console.log("test_music_player_cache_key: ok");
