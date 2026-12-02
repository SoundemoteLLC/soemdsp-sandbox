#!/usr/bin/env node
// APP_POLICY §25: parameter definitions are the only source of parameter limits.
// Engine C++ must not clamp, floor or rescale a user parameter. Real safety
// guards (Nyquist, non-finite, buffer bounds, divide-by-zero) are allowed, but
// only when marked:
//
//   // SAFETY: <reason>
//
// The marker must sit on the same line as the clamp-like construct, or on the
// line directly above. Unmarked constructs are a violation.
//
// Usage (from the repo root, or any cwd):
//   node scripts/check_param_clamps.mjs            # scan all engine C++
//   node scripts/check_param_clamps.mjs --changed  # staged + unstaged + untracked vs HEAD
//
// Also flags hidden value substitutions (a value that fails a threshold test is
// replaced by a constant: `x > eps ? x : K`, `if (!(s > 0)) return 1.0;`), see
// the "Hidden value substitutions" block below. `--substitutions` lists only those.
//
// Exit 1 when any unmarked construct is found. Optional --json prints a JSON
// array instead of the text report (same exit code).

import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SCAN_ROOTS = [
  "native_modules",
  "library/include/soemdsp",
];
const EXTENSIONS = new Set([".c", ".cc", ".cpp", ".cxx", ".h", ".hpp", ".hxx", ".inl"]);
const SKIP_DIR_NAMES = new Set([
  "build",
  "out",
  "dist",
  "target",
  "node_modules",
  ".cache",
  ".git",
  "cmake-build-debug",
  "cmake-build-release",
  "obj",
]);

const SAFETY_RE = /\/\/\s*SAFETY:\s*\S/;

// Call-like clamps. min/max/mind/maxd/fmin/fmax are only reported when an
// argument looks like a bound (see argLooksLikeBound); otherwise max(L, R) is
// just a comparison of two signals.
const CLAMP_CALL_RE =
  /\b(?:(?:[A-Za-z_]\w*::)*clamp(?:d|01|11|_int|_planck_range)?|jlimit|jmin|jmax|CLAMP|Clamp)\s*\(/g;
const MINMAX_CALL_RE =
  /\b(?:std::(?:min|max|fmin|fmax|fminf|fmaxf)|mind|maxd|fminf?|fmaxf?|(?<![:.\w])(?:min|max))\s*(?:<[^<>()]*>)?\s*\(/g;

const BOUND_NAME_RE =
  /^(?:k\w*)?(?:min|max|lo|hi|low|high|limit|lim|cap|floor|ceil|nyq|nyquist|eps|epsilon|planck)$|^(?:min|max|lo|hi|low|high)[A-Z]\w*$|[A-Za-z0-9_]*(?:Max|Min|MAX|MIN|Cap|Lim|Limit|Nyq|Nyquist|Bound|Capacity|Planck)$|^k\w*(?:Max|Min|MAX|MIN|Cap|Lim|Nyq|Bound|Size|Bins|Count|Capacity|Len|Length|Peaks?|Hop)\w*$/;

const HINT =
  "unmarked clamp-like construct; add `// SAFETY: <reason>` on this line or the line above, or remove a parameter range clamp (APP_POLICY §25)";

function usage() {
  return [
    "Usage: node scripts/check_param_clamps.mjs [--changed] [--json] [--substitutions]",
    "  (no args)  scan native_modules/** and library/include/soemdsp/**",
    "  --changed  only files changed vs HEAD (staged, unstaged, and untracked)",
    "  --json     print a JSON array of violations (same exit code)",
    "  --substitutions  only report hidden value substitutions (ternary / if-return / if-assign)",
  ].join("\n");
}

function relPosix(abs) {
  return path.relative(root, abs).split(path.sep).join("/");
}

function shouldSkipDir(name) {
  return SKIP_DIR_NAMES.has(name);
}

function isArchivedOriginalSource(rel) {
  const n = rel.split(path.sep).join("/");
  return n.startsWith("native_modules/") && n.includes("/originalcode/")
    && n !== "native_modules/flower_child_filter/originalcode/FlowerChildFilterCore.h";
}

function listAllEngineFiles() {
  const out = [];
  function walk(abs) {
    let entries;
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name === "." || ent.name === "..") continue;
      const next = path.join(abs, ent.name);
      if (ent.isDirectory()) {
        if (!shouldSkipDir(ent.name)) walk(next);
        continue;
      }
      if (ent.isFile() && EXTENSIONS.has(path.extname(ent.name).toLowerCase())) {
        if (!isArchivedOriginalSource(path.relative(root, next))) out.push(next);
      }
    }
  }
  for (const rel of SCAN_ROOTS) walk(path.join(root, rel));
  out.sort();
  return out;
}

