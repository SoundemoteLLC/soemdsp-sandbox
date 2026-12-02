// Direct test of the two trigger laws in library/include/soemdsp/trigger/trigger.h: Unipolar (the active
// law every call site uses) and Rising only (a selectable second law, docs/TRIGGER_RISING_ONLY_PLAN.md).
// Compiles scripts/test_rising_only_trigger.cpp to a throwaway wasm with the LLVM clang++ the module build
// uses; also checks the JS twin nodeGraphRisingOnlyTriggerHit in node-graph-shared-dsp-helpers.js.
//   node scripts/test_rising_only_trigger.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const clang = [process.env.CLANG, "C:\\Program Files\\LLVM\\bin\\clang++.exe", "clang++"].filter(Boolean).find((c) => !path.isAbsolute(c) || fs.existsSync(c));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trigrise-"));
const wasmPath = path.join(dir, "t.wasm");
const build = spawnSync(clang, ["--target=wasm32", "-O2", "-nostdlib", "-fno-exceptions", "-fno-rtti", "-I", path.join(root, "library", "include"),
  "-Wl,--no-entry", "-Wl,--allow-undefined", "-o", wasmPath, path.join(here, "test_rising_only_trigger.cpp")], { stdio: "inherit" });
if (build.status !== 0) { console.error("compile failed"); process.exit(1); }
const t = (await WebAssembly.instantiate(fs.readFileSync(wasmPath), {})).instance.exports;
fs.rmSync(dir, { recursive: true, force: true });

const ctx = { nodeGraphSafeFilterNumber: (v) => v };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "public/node-graph-stdlib/node-graph-shared-dsp-helpers.js"), "utf8"), ctx);
const jsRising = vm.runInContext("nodeGraphRisingOnlyTriggerHit", ctx);

// One step prev -> now under each law: null = no hit, else the height.
const step = (prev, now) => {
  t.set_prev(prev);
  const u = t.unipolar_hit(now) ? t.unipolar_height(now) : null;
  const r = t.rising_hit(now) ? t.rising_height() : null;
  return { u, r };
};
const near = (got, want, label) => {
  if (want === null) assert.equal(got, null, `${label}: no hit (got ${got})`);
  else { assert.notEqual(got, null, `${label}: hit`); assert.ok(Math.abs(got - want) < 1e-12, `${label}: height ${got}, want ${want}`); }
};

// TRIGGER-LAW-SWITCH-1 §2.4: [prev, now, Unipolar, Rising only].
const table = [
  [0.1, 0.2, 0.1, 0.1],
  [-0.1, -0.2, -0.1, null],
  [-0.2, 0.5, 0.5, 0.5],
  [0.5, -0.5, null, null],
  [-1, 1, 1, 1],
  [1, -1, null, null],
  [0, 1, 1, 1],
  [0, -1, -1, null],
  [0.5, 0.2, null, null],
  [-0.2, -0.1, null, null],
  [-1, -0.5, null, null],
  [0.3, -0.9, -0.6, null],
  [-0.9, -1, -0.1, null],
  [0, 3, 1, 1],
];
for (const [p, x, wantU, wantR] of table) {
  const { u, r } = step(p, x);
  near(u, wantU, `Unipolar ${p} -> ${x}`);
  near(r, wantR, `Rising only ${p} -> ${x}`);
  assert.equal(jsRising(x, p), wantR !== null, `JS nodeGraphRisingOnlyTriggerHit ${p} -> ${x}`);
}

// A falling move never hits under Rising only: any x < p.
for (let i = 0; i < 2000; i += 1) {
  const p = Math.sin(i * 1.7) * 2;
  const x = p - Math.abs(Math.cos(i * 0.9)) - 1e-9;
  assert.equal(step(p, x).r, null, `Rising only: falling ${p} -> ${x} must not hit`);
  assert.equal(jsRising(x, p), false, `JS: falling ${p} -> ${x} must not hit`);
}

// The -1..1 antialiased square (falling BLEP 1 -> 0.3 -> -0.9 -> -1, rising -1 -> -0.3 -> 0.9 -> 1).
const square = [];
for (let c = 0; c < 4; c += 1) square.push(1, 1, 0.3, -0.9, -1, -1, -0.3, 0.9);
square.push(1);
const run = (law) => {
  t.set_prev(square[0]);
  const hits = [];
  for (let i = 1; i < square.length; i += 1) {
    const x = square[i];
    if (law === "u" ? t.unipolar_hit(x) : t.rising_hit(x)) hits.push(law === "u" ? t.unipolar_height(x) : t.rising_height());
  }
  return hits;
};
const uHits = run("u");
const rHits = run("r");
assert.ok(rHits.every((h) => h > 0), `Rising only: no negative heights on the -1..1 square (${rHits})`);
assert.equal(rHits.length, 8, `Rising only: 2 hits per cycle on the rising BLEP only (got ${rHits.length})`);
assert.equal(uHits.filter((h) => h < 0).length, 8, `Unipolar: the falling BLEP still fires 2 negative hits per cycle (got ${uHits})`);
console.log(`-1..1 square, 4 cycles: Unipolar ${uHits.length} hits (${uHits.filter((h) => h < 0).length} negative), Rising only ${rHits.length} hits (0 negative)`);
console.log("rising only trigger: ok");