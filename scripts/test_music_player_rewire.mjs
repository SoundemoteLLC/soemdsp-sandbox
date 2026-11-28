#!/usr/bin/env node
// Re-added native Music Player nodes must upload their PCM to the new instance.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(root, "public/node-live-audio-worklet-native-graph.js"), "utf8");
function assert(ok, message) { if (!ok) throw new Error(message); }

assert(src.includes("this.invalidateNativeAudioPlayerPcmCache?.(addedIds)"),
  "surgical native-node re-add must invalidate the player's PCM cache");
const wireChangeStart = src.indexOf("function syncNativeGraphWireChangeInPlace(key)");
const wireChangeEnd = src.indexOf("/**\n * Why the engine refused to compile", wireChangeStart);
assert(wireChangeStart >= 0 && wireChangeEnd > wireChangeStart, "in-place wire-change method not found");
const wireChange = src.slice(wireChangeStart, wireChangeEnd);
assert(wireChange.includes("invalidateNativeAudioPlayerPcmCache"),
  "reproduced: the fast in-place rewire path re-adds nodes without invalidating Music Player PCM");
const match = src.match(/NodeLiveAudioProcessor\.prototype\.invalidateNativeAudioPlayerPcmCache\s*=\s*function[\s\S]*?\n\};/);
assert(match, "PCM cache invalidation method not found");

const ctx = { NodeLiveAudioProcessor: class NodeLiveAudioProcessor {} };
vm.createContext(ctx);
vm.runInContext(match[0], ctx);
const processor = new ctx.NodeLiveAudioProcessor();
processor._nativeAudioPlayerPcmCache = new Map([
  ["player", { sampleId: "track-1", frames: 44100 }],
  ["other-player", { sampleId: "track-2", frames: 22050 }],
]);
processor.invalidateNativeAudioPlayerPcmCache(["player"]);
assert(!processor._nativeAudioPlayerPcmCache.has("player"), "re-added player must be forced to upload PCM again");
assert(processor._nativeAudioPlayerPcmCache.has("other-player"), "unrelated player's PCM cache must remain intact");

console.log("test_music_player_rewire: ok");
