#!/usr/bin/env node
// Read-only audit: runs the check_param_clamps scanner over native_modules/** and
// library/include/soemdsp/** and writes a markdown report of hidden value
// substitutions grouped by module, with a heuristic verdict per hit.
//   node scripts/audit_param_substitutions.mjs [out.md]
// Verdicts are heuristic (regex on the flagged line); treat as a triage list.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { scanFile, listAllEngineFiles, moduleGroup, NEW_KINDS } from "./check_param_clamps.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outPath = path.resolve(process.argv[2] || path.join(root, "docs", "PARAM_SUBSTITUTION_AUDIT.md"));

const NUM = "[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?[fFuU]?";
const ID = "[A-Za-z_][\\w.]*(?:->\\w+)*";
const num = (s) => parseFloat(String(s).replace(/[fFuU]$/, ""));

function parseShape(code) {
  // if (!(v > T)) v = C;   if (v < T) v = C;   returns {v, T, C, kind}
  let m = new RegExp(`\\bif\\s*\\(\\s*!?\\(?\\s*(${ID})\\s*(?:<=?|>=?)\\s*(${NUM})\\s*\\)?\\s*\\)\\s*\\{?\\s*(${ID})\\s*=\\s*(${NUM})\\s*;`).exec(code);
  if (m && m[1] === m[3]) return { v: m[1], T: num(m[2]), C: num(m[4]), kind: "assign" };
  m = new RegExp(`\\bif\\s*\\(\\s*!?\\(?\\s*(${ID})\\s*(?:<=?|>=?)\\s*(${NUM})\\s*\\)?\\s*\\)\\s*\\{?\\s*return\\s+(${NUM})\\s*;`).exec(code);
  if (m) return { v: m[1], T: num(m[2]), C: num(m[3]), kind: "return" };
  m = new RegExp(`(${ID})\\s*(?:<=?|>=?)\\s*(${NUM})\\s*\\)?\\s*\\?\\s*(${NUM})\\s*:`).exec(code);
  if (m) return { v: m[1], T: num(m[2]), C: num(m[3]), kind: "ternary" };
  m = new RegExp(`\\?\\s*(${ID}[^:]*)\\s*:\\s*(${NUM})\\s*[;)]`).exec(code);
  if (m) return { kind: "ternary", C: num(m[2]) };
  return null;
}

