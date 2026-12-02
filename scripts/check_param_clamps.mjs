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
  /\b(?:std::(?:min|max|fmin|fmax|fminf|fmaxf)|mind|maxd|fminf?|fmaxf?|(?<![:.\w])(?:min|max))\s*\(/g;

const BOUND_NAME_RE =
  /^(?:k\w*)?(?:min|max|lo|hi|low|high|limit|lim|cap|floor|ceil|nyq|nyquist|eps|epsilon|planck)$|^(?:min|max|lo|hi|low|high)[A-Z]\w*$|[A-Za-z0-9_]*(?:Max|Min|MAX|MIN|Cap|Lim|Limit|Nyq|Nyquist|Bound|Capacity|Planck)$|^k\w*(?:Max|Min|MAX|MIN|Cap|Lim|Nyq|Bound|Size|Bins|Count|Capacity|Len|Length|Peaks?|Hop)\w*$/;

const HINT =
  "unmarked clamp-like construct; add `// SAFETY: <reason>` on this line or the line above, or remove a parameter range clamp (APP_POLICY §25)";

function usage() {
  return [
    "Usage: node scripts/check_param_clamps.mjs [--changed] [--json]",
    "  (no args)  scan native_modules/** and library/include/soemdsp/**",
    "  --changed  only files changed vs HEAD (staged, unstaged, and untracked)",
    "  --json     print a JSON array of violations (same exit code)",
  ].join("\n");
}

function relPosix(abs) {
  return path.relative(root, abs).split(path.sep).join("/");
}

function shouldSkipDir(name) {
  return SKIP_DIR_NAMES.has(name);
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
        out.push(next);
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
  return match.replace(/\s*\($/, "").replace(/.*::/, "");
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

function scanFile(abs) {
  const text = fs.readFileSync(abs, "utf8");
  const rawLines = text.split(/\r?\n/);
  const codeLines = [];
  const state = { inBlock: false };
  for (const line of rawLines) codeLines.push(maskLine(line, state));

  const violations = [];
  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const code = codeLines[i];
    if (!code.trim()) continue;

    const hits = [
      ...collectCallMatches(code, CLAMP_CALL_RE, kindsForClamp),
      ...collectCallMatches(code, MINMAX_CALL_RE, kindsForMinMax),
      ...collectTernaryLimits(code),
      ...collectIfLimits(code),
    ];
    if (hits.length === 0) continue;

    const marked = hasSafetyMarker(raw) || (i > 0 && hasSafetyMarker(rawLines[i - 1]));
    if (marked) continue;

    const kinds = [];
    const seen = new Set();
    for (const h of hits) {
      for (const k of h.kinds) {
        if (!seen.has(k)) {
          seen.add(k);
          kinds.push(k);
        }
      }
    }
    violations.push({
      file: relPosix(abs),
      line: i + 1,
      kinds,
      code: raw.trim(),
      hint: HINT,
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
  const unknown = args.filter((a) => !["--changed", "--json"].includes(a));
  if (unknown.length) {
    process.stderr.write(`check_param_clamps: unknown arg ${unknown[0]}\n${usage()}\n`);
    return 2;
  }

  const files = changed ? listChangedEngineFiles() : listAllEngineFiles();
  const violations = [];
  for (const abs of files) violations.push(...scanFile(abs));

  if (json) {
    process.stdout.write(JSON.stringify({ filesScanned: files.length, violations }, null, 2) + "\n");
  } else {
    printText(files.length, violations);
  }
  return violations.length ? 1 : 0;
}

export { scanFile, moduleGroup, listAllEngineFiles, listChangedEngineFiles };

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(main(process.argv.slice(2)));
