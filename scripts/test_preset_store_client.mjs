// B1: pure checks for the variations-store JS wrapper (no server, no browser).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const context = { console, URLSearchParams };
vm.createContext(context);
vm.runInContext(
  fs.readFileSync(path.join(root, "public/node-graph-preset-store.js"), "utf8"),
  context,
  { filename: "node-graph-preset-store.js" },
);

assert.equal(context.nodeGraphSanitizePresetName("  Bright  "), "Bright");
assert.equal(context.nodeGraphSanitizePresetName("bad/name"), "badname");
assert.equal(context.nodeGraphSanitizePresetName("has..dots"), "");
assert.equal(context.nodeGraphSanitizePresetName("CON"), "");
assert.equal(context.nodeGraphSanitizePresetName("com1"), "");
assert.equal(context.nodeGraphSanitizePresetName("x".repeat(80)).length, 64);
assert.equal(context.nodeGraphNextUntitledPresetName(["Init", "untitled 1", "Untitled 2"]), "Untitled 3");
assert.equal(context.nodeGraphNextUntitledPresetName([]), "Untitled 1");
assert.equal(context.nodeGraphNextVariationAutoName(["1", "3", "Bright"]), "2");
assert.equal(context.nodeGraphNextVariationAutoName([]), "1");
// A stored 0 is a value: query builder must keep expectedMtimeMs=0.
assert.equal(
  context.nodeGraphPresetStoreQuery({ base: "Parent", expectedMtimeMs: 0 }),
  "?base=Parent&expectedMtimeMs=0",
);
assert.equal(context.nodeGraphPresetStoreQuery({ base: "Parent", name: "" }), "?base=Parent");
console.log("ok  preset store client helpers");