function inScanRoots(rel) {
  const n = rel.split(path.sep).join("/");
  return SCAN_ROOTS.some((r) => n === r || n.startsWith(r + "/"));
}

function parseGitName(line) {
  let s = line.trim();
  if (!s) return "";
  // git may quote paths with unusual characters: "foo bar.cpp"
  if (s.startsWith('"') && s.endsWith('"')) {
    s = s.slice(1, -1).replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return s.split(path.sep).join("/");
}

function listChangedEngineFiles() {
  const names = new Set();
  const opts = { cwd: root, encoding: "utf8" };
  const quoted = "-c core.quotepath=false";
  let diff = "";
  let untracked = "";
  try {
    diff = execSync(`git ${quoted} diff --name-only HEAD`, opts);
    untracked = execSync(`git ${quoted} ls-files --others --exclude-standard`, opts);
  } catch (err) {
    process.stderr.write(`check_param_clamps: git failed: ${err.message}\n`);
    process.exit(2);
  }
  for (const line of (diff + "\n" + untracked).split(/\r?\n/)) {
    const rel = parseGitName(line);
    if (!rel) continue;
    if (!inScanRoots(rel)) continue;
    if (isArchivedOriginalSource(rel)) continue;
    if (!EXTENSIONS.has(path.extname(rel).toLowerCase())) continue;
    const abs = path.join(root, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) names.add(abs);
  }
  return [...names].sort();
}

function hasSafetyMarker(rawLine) {
  return SAFETY_RE.test(rawLine);
}

// Replace comments and string/char literals with spaces so clamps inside them
// are ignored, while keeping the line length stable.
function maskLine(line, state) {
  let out = "";
  let i = 0;
  let inStr = null;
  while (i < line.length) {
    const c = line[i];
    const n = line[i + 1];
    if (state.inBlock) {
      if (c === "*" && n === "/") {
        state.inBlock = false;
        out += "  ";
        i += 2;
        continue;
      }
      out += " ";
      i++;
      continue;
    }
    if (inStr) {
      if (c === "\\" && inStr === '"') {
        out += "  ";
        i += 2;
        continue;
      }
      if (c === inStr) {
        inStr = null;
        out += " ";
        i++;
        continue;
      }
      out += " ";
      i++;
      continue;
    }
    if (c === "/" && n === "*") {
      state.inBlock = true;
      out += "  ";
      i += 2;
      continue;
    }
    if (c === "/" && n === "/") {
      out += " ".repeat(line.length - i);
      break;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      out += " ";
      i++;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function stripCallPrefix(match) {
  return match.replace(/\s*\($/, "").replace(/\s*<[^<>()]*>$/, "").replace(/.*::/, "");
}

function findMatchingParen(s, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < s.length; i++) {
    const c = s[i];
    if (c === "(") depth++;
    else if (c === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function splitTopArgs(inside) {
  const args = [];
  let start = 0;
  let depth = 0;
  let inStr = null;
  for (let i = 0; i < inside.length; i++) {
    const c = inside[i];
    if (inStr) {
      if (c === "\\" && inStr === '"') {
        i++;
        continue;
      }
      if (c === inStr) inStr = null;
      continue;
    }
    if (c === '"' || c === "'") {
      inStr = c;
      continue;
    }
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (c === "," && depth === 0) {
      args.push(inside.slice(start, i).trim());
      start = i + 1;
    }
  }
  const last = inside.slice(start).trim();
  if (last) args.push(last);
  return args;
}

function argLooksLikeBound(arg) {
  if (!arg) return false;
  const t = arg.trim();
  // Numeric literal, optionally wrapped in a simple cast or unary minus.
  if (
    /^(?:\([A-Za-z_][\w\s:*&]*\))?\s*[+-]?(?:0x[0-9a-fA-F]+|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?[fFlL]?)$/.test(
      t
    )
  ) {
    return true;
  }
  // Identifier (possibly qualified or with a trailing .count / similar).
  const id = t.replace(/^\(+/, "").replace(/\)+$/, "").trim();
  const base = id.split("::").pop().split(".").pop();
  if (base && BOUND_NAME_RE.test(base)) return true;
  if (/\b(?:nyq|nyquist|kPlanck|kInvPlanck)\b/i.test(t)) return true;
  if (/\b[kK]\w*(?:Max|Min|Cap|Lim|Nyq|Bound|Capacity|Peaks?)\w*\b/.test(t)) return true;
  // Any literal / kName / ALL_CAPS constant expression is a floor/ceiling operand.
  if (isConstExpr(t)) return true;
  return false;
}

function collectCallMatches(code, regex, kindsWhen) {
  const found = [];
  regex.lastIndex = 0;
  let m;
  while ((m = regex.exec(code))) {
    const kinds = kindsWhen(m, code);
    if (kinds && kinds.length) {
      found.push({ index: m.index, text: m[0], kinds });
    }
    // Avoid zero-length loops.
    if (m[0].length === 0) regex.lastIndex++;
  }
  return found;
}

function kindsForMinMax(m, code) {
  const open = m.index + m[0].length - 1;
  const close = findMatchingParen(code, open);
  const inside = close >= 0 ? code.slice(open + 1, close) : code.slice(open + 1);
  const args = splitTopArgs(inside);
  // Prefer false positives over misses when we cannot parse the argument list.
  if (args.length === 0 || args.some(argLooksLikeBound)) {
    return [stripCallPrefix(m[0])];
  }
  return [];
}

function kindsForClamp(m) {
  return [stripCallPrefix(m[0])];
}

const ID = "[A-Za-z_]\\w*(?:\\s*\\.\\s*[A-Za-z_]\\w*|\\s*->\\s*[A-Za-z_]\\w*|\\s*\\[\\s*[A-Za-z_]\\w*\\s*\\])*";
const LIT = "[+-]?(?:0x[0-9a-fA-F]+|(?:\\d+\\.\\d*|\\.\\d+|\\d+)(?:[eE][+-]?\\d+)?[fFlL]?)";
const ATOM = `(?:${ID}|${LIT})`;

function normExpr(s) {
  return s.replace(/\s+/g, "");
}

function collectTernaryLimits(code) {
  const found = [];
  const re = new RegExp(`(${ATOM})\\s*(<=?|>=?)\\s*(${ATOM})\\s*\\?\\s*(${ATOM})\\s*:\\s*(${ATOM})`, "g");
  let m;
  while ((m = re.exec(code))) {
    const left = normExpr(m[1]);
    const bound = normExpr(m[3]);
    const a = normExpr(m[4]);
    const b = normExpr(m[5]);
    const isLimit =
      (a === bound && b === left) ||
      (a === left && b === bound);
    // max(a, b) / min(a, b) of two general values is not a range clamp.
    // Only flag when the bound side looks like a limit (literal, kMax, nyq, lo, ...).
    if (isLimit && argLooksLikeBound(m[3])) {
      found.push({ index: m.index, text: m[0], kinds: ["ternary"] });
    }
  }
  return found;
}

function collectIfLimits(code) {
  const found = [];
  // if (x < a) x = a;  if (x > a) { x = a;  if (x > a) return a;
  // Also if (x >= n) x = n - 1 / n + 1, a common exclusive index bound.
  const re = new RegExp(
    `\\bif\\s*\\(\\s*(${ATOM})\\s*(<=?|>=?)\\s*(${ATOM})\\s*\\)\\s*\\{?\\s*(?:(${ATOM})\\s*=\\s*(${ATOM}(?:\\s*[+-]\\s*1)?)|return\\s+(${ATOM}))`,
    "g"
  );
  let m;
  while ((m = re.exec(code))) {
    const left = normExpr(m[1]);
    const bound = normExpr(m[3]);
    if (m[4]) {
      const dest = normExpr(m[4]);
      const rhs = normExpr(m[5]);
      if (dest !== left) continue;
      if (rhs === bound || rhs === bound + "-1" || rhs === bound + "+1") {
        found.push({ index: m.index, text: m[0], kinds: ["if-assign"] });
      }
    } else if (m[6]) {
      const ret = normExpr(m[6]);
      if (ret === bound) {
        found.push({ index: m.index, text: m[0], kinds: ["if-return"] });
      }
    }
  }
  return found;
}

// ---------------------------------------------------------------------------
// Hidden value substitutions ("exceptions"), APP_POLICY §25 point 8.
//
// A clamp limits a value to a range. A substitution is sneakier: when a value
// fails some test, a constant is quietly used instead, e.g.
//     const double f = (freqHz > 1e-12) ? freqHz : kDistancePivotHz;
//     if (!(s > 0.0)) return 1.0;
// These change what the parameter MEANS at its edge ("0 Hz behaves like C4").
// They are flagged unless tagged `// SAFETY: <reason>` (same line / line above /
// inside the construct), exactly like clamps.
//
// Detected (all on comment- and string-masked code, multi-line aware):
//   subst-ternary     cond ? CONST : expr   (or expr : CONST) where cond is a
//                     threshold test on a variable that the other branch uses
//   subst-if-return   if (threshold test) return CONST;
//   subst-if-assign   if (threshold test on v) v = CONST;
//   nonfinite-subst   the same shapes, but the test is isnan/isfinite/x==x
//   div-guard         extra tag: the guarded variable is used as a divisor
// Threshold test = a comparison (<, <=, >, >=, or ==/!= against 0) between a
// variable-ish expression and a constant (literal, kName, ALL_CAPS). `!(x>0)`
// is covered because the inner comparison is found.
// Not flagged: both branches constant (sign/mode picks), bool returns, and
// ternaries whose condition variable is not used by the other branch.
// ---------------------------------------------------------------------------
const NEW_KINDS = new Set(["subst-ternary", "subst-if-return", "subst-if-assign", "nonfinite-subst", "div-guard"]);
const SUBST_HINT =
  "hidden value substitution: a value that fails a test is replaced by a constant. Remove it (parameter exception, APP_POLICY §25) or, if it is a real NaN / divide-by-zero / buffer guard, add `// SAFETY: <reason>` on this line or the line above";

const CXX_WORDS = new Set([
  "static_cast", "const_cast", "reinterpret_cast", "double", "float", "int", "long", "short", "unsigned",
  "signed", "bool", "char", "size_t", "auto", "const", "constexpr", "static", "inline", "std", "sizeof",
  "int8_t", "int16_t", "int32_t", "int64_t", "uint8_t", "uint16_t", "uint32_t", "uint64_t", "f32", "f64",
]);
const BOOL_WORDS = new Set(["true", "false", "nullptr", "NULL"]);
const NUM_TOKEN_RE = /(?:0[xX][0-9a-fA-F]+|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?)[fFlLuU]*/g;
const FINITE_FN_RE = /\b(?:std::)?(?:isfinite|isnan|isinf|isnormal)\s*\(/;
const IDENT_CHAIN_RE = /[A-Za-z_]\w*(?:\s*(?:\.|->)\s*[A-Za-z_]\w*)*(?!\s*(?:\(|::))/g;

function isConstLikeId(id) {
  return (
    /^k[A-Z0-9_]\w*$/.test(id) ||
    /^[A-Z][A-Z0-9_]{2,}$/.test(id) ||
    /^M_[A-Z0-9_]+$/.test(id) ||
    id === "eps" ||
    id === "epsilon"
  );
}

// Literal or named-constant arithmetic only (no variables, no calls).
function isConstExpr(expr) {
  const t = (expr || "").trim();
  if (!t) return false;
  let hasConst = /(?:^|[^\w.])\.?\d/.test(" " + t);
  const rest = t.replace(NUM_TOKEN_RE, " ").replace(/[A-Za-z_]\w*/g, (id) => {
    if (BOOL_WORDS.has(id)) return "#";
    if (CXX_WORDS.has(id)) return " ";
    if (isConstLikeId(id)) {
      hasConst = true;
      return " ";
    }
    return "#";
  });
  return hasConst && /^[\s+\-*/()<>:,]*$/.test(rest);
}

function identsOf(expr) {
  const out = new Set();
  IDENT_CHAIN_RE.lastIndex = 0;
  let m;
  while ((m = IDENT_CHAIN_RE.exec(expr))) {
    const id = m[0].replace(/\s+/g, "");
    if (CXX_WORDS.has(id) || BOOL_WORDS.has(id) || isConstLikeId(id)) continue;
    out.add(id);
  }
  return out;
}

// Handle / index / count / size tests are buffer-bounds plumbing, not parameter
// exceptions; they are not reported as substitutions (clamp rules still apply).
const BOUNDS_VAR_RE =
  /^(?:handle|h|idx|index|i|j|k|n|m|ch|chan|channel|bin|count|len|length|size|frames?|slot|id|nFrames|nSamples|numFrames|numSamples)$|^(?:n|num)[A-Z]\w*$|\w(?:Count|Idx|Index|Size|Len|Length|Bins|Frames|Samples|Id|Slot|Voices|Stages)$/;
function isBoundsVar(id) {
  const base = id.split(/\.|->/).pop();
  return BOUNDS_VAR_RE.test(base);
}

const ZERO_LIT_RE = /^[+-]?0+(?:\.0*)?(?:[eE][+-]?\d+)?[fFlLuU]*$/;

// Find comparison operators in `cond` and return the threshold tests.
function analyseCondition(cond) {
  const vars = new Set();
  let nonfinite = false;
  let threshold = false;
  if (FINITE_FN_RE.test(cond)) {
    nonfinite = true;
    for (const v of identsOf(cond)) vars.add(v);
  }
  const n = cond.length;
  const ops = [];
  for (let i = 0; i < n; i++) {
    const c = cond[i];
    const nx = cond[i + 1];
    const pv = cond[i - 1];
    let op = null;
    if ((c === "=" || c === "!") && nx === "=") {
      if (c === "=" && (pv === "<" || pv === ">" || pv === "=" || pv === "!")) continue;
      op = c + "=";
    } else if ((c === "<" || c === ">") && nx === "=") {
      op = c + "=";
    } else if (c === "<" || c === ">") {
      if (nx === c || pv === c || (c === ">" && pv === "-")) continue;
      const before = cond.slice(0, i);
      if (c === "<" && /(?:static_cast|const_cast|reinterpret_cast|numeric_limits|min|max)\s*$/.test(before)) {
        const gt = cond.indexOf(">", i + 1);
        if (gt > 0) i = gt;
        continue;
      }
      if (c === ">" && /(?:static_cast|const_cast|reinterpret_cast)<[^<>]*$/.test(before)) continue;
      op = c;
    } else continue;
    ops.push({ i, op });
    if (op.length === 2) i++;
  }
  for (const { i, op } of ops) {
    const opLen = op.length;
    // left operand
    let depth = 0;
    let a = i - 1;
    for (; a >= 0; a--) {
      const c = cond[a];
      if (c === ")") depth++;
      else if (c === "(") {
        if (depth === 0) break;
        depth--;
      } else if (depth === 0 && ((c === "&" && cond[a - 1] === "&") || (c === "|" && cond[a - 1] === "|"))) break;
    }
    const left = cond.slice(a + 1, i).replace(/^[\s!]+/, "").trim();
    depth = 0;
    let b = i + opLen;
    for (; b < n; b++) {
      const c = cond[b];
      if (c === "(") depth++;
      else if (c === ")") {
        if (depth === 0) break;
        depth--;
      } else if (depth === 0 && ((c === "&" && cond[b + 1] === "&") || (c === "|" && cond[b + 1] === "|"))) break;
    }
    const right = cond.slice(i + opLen, b).trim();
    if (!left || !right) continue;
    const lConst = isConstExpr(left);
    const rConst = isConstExpr(right);
    if (lConst === rConst) {
      // x == x / x != x  : NaN test
      if (!lConst && (op === "==" || op === "!=") && left.replace(/\s+/g, "") === right.replace(/\s+/g, "")) {
        nonfinite = true;
        for (const v of identsOf(left)) vars.add(v);
      }
      continue;
    }
    // E * 0.0 == 0.0 is the NaN/Inf test (false for non-finite E)
    if ((op === "==" || op === "!=") && !lConst && rConst && ZERO_LIT_RE.test(right.replace(/\s+/g, "")) && /\*\s*0(?:\.0*)?[fF]?\s*\)?$/.test(left)) {
      nonfinite = true;
      for (const v of identsOf(left)) vars.add(v);
      continue;
    }
    const constSide = lConst ? left : right;
    const varSide = lConst ? right : left;
    if ((op === "==" || op === "!=") && !ZERO_LIT_RE.test(constSide.replace(/\s+/g, ""))) continue;
    const ids = identsOf(varSide);
    if (ids.size === 0) continue;
    if ([...ids].every(isBoundsVar)) continue;
    threshold = true;
    for (const v of ids) vars.add(v);
  }
  return { vars, threshold, nonfinite };
}

function lineIndexer(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return (idx) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= idx) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
}

function isColonOfTernary(text, k) {
  return text[k] === ":" && text[k - 1] !== ":" && text[k + 1] !== ":";
}

function collectTernarySubstitutions(text, lineOf) {
  const found = [];
  const LIMIT = 500;
  for (let idx = text.indexOf("?"); idx >= 0; idx = text.indexOf("?", idx + 1)) {
    // condition start
    let depth = 0;
    let start = Math.max(0, idx - LIMIT);
    for (let j = idx - 1; j >= Math.max(0, idx - LIMIT); j--) {
      const c = text[j];
      if (c === ")" || c === "]") depth++;
      else if (c === "(" || c === "[") {
        if (depth === 0) {
          start = j + 1;
          break;
        }
        depth--;
      } else if (depth === 0) {
        if (c === ";" || c === "{" || c === "}" || c === ",") {
          start = j + 1;
          break;
        }
        if (c === "=") {
          const pv = text[j - 1];
          const nx = text[j + 1];
          if (!(pv === "=" || pv === "!" || pv === "<" || pv === ">" || nx === "=")) {
            start = j + 1;
            break;
          }
        }
        if (isColonOfTernary(text, j) || c === "?") {
          start = j + 1;
          break;
        }
        if (c === "n" && /\breturn$/.test(text.slice(Math.max(0, j - 5), j + 1))) {
          start = j + 1;
          break;
        }
      }
    }
    const cond = text.slice(start, idx);
    // true branch -> matching ':'
    depth = 0;
    let q = 0;
    let colon = -1;
    for (let k = idx + 1; k < Math.min(text.length, idx + LIMIT); k++) {
      const c = text[k];
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") {
        depth--;
        if (depth < 0) break;
      } else if (depth === 0) {
        if (c === ";") break;
        if (c === "?") q++;
        else if (isColonOfTernary(text, k)) {
          if (q === 0) {
            colon = k;
            break;
          }
          q--;
        }
      }
    }
    if (colon < 0) continue;
    const tb = text.slice(idx + 1, colon).trim();
    // false branch -> end of expression
    depth = 0;
    let end = Math.min(text.length, colon + LIMIT);
    for (let k = colon + 1; k < Math.min(text.length, colon + LIMIT); k++) {
      const c = text[k];
      if (c === "(" || c === "[" || c === "{") depth++;
      else if (c === ")" || c === "]" || c === "}") {
        depth--;
        if (depth < 0) {
          end = k;
          break;
        }
      } else if (depth === 0 && (c === ";" || c === ",")) {
        end = k;
        break;
      }
    }
    const fb = text.slice(colon + 1, end).trim();
    const tConst = isConstExpr(tb);
    const fConst = isConstExpr(fb);
    if (tConst === fConst) continue;
    const nonconst = tConst ? fb : tb;
    const an = analyseCondition(cond);
    if (!an.threshold && !an.nonfinite) continue;
    const used = identsOf(nonconst);
    const shared = [...an.vars].filter((v) => used.has(v));
    if (shared.length === 0) continue;
    const kinds = [an.nonfinite && !an.threshold ? "nonfinite-subst" : "subst-ternary"];
    for (const v of shared) {
      const esc = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`/\\s*\\(*\\s*(?:[\\w:]+\\s*\\(\\s*)?${esc}\\b`).test(nonconst)) {
        kinds.push("div-guard");
        break;
      }
    }
    found.push({ from: lineOf(start + (text.slice(start, idx).length - text.slice(start, idx).trimStart().length)), to: lineOf(end), line: lineOf(idx), kinds });
  }
  return found;
}

function collectIfSubstitutions(text, lineOf) {
  const found = [];
  const re = /\bif\s*(?:constexpr\s*)?\(/g;
  let m;
  while ((m = re.exec(text))) {
    const open = m.index + m[0].length - 1;
    const close = findMatchingParen(text, open);
    if (close < 0) continue;
    const cond = text.slice(open + 1, close);
    let p = close + 1;
    while (p < text.length && /\s/.test(text[p])) p++;
    let stmt;
    let endIdx;
    if (text[p] === "{") {
      const semi = text.indexOf(";", p);
      if (semi < 0) continue;
      stmt = text.slice(p + 1, semi + 1).trim();
      let r = semi + 1;
      while (r < text.length && /\s/.test(text[r])) r++;
      if (text[r] !== "}") continue;
      endIdx = r;
    } else {
      const semi = text.indexOf(";", p);
      if (semi < 0) continue;
      stmt = text.slice(p, semi + 1).trim();
      endIdx = semi;
    }
    if (/[{}]/.test(stmt) || stmt.length > 200) continue;
    const an = analyseCondition(cond);
    if (!an.threshold && !an.nonfinite) continue;
    const kindBase = an.nonfinite && !an.threshold ? "nonfinite-subst" : null;
    let kinds = null;
    let mr = /^return\s+([\s\S]+);$/.exec(stmt);
    if (mr && isConstExpr(mr[1])) {
      kinds = [kindBase || "subst-if-return"];
    } else {
      const ma = /^([A-Za-z_]\w*(?:\s*(?:\.|->)\s*[A-Za-z_]\w*)*)\s*=\s*([^=][\s\S]*);$/.exec(stmt);
      if (ma && isConstExpr(ma[2]) && an.vars.has(ma[1].replace(/\s+/g, ""))) {
        kinds = [kindBase || "subst-if-assign"];
      }
    }
    if (!kinds) continue;
    found.push({ from: lineOf(m.index), to: lineOf(endIdx), line: lineOf(m.index), kinds });
  }
  return found;
}

function scanFile(abs) {
  const text = fs.readFileSync(abs, "utf8");
  const rawLines = text.split(/\r?\n/);
  const codeLines = [];
  const state = { inBlock: false };
  for (const line of rawLines) codeLines.push(maskLine(line, state));
  const masked = codeLines.join("\n");
  const lineOf = lineIndexer(masked);

  // hits: { line (report line, 0-based), from, to (marker range), kinds }
  const hits = [];
  for (let i = 0; i < rawLines.length; i++) {
    const code = codeLines[i];
    if (!code.trim()) continue;
    const lineHits = [
      ...collectCallMatches(code, CLAMP_CALL_RE, kindsForClamp),
      ...collectCallMatches(code, MINMAX_CALL_RE, kindsForMinMax),
      ...collectTernaryLimits(code),
      ...collectIfLimits(code),
    ];
    if (lineHits.length === 0) continue;
    const kinds = [];
    for (const h of lineHits) for (const k of h.kinds) if (!kinds.includes(k)) kinds.push(k);
    hits.push({ line: i, from: i, to: i, kinds });
  }
  hits.push(...collectTernarySubstitutions(masked, lineOf));
  hits.push(...collectIfSubstitutions(masked, lineOf));

  const byLine = new Map();
  for (const h of hits) {
    const marked = (() => {
      for (let l = Math.max(0, h.from - 1); l <= h.to; l++) if (hasSafetyMarker(rawLines[l] || "")) return true;
      return false;
    })();
    if (marked) continue;
    const cur = byLine.get(h.line) || { line: h.line, to: h.to, kinds: [] };
    cur.to = Math.max(cur.to, h.to);
    for (const k of h.kinds) if (!cur.kinds.includes(k)) cur.kinds.push(k);
    byLine.set(h.line, cur);
  }

  const violations = [];
  for (const h of [...byLine.values()].sort((a, b) => a.line - b.line)) {
    const sub = h.kinds.some((k) => NEW_KINDS.has(k));
    const snippetLines = rawLines.slice(h.line, Math.min(h.to, h.line + 3) + 1).map((s) => s.trim());
    violations.push({
      file: relPosix(abs),
      line: h.line + 1,
      kinds: h.kinds,
      substitution: sub,
      code: snippetLines.join(" "),
      hint: sub && !h.kinds.some((k) => !NEW_KINDS.has(k)) ? SUBST_HINT : HINT,
    });
  }
  return violations;
}

function moduleGroup(rel) {
  const parts = rel.split("/");
  if (parts[0] === "native_modules" && parts.length >= 2) {
    return `native_modules/${parts[1]}`;
  }
  if (parts[0] === "library" && parts[1] === "include" && parts[2] === "soemdsp" && parts.length >= 4) {
    return `library/include/soemdsp/${parts[3]}`;
  }
  return parts.slice(0, 2).join("/") || rel;
}

function printText(filesScanned, violations) {
  for (const v of violations) {
    process.stdout.write(`${v.file}:${v.line}: ${v.kinds.join(", ")}\n`);
    process.stdout.write(`    ${v.code}\n`);
    process.stdout.write(`    hint: ${v.hint}\n`);
  }
  if (violations.length === 0) {
    process.stdout.write(`ok  no unmarked clamps (${filesScanned} file${filesScanned === 1 ? "" : "s"})\n`);
    return;
  }
  const fileCount = new Set(violations.map((v) => v.file)).size;
  process.stdout.write(
    `Found ${violations.length} unmarked clamp line(s) in ${fileCount} file(s).\n`
  );
}

function main(argv) {
  const args = argv.filter((a) => a !== "--");
  if (args.includes("-h") || args.includes("--help")) {
    process.stdout.write(usage() + "\n");
    return 0;
  }
  const changed = args.includes("--changed");
  const json = args.includes("--json");
  const onlySubst = args.includes("--substitutions");
  const unknown = args.filter((a) => !["--changed", "--json", "--substitutions"].includes(a));
  if (unknown.length) {
    process.stderr.write(`check_param_clamps: unknown arg ${unknown[0]}\n${usage()}\n`);
    return 2;
  }

  const files = changed ? listChangedEngineFiles() : listAllEngineFiles();
  const violations = [];
  for (const abs of files) violations.push(...scanFile(abs));
  if (onlySubst) violations.splice(0, violations.length, ...violations.filter((v) => v.substitution));

  if (json) {
    process.stdout.write(JSON.stringify({ filesScanned: files.length, violations }, null, 2) + "\n");
  } else {
    printText(files.length, violations);
  }
  return violations.length ? 1 : 0;
}

export { NEW_KINDS, scanFile, moduleGroup, listAllEngineFiles, listChangedEngineFiles };

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(main(process.argv.slice(2)));