function classify(v) {
  const c = v.code;
  const file = v.file;
  if (v.kinds.includes("nonfinite-subst")) return { cls: "numeric-safety", sub: "NaN/Inf guard", verdict: "legit numeric safety: add `// SAFETY:` tag" };
  if (/\b(?:44100|48000)(?:\.0*)?f?\b/.test(c) && /[Rr]ate|\bsr\b|\bfs\b|Sr\b/.test(c))
    return { cls: "environment", sub: "sample-rate fallback", verdict: "legit numeric safety (host rate): add `// SAFETY:` tag" };
  if (/\b(?:sr|fs|Fs|sampleRate|sampleRateHz)\b|\.sampleRate/.test(c) && /(?:44100|48000|44\.1)|\b(?:1\.0|1)\b/.test(c) && /(?:sr|fs|sampleRate)\w*\s*(?:<|>|<=|>=)/i.test(c))
    return { cls: "environment", sub: "sample-rate fallback", verdict: "legit numeric safety (host rate): add `// SAFETY:` tag" };
  if (v.kinds.includes("div-guard")) return { cls: "numeric-safety", sub: "divide-by-zero guard", verdict: "legit numeric safety: add `// SAFETY:` tag" };
  if (/(?:fabs|abs)\s*\([^)]*\)\s*<\s*1(?:\.0*)?e-(?:1[5-9]|[2-9]\d)/.test(c) || /\b(?:1e-(?:2\d|3\d))\b/.test(c) && /=\s*0(?:\.0*)?f?\s*;/.test(c))
    return { cls: "numeric-safety", sub: "denormal flush", verdict: "legit numeric safety: add `// SAFETY:` tag" };
  if (/seed|rng/i.test(c)) return { cls: "numeric-safety", sub: "PRNG seed", verdict: "legit (PRNG must not be 0): add `// SAFETY:` tag" };
  if (/(?:dsp_)?(?:sqrt|exp|ln|log|pow|atan2?|acos|asin|tan)\w*\s*\(/i.test(c) || /\/math\/(?:exp_log|atan2|trig|fast)/.test(file) || /sqrt_pos/.test(c))
    return { cls: "numeric-safety", sub: "math-domain guard", verdict: "legit numeric safety (math domain): add `// SAFETY:` tag" };
  if (/\b(?:phase|phi|ph)\b\s*>=\s*1(?:\.0+)?f?\b/.test(c)) return { cls: "false-positive", sub: "phase wrap", verdict: "false positive (phase wrap/reset)" };
  if (/\b(?:handle|slot|voice|idx|index|ch|channel|bit|stage|stages|count)\b/.test(c) && /return\s+-?\d/.test(c))
    return { cls: "false-positive", sub: "index/handle domain", verdict: "false positive-ish (index/bounds guard)" };
  if (!v.kinds.every((k) => NEW_KINDS.has(k))) return { cls: "clamp-overlap", sub: "also an existing clamp rule", verdict: "range clamp: already reported by the old rules" };
  if (/\(\s*(\w[\w.]*)\s*\*\s*0\.0f?\s*==\s*0\.0f?\s*&&\s*\1\s*>\s*0(?:\.0*)?f?\s*\)\s*\?\s*\1\s*:\s*0(?:\.0*)?f?/.test(c))
    return { cls: "hidden-clamp", sub: "negative-to-zero floor (with NaN test)", verdict: "BAD: hidden floor at 0 on a parameter/signal (negative values become 0)" };
  const sh = parseShape(c);
  if (sh && sh.kind === "assign") {
    if (sh.T === sh.C) return { cls: "hidden-clamp", sub: "floor/ceiling in negated form", verdict: "BAD: hidden range clamp (old rules missed the `!(x>T)` form)" };
    return { cls: "hidden-exception", sub: "default substitution", verdict: "BAD: hidden parameter exception (invalid/low value replaced by a different default)" };
  }
  if (sh && sh.kind === "ternary") {
    if (sh.T === sh.C) return { cls: "hidden-clamp", sub: "floor/ceiling ternary", verdict: "BAD: hidden range clamp" };
    return { cls: "hidden-exception", sub: "ternary substitution", verdict: "BAD if the variable is a user parameter; else review" };
  }
  if (sh && sh.kind === "return") return { cls: "early-return", sub: "early return of a constant", verdict: "REVIEW: output forced to a constant on a threshold (BAD for parameter edges; legit for empty/invalid state)" };
  return { cls: "review", sub: "other", verdict: "REVIEW" };
}

