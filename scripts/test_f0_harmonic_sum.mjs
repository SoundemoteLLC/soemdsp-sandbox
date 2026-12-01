// Standalone test of the f0 harmonic-sum estimator (library/include/soemdsp/spectral/f0_harmonic_sum.h). Compiles scripts/test_f0_harmonic_sum.cpp
// to a throwaway wasm with the LLVM clang++ the module build uses, and runs it here; it touches no module and no combined wasm.
//   node scripts/test_f0_harmonic_sum.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const clang = [process.env.CLANG, "C:\\Program Files\\LLVM\\bin\\clang++.exe", "clang++"].filter(Boolean).find((c) => !path.isAbsolute(c) || fs.existsSync(c));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "f0hs-"));
const wasm = path.join(dir, "t.wasm");
const build = spawnSync(clang, ["--target=wasm32", "-O2", "-nostdlib", "-fno-exceptions", "-fno-rtti", "-I", path.join(root, "library", "include"),
  "-Wl,--no-entry", "-Wl,--export=run", "-Wl,--export-memory", "-Wl,--allow-undefined", "-o", wasm, path.join(here, "test_f0_harmonic_sum.cpp")], { stdio: "inherit" });
if (build.status !== 0) { console.error("compile failed"); process.exit(1); }

let failures = 0, memory;
const cstr = (p) => { const m = new Uint8Array(memory.buffer); let e = p; while (m[e]) e += 1; return Buffer.from(m.subarray(p, e)).toString("utf8"); };
const env = {
  exp: Math.exp,
  check(ok, msg, value) { console.log(`${ok ? "PASS" : "FAIL"}  ${cstr(msg)}  (${Number.isFinite(value) ? value.toFixed(3) : value})`); if (!ok) failures += 1; },
};
const { instance } = await WebAssembly.instantiate(fs.readFileSync(wasm), { env });
memory = instance.exports.memory;
instance.exports.run();
fs.rmSync(dir, { recursive: true, force: true });
console.log(failures ? `f0_harmonic_sum: ${failures} FAILED` : "f0_harmonic_sum: ok");
process.exit(failures ? 1 : 0);