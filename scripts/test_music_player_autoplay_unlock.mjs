#!/usr/bin/env node
// A browser-suspended live context resumes on the first general user gesture.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(root, "public/node-graph-touch-gestures.js"), "utf8");
function assert(ok, message) { if (!ok) throw new Error(message); }
assert(src.includes('document.addEventListener("pointerdown", resumeSuspendedNodeGraphAudio, true)'), "all pointer presses must unlock suspended live audio");
assert(src.includes('document.addEventListener("keydown", resumeSuspendedNodeGraphAudio, true)'), "keypress must unlock suspended live audio");
const match = src.match(/const resumeSuspendedNodeGraphAudio = \(\) => \{[\s\S]*?\n  \};/);
assert(match, "suspended-context resume handler not found");

const ctx = { nodeGraphMvp: { live: { context: { state: "suspended" } } }, calls: 0 };
vm.createContext(ctx);
vm.runInContext(`function nodeGraphTouchGestureUnlockAudio() { globalThis.calls += 1; }\n${match[0]}\nglobalThis.resumeSuspendedNodeGraphAudio = resumeSuspendedNodeGraphAudio;`, ctx);
ctx.resumeSuspendedNodeGraphAudio();
assert(ctx.calls === 1, "suspended live context must resume");
ctx.nodeGraphMvp.live.context.state = "running";
ctx.resumeSuspendedNodeGraphAudio();
assert(ctx.calls === 1, "running context must not be resumed again");
ctx.nodeGraphMvp.live.context = null;
ctx.resumeSuspendedNodeGraphAudio();
assert(ctx.calls === 1, "unstarted audio must not create a context on unrelated input");

console.log("test_music_player_autoplay_unlock: ok");