const TOP = [
  ["hypersaw2", "hypersaw2.cpp:334, 446 (+ clamp_pos_scale)", "freq <= 1e-12 Hz is swapped for the C4 pivot (261.6 Hz) for Wavelength jitter; scale <= 0 becomes 1.0 (being fixed by another worker)"],
  ["dsf_sawmorph", "dsf_sawmorph.h (1e-6 Hz floor)", "0 Hz floored to 1e-6 and goes silent (being fixed by another worker)"],
  ["robin_supersaw", "robin_supersaw.cpp:316", "freqHz floored at 1e-6, same 0 Hz class as Hypersaw"],
  ["robin_supersaw", "robin_supersaw.cpp:513, 1107", "hzCeiling / maxVoiceHz <= 1 silently becomes 20000 Hz"],
  ["robin_supersaw", "robin_supersaw.cpp:446", "portaCoeff <= 0 becomes 1.0 (glide off)"],
  ["hyperpluck", "hyperpluck.cpp:746, 749", "maxVoiceHz <= 0 becomes 20000 Hz (or Nyquist)"],
  ["archimedes", "archimedes.cpp:252", "amp < 0.0001 becomes 1.0, so a near-silent amplitude turns into full level"],
  ["spectral_tilt (soemdsp/filter)", "spectral_tilt.h:116, 119, 159, 162", "f0 <= 0 becomes 20 Hz and f1 <= 0 becomes 20 kHz"],
  ["ping_pong_delay", "ping_pong_delay.cpp:112", "feedback outside [0,1) becomes 0.0 (out-of-range feedback silently turns feedback off)"],
  ["silence_detector (soemdsp/dynamics)", "silence_detector.h:22", "holdSeconds <= 1e-6 becomes 1.0 s"],
  ["nonlinearity (soemdsp)", "nonlinearity.h:47", "|width| <= 1e-6 becomes 2.0"],
  ["gravity_walker / graph_engine", "gravity_walker.cpp:118, 325; graph_engine.cpp:14899", "octave < 1 becomes 3"],
  ["graph_engine", "graph_engine.cpp:7992", "tuning <= 1e-12 (or NaN) becomes 440 Hz"],
  ["graph_engine", "graph_engine.cpp:15751, 15864, 19029", "tempo <= 1 BPM becomes 120 BPM (and 1 BPM / 0 in other spots)"],
  ["graph_engine", "graph_engine.cpp:18156, 18237", "maxHz <= 0 becomes 20000 Hz"],
  ["graph_engine", "graph_engine.cpp:8669-8697 (breath/noise params)", "negated-form floors: inhaleHz, exhaleHz, softness, floor, uneven, toneHz, inhaleS, exhaleS"],
  ["formant_filter", "formant_filter.cpp:467, 822, 823, 855, 487", "wide <= 0 becomes 1.0; bQ, bTone floored at 0.05; bh at 20; oq at 1e-3"],
  ["eq_filter", "eq_filter.cpp:58, 59, 104", "Q within +-1e-9 becomes 1e-9; A <= 1e-6 becomes 1.0"],
  ["time_quantizer", "time_quantizer.cpp:97", "tempoBpm <= 1 becomes 120"],
  ["video_synth_raster", "video_synth_raster.cpp:126, 127", "sigma <= 0 becomes 10 and rho <= 0 becomes 28"],
  ["robin_oscillator / softpop_oscillator", "robin_oscillator.cpp:126; softpop_oscillator.cpp:139", "length <= 1 becomes 2.0"],
  ["additive_osc", "additive_osc.cpp:224", "waveform index >= count silently becomes sawtooth"],
  ["phone_tone", "phone_tone.cpp:182, 192, 206", "ratio <= 0 becomes 1.0"],
  ["filter_morph_oscillator", "filter_morph_oscillator.cpp:364, 213, 388", "c <= 0 becomes 1.0; f0 floored at 1e-12 / 1e-9 Hz"],
  ["exponential_delay", "exponential_delay.cpp:125, 183, 191, 195", "negated-form floors at 0 on time/offset/mx"],
  ["pulse_train", "pulse_train.cpp:292-1402 (13 lines)", "negated-form floors at 0 on t, u, c, e, phase, carry"],
  ["flower_child_filter_rev3 / flanger / phaser / cookbook_filter / fluv_noise", "various `rate > 1 ? rate : 44100` lines", "sample-rate fallbacks: legit numeric safety, need SAFETY tags"],
];
const files = listAllEngineFiles();
const all = [];
for (const f of files) all.push(...scanFile(f));
const sub = all.filter((v) => v.substitution).map((v) => ({ ...v, ...classify(v), module: moduleGroup(v.file) }));
const clampsOnly = all.length - sub.length;

