#!/usr/bin/env node
// Stale saved Music Player state must not be treated as a loaded sample.
// After refresh, metadata-only frames / browser: paths / PCM-sized bytes
// should migrate or be ignored so cache restore can decode the file.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function assert(c, m) { if (!c) throw new Error(m); }

const src = fs.readFileSync(path.join(root, "public/modules/audioPlayer/audio-player-library.js"), "utf8");
const samplesSrc = fs.readFileSync(path.join(root, "public/node-graph-samples.js"), "utf8");
const workletSrc = fs.readFileSync(path.join(root, "public/node-live-audio-worklet-native-graph.js"), "utf8");
const playlistSrc = fs.readFileSync(path.join(root, "public/modules/audioPlayer/audio-player-playlist.js"), "utf8");

const from = src.indexOf("function nodeGraphAudioPlayerLibraryBufferHasPcm");
const mid = src.indexOf("function nodeGraphAudioPlayerLibraryNormalizeCard");
const cand = src.indexOf("function nodeGraphAudioPlayerLibraryCandidateSampleIds");
const findEnd = src.indexOf("function nodeGraphAudioPlayerLibraryItemLoaded");
assert(from > 0 && mid > from && cand > mid && findEnd > cand, "restore helpers not found");

const block = [
  src.slice(from, cand),
  src.slice(cand, findEnd),
].join("\n");

const ctx = {
  nodeGraphFiniteNumber: (v, f = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : f;
  },
  nodeGraphMvp: { sampleBuffers: new Map() },
};
vm.createContext(ctx);
vm.runInContext(
  `${block}
globalThis.HasPcm = nodeGraphAudioPlayerLibraryBufferHasPcm;
globalThis.IsBrowser = nodeGraphAudioPlayerSourceIsBrowser;
globalThis.FileSize = nodeGraphAudioPlayerFileSizeFromFileKey;
globalThis.ItemBytes = nodeGraphAudioPlayerPersistedItemBytes;
globalThis.NormalizeCard = nodeGraphAudioPlayerLibraryNormalizeCard;
globalThis.FindBuffer = nodeGraphAudioPlayerLibraryFindBufferForItem;
`,
  ctx,
);

const fileKey = "Pavlina-010-Lucid-Dreaming.mp3:5591084:1153857194000";
const pcmBytes = 134084648;
const staleItem = {
  bytes: pcmBytes,
  fileKey,
  id: "pl-0-Pavlina-010-Lucid-Dreaming.mp3",
  name: "Pavlina-010-Lucid-Dreaming.mp3",
  path: "browser:Pavlina-010-Lucid-Dreaming.mp3",
};
const staleNode = {
  type: "audioPlayer",
  params: {
    interpolation: 2,
    transport: 4,
    speed: 1,
    amplitude: 0,
    start: 0.21758197067842994,
    end: 0.819450113687434,
    playlistScrub: "0.031006876129858085",
  },
  sample: {
    id: "browser:Pavlina-010-Lucid-Dreaming.mp3",
    fileKey,
    sourcePath: "browser:Pavlina-010-Lucid-Dreaming.mp3",
  },
  samplePhase: 0.40341766243652705,
  samplePhaseSeek: 5,
  playlist: { items: [staleItem], playing: { ...staleItem }, index: 0 },
};
const freshNode = {
  type: "audioPlayer",
  params: {
    interpolation: "2",
    transport: "1",
    speed: "1",
    amplitude: "1",
    start: "0",
    end: "1",
    playlistScrub: "0",
  },
};

assert(Number(freshNode.params.amplitude) === 1, "fresh Music Player amplitude defaults to 1");
assert(Number(freshNode.params.transport) === 1, "fresh Music Player transport defaults to Stop");
assert(Number(staleNode.params.amplitude) === 0, "attached patch had amplitude 0");
assert(Number(staleNode.params.transport) === 4, "attached patch had transport Play");
assert(staleNode.playlist.playing && staleNode.playlist.items[0].bytes === pcmBytes, "stale playlist stored decoded RAM size");
assert(ctx.IsBrowser(staleNode.sample.sourcePath), "browser: sourcePath must be detected");
assert(ctx.IsBrowser("file.wav (browser)"), "(browser) suffix must be detected");
assert(!ctx.IsBrowser("C:\\\\Music\\\\track.wav"), "OS path is not a browser source");
assert(ctx.FileSize(fileKey) === 5591084, "fileKey size must parse");
assert(ctx.ItemBytes(staleItem) === 5591084, "persisted bytes must prefer fileKey size over PCM RAM size");
assert(ctx.ItemBytes({ bytes: 99 }) === 99, "bytes stand when fileKey has no size");

const metaOnly = { frames: 33521162, channels: 1, sampleRate: 48000, id: staleNode.sample.id };
assert(!ctx.HasPcm(metaOnly), "metadata-only frames are not PCM");
assert(!ctx.HasPcm({ frames: 8, channelData: [new Float32Array(0)] }), "empty channelData is not PCM");
assert(ctx.HasPcm({ channelData: [new Float32Array(8)] }), "channelData is PCM");
assert(ctx.HasPcm({ samples: new Float32Array(8) }), "interleaved samples are PCM");

ctx.nodeGraphMvp.sampleBuffers.set(staleNode.sample.id, metaOnly);
assert(ctx.FindBuffer(staleItem) === null, "FindBuffer must ignore metadata-only sampleBuffers");
ctx.nodeGraphMvp.sampleBuffers.set(staleNode.sample.id, { channelData: [new Float32Array(8)], frames: 8 });
const held = ctx.FindBuffer(staleItem);
assert(held && held.frames === 8, "FindBuffer must accept real PCM");

const card = ctx.NormalizeCard(staleItem, 0);
assert(card.bytes === 5591084, "NormalizeCard must migrate PCM-sized bytes to the fileKey size");
assert(card.path === staleItem.path, "path is kept");
assert(card.fileKey === fileKey, "fileKey is kept");

assert(
  !src.includes("FindBufferForItem(item) || nodeGraphAudioPlayerLibraryFindFileForItem(item)"),
  "RestoreFromCache must not mark restored just because a File is held",
);
assert(
  src.includes("A held File is not a loaded sample"),
  "RestoreFromCache must require decoded PCM before skipping",
);
assert(
  samplesSrc.includes("Browser-picked files are not OS paths"),
  "data-url fetch must refuse browser: paths",
);
assert(
  samplesSrc.includes("nodeGraphAudioPlayerCacheGet(fileKey)"),
  "plan sample load must try the Music Player cache for a fileKey",
);
assert(
  samplesSrc.includes("const hasPcm = Boolean(cached?.channelData?.[0]?.length || cached?.samples?.length);"),
  "EnsureLiveSamples must not skip decode for metadata-only buffers",
);
assert(
  workletSrc.includes("Planar PCM only."),
  "native PCM sync must not use metadata frames as buffer length",
);
assert(
  !workletSrc.includes("Math.round(Number(sample?.frames)) || 0,\n      sample?.channelData?.[0]?.length || 0,"),
  "worklet must not add metadata frames into the set_pcm length",
);
assert(
  playlistSrc.includes("nodeGraphAudioPlayerPersistedItemBytes(item)"),
  "persisted playlist cards must store the file size, not RAM size",
);

console.log("test_music_player_restore_state: ok");
