#!/usr/bin/env node
// Unit test for scripts/check_param_clamps.mjs: clamps plus hidden value
// substitutions (APP_POLICY §25 point 8). Uses fixture strings, never real engine files.
import fs from "fs";
import os from "os";
import path from "path";
import { scanFile } from "./check_param_clamps.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chk_clamps_"));
let failures = 0;
let n = 0;

function scan(src) {
  const f = path.join(dir, `fx${n++}.cpp`);
  fs.writeFileSync(f, src, "utf8");
  return scanFile(f);
}
function expectHit(name, src, kind, line) {
  const v = scan(src);
  const ok = v.length >= 1 && v.some((x) => x.kinds.includes(kind) && (line === undefined || x.line === line));
  if (!ok) {
    failures++;
    console.error(`FAIL (expected ${kind}${line ? "@" + line : ""}): ${name}\n  got: ${JSON.stringify(v.map((x) => [x.line, x.kinds]))}`);
  }
}
function expectClean(name, src) {
  const v = scan(src);
  if (v.length) {
    failures++;
    console.error(`FAIL (expected clean): ${name}\n  got: ${JSON.stringify(v.map((x) => [x.line, x.kinds, x.code]))}`);
  }
}

// --- The Hypersaw lines that were missed (verbatim shapes) ---
expectHit("hypersaw pivot ternary", "static double g(double freqHz) {\n  const double f = (freqHz > 1.0e-12) ? freqHz : kDistancePivotHz;\n  return f;\n}\n", "subst-ternary", 2);
expectHit("hypersaw oscAbs ternary", "const double fForDist = (oscAbs > 1.0e-12) ? oscAbs : kDistancePivotHz;\n", "subst-ternary", 1);
expectHit("hypersaw clamp_pos_scale return 1.0", "static inline double clamp_pos_scale(double s) {\n  if (!(s > 0.0)) return 1.0;\n  return s;\n}\n", "subst-if-return", 2);


// --- Ternary shapes ---
expectHit("x > eps ? x : K", "double a = x > 1e-9 ? x : kFallback;\n", "subst-ternary");
expectHit("x <= 0 ? K : x", "double a = x <= 0 ? kPivot : x;\n", "subst-ternary");
expectHit("!(x>0) ? K : x", "double a = !(x > 0.0) ? 1.0 : x;\n", "subst-ternary");
expectHit("fabs(x) < eps ? K : x", "double a = std::fabs(x) < 1e-6 ? 440.0 : x;\n", "subst-ternary");
expectHit("div guard", "double a = (d > 0.0) ? n / d : 0.0;\n", "div-guard");
expectHit("nan ternary x==x", "const double incIn = (incrementIn == incrementIn) ? incrementIn : 0.0;\n", "nonfinite-subst");
expectHit("x*0==0 nan test", "double a = (x * 0.0 == 0.0) ? x : 0.0;\n", "nonfinite-subst");
expectHit("isfinite ternary", "double a = std::isfinite(x) ? x : 0.0;\n", "nonfinite-subst");
expectHit("multi-line ternary", "double a = (freq > 1e-12)\n  ? freq\n  : kPivot;\n", "subst-ternary");

// --- if shapes ---
expectHit("if return const same line", "double f(double x) {\n  if (x <= 0.0) return kDefault;\n  return x;\n}\n", "subst-if-return", 2);
expectHit("if return const braces", "double f(double x) {\n  if (x < 1e-9) {\n    return 1.0;\n  }\n  return x;\n}\n", "subst-if-return", 2);
expectHit("if assign const", "void f(double x) {\n  if (!(x > 0.0)) x = kDefault;\n}\n", "subst-if-assign");
expectHit("if zero test return", "double f(double d) {\n  if (d == 0.0) return 0.0;\n  return 1.0 / d;\n}\n", "subst-if-return");
expectHit("if nan assign", "void f(double x) {\n  if (!std::isfinite(x)) x = 0.0;\n}\n", "nonfinite-subst");

// --- floor / ceiling idioms ---
expectHit("max(x, literal)", "double a = std::max(x, 1e-9);\n", "max");
expectHit("fmax(x, literal)", "double a = fmax(x, 0.001);\n", "fmax");
expectHit("max<double>(x, kFloor)", "double a = std::max<double>(x, kFloor);\n", "max");
expectHit("fmin named const", "double a = fmin(x, kHardCeil);\n", "fmin");
expectHit("std::clamp", "double a = std::clamp(x, 0.0, 1.0);\n", "clamp");

// --- Exemptions and non-hits ---
expectClean("SAFETY same line ternary", "double a = x > 0.0 ? n / x : 0.0; // SAFETY: divide by zero\n");
expectClean("SAFETY line above if", "// SAFETY: empty buffer\nif (n == 0) return 0.0;\n");
expectClean("SAFETY inside braces", "if (x <= 0.0) {\n  return 1.0;  // SAFETY: avoid log(0)\n}\n");
expectClean("both branches const (sign)", "double s = x >= 0.0 ? 1.0 : -1.0;\n");
expectClean("both branches const (round)", "int c = (int)(v + (v >= 0.0 ? 0.5 : -0.5));\n");
expectClean("abs via ternary", "double a = x < 0.0 ? -x : x;\n");
expectClean("mode select unrelated var", "double a = mode == 1 ? 0.5 : y;\n");
expectClean("handle bounds guard", "double f(int handle) {\n  if (handle < 1 || handle > kMaxInstances) return 0.0;\n  return 1.0;\n}\n");
expectClean("count / index guards are bounds, not parameter exceptions", "return 1.0 / (voiceCount > 0 ? static_cast<double>(voiceCount) : 1.0);\n");
expectClean("bool return", "bool f(double x) {\n  if (x < 0.0) return false;\n  return true;\n}\n");
expectClean("void early return", "void f(double x) {\n  if (x < 0.0) return;\n}\n");
expectClean("masked comment", "// double a = x > 0 ? x : kFoo;\n/* if (!(s > 0.0)) return 1.0; */\n");
expectClean("masked string", 'const char* s = "x > 0 ? x : 1.0";\n');
expectClean("max of two signals", "double a = std::max(left, right);\n");

fs.rmSync(dir, { recursive: true, force: true });
if (failures) {
  console.error(`test_check_param_clamps: ${failures} failure(s)`);
  process.exit(1);
}
console.log("test_check_param_clamps: ok");