const classOrder = ["hidden-exception", "hidden-clamp", "early-return", "review", "numeric-safety", "environment", "false-positive", "clamp-overlap"];
const counts = {};
for (const v of sub) counts[v.cls] = (counts[v.cls] || 0) + 1;
const subCounts = {};
for (const v of sub) subCounts[`${v.cls} / ${v.sub}`] = (subCounts[`${v.cls} / ${v.sub}`] || 0) + 1;
const byModule = new Map();
for (const v of sub) {
  if (!byModule.has(v.module)) byModule.set(v.module, []);
  byModule.get(v.module).push(v);
}
const esc = (s) => s.replace(/\|/g, "\\|").replace(/`/g, "'");
const ITEMIZE = new Set(["hidden-exception", "hidden-clamp", "early-return", "review"]);

let md = [];
md.push("# Hidden value substitution audit (APP_POLICY §25 point 8)");
md.push("");
md.push(`Generated by \`node scripts/audit_param_substitutions.mjs\` (read-only; no engine code was changed). Scanner: \`scripts/check_param_clamps.mjs\`.`);
md.push("");
md.push(`Scanned ${files.length} files under native_modules/** and library/include/soemdsp/**.`);
md.push(`Total unmarked hits (all rules): ${all.length} lines. Of those, ${sub.length} lines match a new substitution rule (${clampsOnly} are pure clamp-rule hits that existed before).`);
md.push("");
md.push("Verdicts are heuristic (regex on the flagged line). Treat \"BAD\" rows as the triage list; \"legit numeric safety\" rows only need a `// SAFETY: <reason>` tag.");
md.push("");
md.push("## Top offenders (hand-reviewed from the heuristic triage)");
md.push("");
md.push("Clear hidden parameter exceptions: a parameter value that is zero/low/invalid is silently replaced by a different default.");
md.push("");
md.push("| Module | file:line | What it does |");
md.push("|---|---|---|");
for (const [mod, loc, what] of TOP) md.push(`| ${mod} | ${loc} | ${what} |`);
md.push("");
md.push("## Summary by class");
md.push("");
md.push("| Class | Lines |");
md.push("|---|---|");
for (const k of classOrder) if (counts[k]) md.push(`| ${k} | ${counts[k]} |`);
md.push("");
md.push("| Sub-class | Lines |");
md.push("|---|---|");
for (const [k, n] of Object.entries(subCounts).sort((a, b) => b[1] - a[1])) md.push(`| ${k} | ${n} |`);
md.push("");
md.push("## Modules ranked by BAD-class hits (hidden-exception + hidden-clamp)");
md.push("");
md.push("| Module | hidden-exception | hidden-clamp | early-return | review | numeric/env/fp/overlap (not itemized) |");
md.push("|---|---|---|---|---|---|");
const rank = [...byModule.entries()].map(([m, a]) => {
  const c = (k) => a.filter((v) => v.cls === k).length;
  return { m, he: c("hidden-exception"), hc: c("hidden-clamp"), er: c("early-return"), rv: c("review"), rest: a.length - c("hidden-exception") - c("hidden-clamp") - c("early-return") - c("review") };
}).sort((a, b) => b.he + b.hc - (a.he + a.hc) || b.er - a.er);
for (const r of rank.slice(0, 40)) md.push(`| ${r.m} | ${r.he} | ${r.hc} | ${r.er} | ${r.rv} | ${r.rest} |`);
md.push("");
md.push("## Per module detail");
md.push("");
md.push("Itemized rows: hidden-exception, hidden-clamp, early-return, review. Legit/false-positive/overlap classes are collapsed to line lists.");
for (const [m, a] of [...byModule.entries()].sort((x, y) => x[0].localeCompare(y[0]))) {
  md.push("");
  md.push(`### ${m}`);
  md.push("");
  const items = a.filter((v) => ITEMIZE.has(v.cls));
  if (items.length) {
    md.push("| file:line | snippet | what it does | verdict |");
    md.push("|---|---|---|---|");
    for (const v of items) {
      const f = v.file.replace(m + "/", "");
      md.push(`| ${f}:${v.line} | \`${esc(v.code.slice(0, 160))}\` | ${v.sub} | ${v.verdict} |`);
    }
    md.push("");
  }
  const rest = {};
  for (const v of a) if (!ITEMIZE.has(v.cls)) (rest[`${v.cls} / ${v.sub}`] ||= []).push(`${v.file.split("/").pop()}:${v.line}`);
  for (const [k, ls] of Object.entries(rest)) md.push(`- ${k} (${ls.length}): ${ls.slice(0, 40).join(", ")}${ls.length > 40 ? ", ..." : ""}`);
}
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, md.join("\n") + "\n", "utf8");
fs.writeFileSync(path.join(process.env.TEMP || ".", "subst_audit", "classified.json"), JSON.stringify(sub));
console.log(`wrote ${path.relative(root, outPath)}: ${sub.length} substitution lines`, counts);