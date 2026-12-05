# Safe Cleanup Report

## Round 2

Started 2026-12-02 from clean master at 6f51ad90. Local commits only.

### Task 1: Nonzero NaN Substitutions

Commit c6038dad removes 36 numeric nonzero NaN substitutions and the four
Multiply-to-1 ternaries. Controls retain their last finite effective value,
initialized from the existing module control initialization, instead of
choosing a new musical default. Both raw and modulated non-finite control
math are rejected before wrapping or integer conversion. Negative finite
values are preserved.

The invalid calculated Pitch Quantizer result now writes zero on every
output for that sample. Invalid host pitch-reference updates leave the
previous reference unchanged. Invalid XY numeric modulation returns zero
instead of the unipolar midpoint. The redundant HP/LP cross-parameter fallback
was removed as well.

All new guards are marked SAFETY with their specific reason. No parameter
defaults or tooltip definitions were changed. The checker moved from 486
to 446 warnings; this is not a clean scan.

### Task 2: Graph-Level Frequency Ceilings

Both requested maxHz-to-20000 substitutions were already removed by
1bf863a7. Rechecked Robin Supersaw and Hyperpluck graph call sites: they read
g.speedLimitHz and only intersect it with Nyquist, computed from engine_sr.
No replacement default was added and no engine code change was needed here.

Separate native oscillator internals still contain ceiling substitutions,
as previously reported. They are outside the named graph call sites and
remain unchanged in this bounded round.

### Task 3: Clear Engine Re-Clamps

Removed the four hard 0..1 comparisons in the shared morph readers, and the
Theremin's X/Y, Volume, derived amplitude, and Morph clipping. Their spawn
domains remain defined by theremin-register.js; the graph no longer silently
clips extended parameter ranges. Removed the Range < 0.01 -> 1 octave swap:
Range now participates directly in the pitch formula, including zero and
negative finite values. A bipolar XY NaN guard explicitly returns numeric
silence before unipolar conversion can turn it into -1.

The inspected engine checker count is now 431 (486 baseline, 446 after Task 1).
The remaining warnings were not bulk-tagged as safety.

### Inspected Clamps Left Unchanged

The candidate review covered the early checker findings and the Theremin
definition/implementation together. These were not clear alternate limits
on an ordinary user parameter, or need a separate algorithm-specific proof:

- control_effective result/minV/maxV: uses the actual parameter domain for
  unit-band modulation, not a second hardcoded domain.
- edge-history frame count and frames/kMaxBlockFrames: buffer capacity.
- globalTimeSamples/c.timeSamples positive tests: internal smoothing-time
  selection and off/default semantics; not changed in this round.
- clamp_hz_nyquist: sampling/antialiasing protection; negative Hz preserved.
- Rectifier's clamped Soft/Shape expression: transformed square-root rounding
  coefficient; left pending a focused extended-domain rectifier proof, not
  declared legitimate parameter safety.
- Divide clamp_planck_range: singular-division protection.
- Gradient lastIndex 1..10 / 0..10, idx bounds, i0/i1 bounds, and clamp11:
  LUT capacity and lookup-coordinate handling.
- FM frames > 128: fixed-size scratch buffer bound.
- segment segLen < 2: interpolation denominator / minimum segment length.
- ring-copy n > kMaxBlockFrames: sample-buffer capacity.
- step-register generic integer clamp helper: mixed call sites need individual
  range/bit-width checks, not blanket deletion.
- pulse-width pwq/minW and duty/minDuty: edge spacing / antialiasing math.
- stepRegTickIdx display floor: internal history index display.
- EQ isolate k 0..1 and n 1..4: internal wet/dry interpolation and cascade
  algorithm, not safely removable as ordinary parameter clamps without proof.
- EQ mode lookup 0..10: fixed eleven-entry map index protection.
- Additive partial-reset scale's ri/r0-or-1 expression remains: derived
  graph-ratio/reset behavior, not a Control default; requires a separate
  malformed-graph/reset test. It is not newly tagged as legitimate safety.

### Round 2 Proof And Build

- Focused native control probe passed: finite initialization, normal/negative
  values, signed zero, NaN and Infinity last-valid hold, recovery after bad
  modulation, discrete snap behavior, and an extended 1.5 morph value.
- Two null tests passed, baseline 6f51ad90 versus the final rebuilt combined
  engine: PolyBLEP sine -> Soft Clipper and Theremin -> Soft Clipper, both
  48 kHz, 2,048 finite, non-silent samples. Every output byte matched, including
  signed zero. The changes to valid in-range audio are behavior-neutral in
  these fixtures; out-of-range unclamping and invalid-input hold are intentional.
- Production graph_engine.wasm and soemdsp_combined.wasm were rebuilt once,
  at the end, from a clean committed temporary worktree. The small diagnostic
  control-probe WASM was separate, also compiled from that temporary source tree.
- No full sweeps, plugins, tooltip changes, legacy aliases, protected patch
  edits, or server restarts. Cache URLs retain reachfix1/sa1 and append nan2.
- Source checks before engine commits reported the remaining warnings above.
  Artifact-only amend checks scan zero source files and are not a green source
  claim. Diagnostic harnesses and baseline backup are under the user's TEMP.

Date: 2026-12-02. Local commits only; nothing pushed.

## Item Outcomes

1. `3b551fce`: untracked all 13 bug patches. All 13 files remain on disk;
   the ignore rule remains. Portal lanes referenced the path only in a comment.
2. `f4c29d22`: removed 26 tracked scratch/backup files. The root stylesheet
   was empty; the live stylesheet is `public/styles.css` and was not removed.
   Deleted artifacts were copied to `%TEMP%/sandbox-cleanup-backup-20261202`.
3. `b59a89ed`: removed all ten unloaded JS candidates and the unreachable
   additive-sidecar branches. Native processing and scratch clearing remain.
4. `750aaa2f`: removed uncalled deprecated helpers, including the retired
   normalized filter sampler and its helper. Nothing retained solely for legacy
   compatibility. Current Hz-based filter APIs remain.
5. `087dce85`: replaced 156 repeated sample-rate expressions with one
   `engine_sr(float sampleRate)` helper. Scalar input accommodates both circuit
   member access and the five raw-rate creation paths without an extra overload.
   Graph and combined WASM rebuilt from a clean committed temporary worktree.
6. `8402a9c3`: added 57 safety comments to explicit NaN-to-zero guards and
   the circuit-pool handle check. Verified executable source unchanged after
   stripping only the inserted comments. This is a bounded annotation pass,
   not a claim that every legitimate port/slot/LUT guard has now been annotated.
7. `f1245490`: checker excludes archived original sources in both full and
   changed-file selection, except the compiled FlowerChildFilterCore.h.
8. Removed clean, merged `strange-attractor-wt` using ordinary worktree removal.
   Skipped six dirty temporary worktrees: hs-f0-build (6 paths), hs-f0-build2
   (6), hs-f0-build3 (6), sa-merge-build (203), sync-la-wt (226), sync-la-wt2
   (219). No changes discarded; euclidean-sequencer and stft worktrees untouched.
9. Deleted merged branches `sandy-nconv` and `sandy-vfltdef` with lowercase
   `git branch -d`. Skipped six checked-out branches: bugfix/text-keyboard,
   codex/consolidate-release-links, codex/convolution-resonator,
   codex/hypersaw-grouped-controls, preset-explorer, spectral-exciter.
   No backup branches touched.
10. Run ordinary `git gc` once after this report is committed; record its
    actual result in the final response. No aggressive or immediate prune flags.

## Verification

- Targeted JS syntax checks passed for modified worklet, additive math, and
  SoemMath. No full smoke/module/patch sweeps were run.
- Step 5 null test passed: deterministic PolyBLEP sine -> Soft Clipper,
  48 kHz, 16 blocks of 128 samples. All 2,048 output samples were finite and
  non-silent; all 16,384 bytes matched, including signed zero.
- Baseline binary was preserved from `750aaa2f`; rebuilt binary landed in
  `087dce85`. Harness: `%TEMP%/cleanup-sr-null.mjs`.
- Guard annotation comments-only check passed.
- Checker source-list test passed: exactly one originalcode header selected,
  the compiled Flower Child core. Enumeration only, not an all-module scan.
- Graph-engine checker warnings: 697 before this pass; 542 after sample-rate
  consolidation; 486 after guard comments. Warnings remain, not a green scan.
  Artifact-only amend checks scanned zero C++ files and do not count as proof
  of source cleanliness.
- Applicable HTML, worklet-loader, and combined-WASM cache strings were
  extended with clean tags while preserving reachfix1 and sa1 components.

## Nonzero NaN Fallbacks Observed

These remain unchanged and were not tagged as legitimate safety. Paths below
are line numbers in native_modules/graph_engine/graph_engine.cpp at 8402a9c3.
This inventory covers the explicit self-comparison guards inspected during
this bounded pass, not a complete numerical-substitution audit.

```cpp
3461:  if (!(m == m)) m = 0.5;
3505:  if (!(m == m)) m = 0.5;
7299:  if (!(amp == amp)) amp = 1.0;
7358:    if (!(amp == amp)) amp = 1.0;
10288:    if (!(morph == morph)) morph = 0.5;
10293:    if (!(level == level)) level = 1.0;
10330:    if (!(morph == morph)) morph = 1.0;
10334:    if (!(poles == poles)) poles = 1.0;
10448:    if (!(morph == morph)) morph = 0.5;
10491:    if (!(bw == bw)) bw = 1.0;
10536:    if (!(level == level)) level = 1.0;
10901:  if (!(aaRaw == aaRaw)) aaRaw = 1.0;
11001:  if (!(aaRaw == aaRaw)) aaRaw = 1.0;
12395:    if (!(lo == lo)) lo = 200.0;
12396:    if (!(hi == hi)) hi = control_audio(g, node.frequency, f);
12397:    if (!(hi == hi)) hi = 1000.0;
12459:    if (!(lo == lo)) lo = 200.0;
12460:    if (!(hi == hi)) hi = 1000.0;
12525:    if (!(amp == amp)) amp = 1.0;
12642:    if (!(amp == amp)) amp = 1.0;
12748:      if (!(amp == amp)) amp = 1.0;
12785:      if (!(amp == amp)) amp = 1.0;
12822:      if (!(amp == amp)) amp = 1.0;
12857:      if (!(amp == amp)) amp = 1.0;
12892:      if (!(amp == amp)) amp = 1.0;
12929:    if (!(amp == amp)) amp = 1.0;
14253:  if (!(threshold == threshold)) threshold = 0.93;
14620:    if (!(midi == midi)) midi = q;
14705:    if (!(unitX == unitX)) unitX = 0.5;
14706:    if (!(unitY == unitY)) unitY = 0.8;
14724:    if (!(centerHz == centerHz)) centerHz = 440.0;
14736:    if (!(volume == volume)) volume = 0.8;
14744:    if (!(morph == morph)) morph = 0.35;
14777:  if (!(unit == unit)) unit = 0.5;
14857:    if (!(unitX == unitX)) unitX = 0.5;
14858:    if (!(unitY == unitY)) unitY = 0.5;
14867:    if (!(ampX == ampX)) ampX = 1.0;
14868:    if (!(ampY == ampY)) ampY = 1.0;
16942:    if (!(amp == amp)) amp = 1.0;
19061:  if (!(midiNote == midiNote)) midiNote = 69.0;
8240: mul NaN -> 1.0 (inline ternary)
8282: mul NaN -> 1.0 (inline ternary)
8362: mul NaN -> 1.0 (inline ternary)
8379: mul NaN -> 1.0 (inline ternary)
```

## Remaining Work

- Review remaining legitimate port, slot, and LUT guards individually before
  adding any more safety annotations; do not bulk-tag parameter restrictions.
- Dirty worktrees and checked-out branches require an ownership decision before
  further cleanup. They were deliberately left intact.
- Remaining hidden substitutions require their own scoped audio-behavior fixes;
  this cleanup intentionally does not alter them.

## Round 3

Baseline: clean master at 548eacc4. Local commits only; no push.

### Task 1: Native Oscillator Ceilings

Commit b1eafb6c removes the fixed 20000 Hz substitutions in Robin Supersaw
and Hyperpluck, including the Robin per-voice copies. Finite positive supplied
ceilings are retained and intersected with Nyquist. A non-finite ceiling uses
Nyquist from the supplied engine sample rate, explicitly marked SAFETY.
An explicit zero/nonpositive ceiling writes silent block and scalar outputs
before cycle-length division. Robin's pre-processing ceiling initializes to
zero, not a hidden 20 kHz value.

Existing antialiasing, buffer, algorithm-index, and cycle-length protections
were retained. In particular, Robin's existing positive cycle-frequency floor
remains; this round does not redesign its historical negative-frequency
cycling behavior. That is a remaining algorithm limitation, not a new clamp.

Both standalone modules and the combined WASM were rebuilt once in the clean
committed TEMP worktree. No main-tree compiler invocation or plugin build.
Checker counts for the touched files: Robin 37 -> 35; Hyperpluck 62 -> 59;
total 99 -> 94. graph_engine.cpp remains unchanged at 431 warnings. These are
remaining findings, not a green scan. Artifact-only checks scanned zero C++
files and do not replace the source counts.

### Task 2: UI Tooltips

Commit aa169314 removes DOM title writes, literal/template HTML title and
tooltip attributes, tooltip-text properties, and the custom hover/touch tip
renderer. The unused public/tooltips.json resource was backed up to TEMP and
deleted. The tooltip script retains only the independently used platform
helpers; no tooltip compatibility stubs or aliases were added. Contextual
hover instruction producers were removed; unrelated status messages and
visible control labels remain.

The mechanical edit used Acorn and parse5 rather than stripping JS with a
quote-based regex. Source backups are in TEMP/sandbox-round3-backup. A source
search found no remaining title= attributes, DOM .title writes, or tooltip:
properties in public JS/HTML (one comment still mentions title=). Existing
metadata-editor field labels and native C++ metadata declarations were not
renamed; this task removed UI tooltip producers rather than rewriting every
native module's declaration ABI.

### Task 3: JS Parameter Limits And Explicit Defaults

SoemMath.clamp/clamp01 no longer have a hidden fallback argument: NaN stays
NaN. Twenty existing caller defaults are now explicit finiteOr operations,
including the tile-layout defaults and visual-setting wrappers, preserving
their intended missing-setting behavior without concealing it inside clamp.
No legacy overload or alias was retained.

Scan Grid now reads missing Line Rate, Contrast and Brightness values from
its module definition. Finite values pass through as supplied. Removed the
Line Rate <= 0 -> 3675 swap, the 0.1..500000 display-side limiter, and the
second +/-4 Contrast/Brightness limiter. Explicit zero Line Rate remains
zero; extended and negative finite values are not substituted by this reader.

Left unchanged: color/alpha unit conversions, pixel/dimension and texture
capacity bounds, shape/choice indexes, keyboard geometry constraints,
shader-coordinate bounds, and slider clamps using the actual metaparameter
domain. These are not clear alternate engine limits; removing them needs
individual rendering/indexing proofs. Explicit missing visual-setting defaults
remain at their callers rather than being removed blindly.

### Verification

- Bit-identical null tests against 548eacc4 passed for Robin Supersaw and
  Hyperpluck: 337 Hz, 48 kHz engine rate, supplied 20 kHz ceiling, eight
  128-sample blocks each. Both fixtures were finite and non-silent.
- Explicit zero-ceiling tests passed: both modules emitted only zeros.
- JS tests passed for NaN preservation, explicit defaults, signed values,
  zero Line Rate, declared missing-value defaults, and extended Contrast.
- Targeted Acorn syntax and parse5 HTML checks passed on 115 changed JS/HTML
  files. HTML parse-error sets matched the baseline. Initial VM setup lacked
  a timer stub; corrected the harness, not the app, before running assertions.
- git diff --check passed. No full module/patch sweeps or protected patch
  edits. No server was stopped. Cache strings preserve reachfix1, sa1 and
  nan2 and append r3 (plus r3c3 for the later clamp edits).
- Harness: TEMP/round3-proof.mjs. Baseline binaries and removed source/resource
  text are under TEMP/sandbox-round3-backup. Parser dependencies live only in
  TEMP/sandbox-cleanup-tools, not in the application or its package files.

## Gradient Reverse

- Added a small Reverse action beside Snap using the existing gradient button
  style in public/node-graph-gradient-page.js. It is a one-shot data edit, not
  a toggle or rendering/playback mode: stop positions and array order change.
- public/node-graph-gradients.js mirrors positions, retains stop IDs, values
  and colors, moves outgoing segment curves to their mirrored segments, and
  reverses skew/directional Hold behavior. Small saved precision markers let
  two reversals restore decimal positions and zero-skew Holds exactly, even
  through serialization/normalization; the engine does not interpret them.
- Reverse uses the existing gradient commit/parameter-sync/history path and
  explicitly marks the patch edited and saves through the current session API.
  No dialog, tooltip, polling, alias, DSP or WASM change.
- HTML script cache URLs in public/index.html and public/perform.html append
  greverse1 without dropping the existing components.
- scripts/test_gradient_reverse.mjs passed: 3/5-stop gradients, all six curve
  families, mirrored samples, IDs/colors/values, exact serialized double reverse,
  no input mutation, and empty/single/coincident-stop cases.
- scripts/test_gradient_reverse_browser.mjs passed using the existing local
  patches/demo_patches/spectral_reverb.json: real Reverse click, visibly flipped
  chart/strip, mirrored stops and nonempty target LUTs posted to the live
  worklet, exactly one undo step, edited flag, serialized and saved working
  patch. The pre-existing untracked patch was only read, not edited or committed.
- Screenshot inspected: TEMP/gradient-reverse-acceptance.png. The browser test
  used and stopped only its own ephemeral-port server; existing servers were
  untouched. Both targeted tests ran once; no full sweep or plugin build.

## Preset Explorer v2

Implementation commit: `44be8e98` (local master, not pushed).

- The top-bar open-book button now toggles the fullscreen Preset Explorer;
  Escape and Close dismiss it. The old script-page DOM/editor is untouched,
  but the book now opens Explorer rather than that editor. Fullscreen size is excluded from the shared
  floating-window seat, so later windows do not inherit its dimensions.
- Kept Search, Both/Factory/User, Autoplay, previous/next, folder/variation
  expansion, per-row audition and all five existing save/load/remove/rename
  actions. Name and actions occupy the full-width bottom strip.
- Added per-preset/variation favorites and a favorites filter. Favorites live
  in browser localStorage under `soemdsp-sandbox.presetExplorer.favorites`, keyed
  by the existing source-qualified preset/variation identity. They do not edit
  Factory files or patch audio. They are browser-local, not account-synced;
  file renames made outside Explorer do not carry favorites to the new name.
- Each preset has exactly one source label and a dim tags line. Tags are read
  lazily from the actual patch's `info.tags` array (or top-level `tags` when
  `info.tags` is absent), with no invented tags for files without metadata.
  Cached tags also participate in search once read. A complete tag-search
  index across unopened files remains a follow-up, not an eager background
  scan of every patch.
- Removed the unused SVG thumbnail drawing path and its obsolete test anchors.
  The tree is virtualized to visible rows plus a small overscan; metadata and
  selected patch text are cached until library refresh. Text is formatted,
  selectable, read-only JSON rather than a second editor.
- Added Text/Performance tabs. Only the active panel is presented. Performance
  reuses/reparents the existing Canvas stage and live controls for the loaded
  preset only; an unloaded/preview-only selection shows an explicit Load
  message. Entering loaded Performance stops audition so controls address the
  audible loaded circuit, not a separate audition copy. Faces and the previous
  Canvas mode are restored when leaving the tab/explorer. No new engine.
- The fixed-height preview strip uses the existing shared WebGL polyline
  renderer and an analyser on the existing audition engine. Its animation
  request is cancelled when preview stops or Explorer/the document is hidden;
  idle hides the scope and performs no scope drawing. No Canvas2D/SVG fallback,
  polling timer, tooltips, native C++ changes or plugin build.
- Existing catalog discovery/storage paths are unchanged: this UI does not
  fix the earlier missing-files issue for native-dialog saves outside
  `saved-patches/` or files absent from the static `patches/index.json`.

### Targeted Verification

- `test_preset_explorer_v2.mjs`: browser pass using a real pluck patch behind
  an isolated test catalog, 300 rows, real book/Escape/close clicks, viewport
  virtualization, actual patch tags/text, one source label, local favorites,
  browsing without replacing the patch, loaded-only shared Performance,
  existing native audition startup/stop and preview-only scope scheduling,
  1440px desktop/390px mobile bounds, no page errors. The initial proof used
  the untracked starter_pluck2 fixture read-only; the checked-in harness defaults
  to the tracked starter pluck fixture for reproducibility. Requests were
  intercepted and session-save functions disabled; no user patches were edited.
- Screenshots inspected at TEMP/preset-explorer-v2-desktop.png and
  TEMP/preset-explorer-v2-mobile.png. Inspection caught minified patch text;
  formatting was corrected and covered by the subsequent contract test.
- `test_preset_explorer_v2_contract.mjs`: passed favorite-variation parent
  context, empty-folder filtering, pretty JSON, real tag arrays, corrupt local
  favorites recovery and absence of SVG thumbnails.
- Targeted JS syntax checks passed; parse5 HTML error sets match HEAD.
  `git diff --check` passed with CRLF handling. No full smoke/module/patch
  sweeps. Existing servers were not stopped; browser test used port 8766.
- Pre-existing keyboard changes and user patch changes remain uncommitted and
  were excluded from the implementation commit. Source backups are under
  TEMP/sandbox-preset-v2-backup.

Open product decisions: account/shared favorites versus browser-local storage;
whether to add a tag editor and a complete lightweight catalog tag index.
Neither blocks the current loaded-preset Performance and text browser.

## Preset Folder Refresh And Numbered Text

Implementation commit: `50636bf4` (local only). This supersedes the v2 report's
missing-files limitation for the local Python server's configured patch roots.

### Saved Patch Discovery

- Added `preset_catalog.py` and GET `/api/patches/catalog`: enumerate actual
  `patches/` files recursively on request, including untracked files. Do not
  read/rewrite `patches/index.json` or require a Git commit. Return one physical
  file per row, escaped relative URLs, real tags and associated variations.
  Skip variation directories as independent patches, symlinks and non-patch
  JSON. Report unreadable/malformed files as scan warnings.
- Explorer uses this catalog on local opening/refresh and continues reading
  the existing `saved-patches/` User library. Added actual User tags to that
  API. The deployed static website retains its generated catalog path.
- Added Refresh presets beside the navigation controls. It refreshes both
  lists and detail caches, preserves filters/folder expansion, disables itself
  while refreshing and reports counts/errors. Request serials prevent older
  refresh results from overwriting a newer scan. No polling.
- Native-dialog Save, file-handle/server Overwrite and bank Save now notify
  Explorer after successful completion. Cancel/download does not pretend that
  a file has been written into a discoverable folder. Explorer's own Save
  Preset/Variation already refresh through the same path.
- Arbitrary locations outside `patches/` and `saved-patches/` are not scanned;
  a browser download outside those roots is not automatically imported.
- Browser proof found `hyperpluck/starter_pluck2`, `hyperpluck/strange arp pluck`
  and `hyperpluck/strange arp pluck soft` from disk, with no patch modifications.
  Fresh server is running at http://127.0.0.1:8767/ for testing. Existing
  8765/8766/8080 servers were left untouched. Older processes need a normal
  restart to acquire the new Python route; manual refresh detects an old
  server and explicitly reports that requirement rather than claiming a rescan.

### Text Line Numbers And Colors

- Explorer's read-only Text panel now uses the existing
  `nodeCodeSettingsEditor.jsonHighlightHtml` tokenizer and shared JSON colors,
  not a second syntax engine. Gutter and code share one scrolling container,
  identical font/line height and fixed unwrapped lines; the gutter is excluded
  from text selection and accessibility content.
- Rebuild text/highlights only when selected source changes. Tab/preview
  status updates do not re-tokenize the same patch. Inactive Text remains
  hidden and idle preview still draws nothing.

### Targeted Verification

- `test_preset_catalog.py`: temporary-root HTTP proof of new-file rescans,
  nested/space-containing paths, real tags, variation exclusion, malformed JSON
  warnings, User metadata and no index rewrite. The initial run also checked
  the three recent Hyperpluck files; that optional local check is now exposed
  with `--check-hyperpluck` so normal test runs need no untracked user files.
- `test_preset_refresh.mjs`: local API bypasses static index; new disk rows
  appear after refresh; native Save refreshes after file close, not on cancel.
  Initial harness runs needed window event/timer stubs; only the harness was
  corrected before the passing run.
- `test_preset_refresh_browser.mjs`: real 8767 catalog and Refresh button,
  all three recent Hyperpluck files, parsed selected JSON with shared token
  colors, aligned line counts/heights, no editable code surface, no idle
  preview engine/scope animation, desktop/mobile bounds, Escape and no page
  errors. This browser reproduction intentionally uses Argi's local patches.
- Screenshots inspected: TEMP/preset-refresh-code-desktop.png and
  TEMP/preset-refresh-code-mobile.png. Targeted Python compile, JS syntax,
  HTML parse-error comparison and diff whitespace checks passed.
- No full smoke/audio sweeps, C++/WASM changes, plugin build or push. Existing
  keyboard WIP and user patches were excluded from commits. Cache suffixes
  append `presetdisk1` without removing existing tags.

## Explorer Window Independence

- Root cause: fullscreen Explorer still occupied the `presets` entry in the
  unified Command Center registry. Opening it changed the last-page state, so
  the rocket/C controls reopened or docked Explorer rather than Command Center.
- Removed Explorer from that registry, page order, nav-host builder, open/close
  dispatch and floating-window drag/resize registry. Removed obsolete handles,
  nav DOM, sizing helper and floating/unified CSS classes in both HTML shells.
  No legacy alias for the former unified page.
- Book, Close and Escape now operate on the independent fullscreen overlay.
  Opening it leaves the current floating window's page, presentation and seat
  untouched. Rocket/C dismiss Explorer and reveal/reopen the floating window;
  opening another unified page also dismisses the overlay.
- The existing validated reopen helper naturally rejects an old saved
  `unifiedWindowLastPage: presets` and falls back to Command Center. No blanket
  preference reset or patch edit was introduced.
- `test_preset_window_independence.mjs` passed real browser clicks from that
  stale state, book/Close/Escape, exact Command Center geometry/state retention,
  rocket recovery and switching to another unified page, with no page errors.
  The first harness run assumed a visible startup button despite circuit-mode
  auto-start; corrected that test setup before the passing run.
- Inspected TEMP/preset-command-center-restored.png. Targeted JS syntax,
  unchanged HTML parse-error sets and whitespace checks passed. No full sweeps,
  native/plugin build or server restart. Cache URLs append `explorerwindow1`.
- Updated the older Explorer test to open the independent overlay and expect
  no Command Center nav entry. Unrelated keyboard WIP and user patches remain
  excluded. Source backups: TEMP/sandbox-explorer-window-backup.

## Autorunning Preset Preview

- Reproduced Argi's `hyperpluck/strange arp pluck soft2.json` in isolated
  Preview: AudioContext running and status Previewing, but measured peak/RMS
  were exactly 0/0. The earlier startup-only proof did not prove audio playback.
- Root cause: the audition path sent the compiled plan but never seeded the
  interface-owned saved Keyboard Arp Keys/last signal. The live startup path
  does that separately, and this patch relies on its seven saved Arp Keys.
- Preview now sends those messages to its own worklet from its own patch,
  without reading current live keyboard state, generating a test note or
  loading/replacing the authoring circuit. Extracted the existing arp-key to
  mask/velocity conversion into `nodeGraphKeyboardArpLatchFromKeys`, shared by
  normal live startup and preview, with unchanged normalization rules.
- Startup owns its context/worklet/gain early enough for failed or cancelled
  startup cleanup. Stale starts cannot proceed after an intervening Stop.
  Compilation timeout now reports failure rather than silently painting
  Previewing; native processing errors also stop/release preview visibly.
- Performance is now the leftmost/default tab. Its loaded-patch controls are
  not controls for the separate audition circuit: while Preview runs, show an
  explicit unavailable message instead of stopping audition or manipulating
  the muted live circuit. Preview Performance controls remain a separate task.
- `test_preset_preview_audio.mjs` failed at zero output before the fix, then
  passed on the exact soft2 patch: peak 0.2405263484, RMS 0.1091274797 over
  three seconds. Live patch JSON and history index stayed identical. Stop
  released context/node/scope scheduling and restored live output ducking.
  This is measured native audio, not an assertion based on a playing label.
- `test_preset_preview_failures.mjs` passed failed-start context release,
  native-error cleanup/status, and Performance-first/default assertions.
  Targeted JS syntax and whitespace checks passed. Existing browser tests now
  explicitly select Text when inspecting text instead of assuming its default.
- No C++/WASM/plugin changes, user patch edits, full audio/module sweeps, server
  stops or push. Cache URLs append `previewlatch1`; unrelated keyboard WIP is
  excluded. Backups: TEMP/sandbox-preview-audio-backup.

## Preview Envelope-Driven Gradients

- The preview lane builder was gated by `nodeGraphMvp.live.usesWorklet`: with
  the main engine off, Preview received no gradient LUT lanes despite its own
  native engine running. Added a patch-explicit lane builder, retaining the
  existing live wrapper's engine gate for its normal callers.
- `nodeGraphBuildLivePlanForPatch` now owns generation of its patch's gradient
  lanes. Preview no longer appends lanes through the unrelated live wrapper.
  Its saved envelope-to-gradient modulation wires remain in that same plan.
- Offscreen parameter building now forwards its explicit patch/native-lane
  context through the offset-provider call. The gradient provider does not
  apply the current UI patch's gradients to a different circuit, nor bake an
  offset into a base parameter that the native lane will already modulate.
  Normal live callers keep their previous behavior. LUT cache signatures also
  include full parameter metadata so matching IDs/ranges with different slider
  curves cannot reuse the other circuit's LUT.
- `test_preview_gradient_isolation.mjs` passed lane generation with main
  engine off, native base preservation, explicit-patch offsets, unchanged live
  behavior, no input mutation and curve-aware cache isolation.
- Extended the exact `strange arp pluck soft2.json` native browser/audio proof
  with `--gradient`. Main engine stayed off; the outgoing preview plan included
  the Hyperbolic envelope -> Gradient playhead cable and non-flat saved target
  LUTs. Native telemetry delivered 220 playhead snapshots spanning 0.5390651.
  Audio peak 0.1636976/RMS 0.03813445; live patch/history unchanged; Stop released
  Preview. Telemetry acknowledgement was test-only, not routed into live UI.
- Targeted JS syntax and whitespace checks passed. No C++/WASM/plugin changes,
  patch edits, full sweeps, server stops or push. Cache tags append
  `previewgradient1`. Backups: TEMP/sandbox-preview-gradient-backup.

## Circuit Explorer Divider

- Renamed the visible window heading, dialog label and book-button label to
  Circuit Explorer in both entry points. Internal IDs/storage keys remain
  stable; existing Save Preset/Variation terminology is unchanged.
- Added a thin draggable list/preview divider using the existing
  `watchNodeGraphSectionResizeDrag` pointer-capture lifecycle. The split is
  browser-local (`soemdsp-sandbox.presetExplorer.split`), saved at drag end,
  initially 60/40, bounded to keep both panes visible. Double-click resets it.
  Focused divider supports arrows/Shift+arrows and Home/End. The stacked mobile
  layout hides the divider and preserves the desktop preference.
- Browser testing found the module-arrow capture handler swallowed divider
  keys before they reached it. Fullscreen Explorer now owns arrows targeted
  inside it, protecting hidden circuit modules and enabling its divider,
  tabs and existing list navigation. Other module-arrow behavior is unchanged.
- `test_circuit_explorer_split.mjs` passed after that routing fix: actual
  pointer drag grew the list/shrank preview by 140px, saved ratio readback,
  keyboard limits/reset, unchanged patch JSON, visible renamed controls,
  mobile stacking/no overflow and no page errors. Earlier runs reached the
  keyboard assertion with drag/persistence already passing; they exposed the
  capture-handler issue rather than an audio or patch failure.
- Inspected TEMP/circuit-explorer-split-desktop.png. Targeted JS syntax, HTML
  parse-error comparison and whitespace checks passed. No polling, engine
  changes, native/plugin build, user patch edits or push. Existing keyboard
  WIP excluded. Cache tags append `circuit-split1`; backups are under
  TEMP/sandbox-circuit-explorer-split-backup.

## Circuit Explorer Overlay Layer And Height

### Floating Command Center

- Per Argi's clarification, opening a shared floating page no longer dismisses
  Circuit Explorer. Rocket/C keeps its normal open/dock/float cycle while
  Explorer stays open. This supersedes the earlier dismissal behavior.
- Shared popup raising now uses the visible Explorer's computed layer as a
  minimum stack floor. Existing windows are raised when Explorer opens; docked
  windows also raise their parent stacking context. No one-off Command Center
  z-index override, new floating registry entry or polling loop.

### First Toolbar Row

- Explorer's top inset now measures `.node-view-tabs` (the first toolbar row),
  not the entire two-row toolbar. It therefore covers row two and is flush
  beneath row one. One helper serves initial opening and existing ResizeObserver
  events, keeping the book/rocket row available as its dimensions change.

### Verification

- Updated `test_preset_window_independence.mjs` passed stale-state recovery,
  independent book/Escape, exact first-row top alignment, floating and docked
  hit testing above Explorer, actual 120px Command Center dragging, shared page
  switching while Explorer remains open, and no page errors.
- Inspected TEMP/preset-command-center-restored.png with Command Center visibly
  above Explorer and row two covered. Targeted JS syntax and whitespace checks
  passed. No engine/patch changes, native/plugin builds, server stops or push.
  Cache tags append `explorerlayer1`; unrelated WIP excluded. Backups are under
  TEMP/sandbox-explorer-layer-backup.

## Circuit Explorer Reference Layout

- Added a folder sidebar, compact search/control toolbar and footer, larger
  circuit names, and restrained cyan/amber selection styling from the approved
  reference. Existing Performance/Text and isolated preview paths are unchanged.
- Variations appear beneath every circuit that has them, including unselected
  circuits. Pages contain indices 0–9, 10–19, etc.; arrows disable at the ends.
  Up/down navigation still visits variations and reveals their page.
- List virtualization and selection scrolling use actual 48/78px row heights.
  No invented circuit drawing, badges, Bias slider, tooltips or polling.
- Per Argi's correction, removed per-row play buttons. One shared preview
  play/stop button sits beside Volume beneath the right panel. Volume changes
  only the preview GainNode with a short ramp and carries across auditions;
  it does not edit the patch or main output. List spacing is tighter and bold.
- Targeted variation browser test passed pagination, selection, folder filtering,
  desktop/mobile bounds and unchanged authoring patch. Existing splitter browser
  test passed drag, persistence, keyboard bounds/reset and mobile layout. The
  text/tag/favorites contract, JS syntax and diff whitespace checks passed.
- Cache tags append librarylayout1. No engine/patch edits, plugin build or push.
  Backups: TEMP/circuit-explorer-layout-backup. Existing unrelated WIP preserved.

### Folder Column Resize

- Added an accessible folder/list divider using the existing pointer-resize
  helper, arrow-key resizing, Home/End bounds and double-click reset to 200px.
  Width is saved in browser preferences, bounded to keep the other panels usable,
  and rechecked by the existing ResizeObserver. No polling or patch edits.
- Extended the targeted split browser test for folder drag geometry, saved width,
  keyboard changes, reset and mobile divider visibility. Cache: folderwidth1.

### Explorer Refresh Persistence

- Browser view preferences now include Explorer open/closed, selected folder
  and circuit/variation, Text/Performance tab, search, name draft, favorites
  filter, variation pages, preview volume and both list scroll positions.
- Save on interaction, scroll and pagehide. Restore scroll only after the
  catalog resolves; no timer/polling, no authoring-patch replacement, and no
  automatic audio restart. Closing via Escape/book remains closed on refresh.
- Added a targeted reload browser test; cache suffix explorerrestore1.

### Explorer Inset Styling And Orbitron

- Removed row-level source labels and favorite stars. Standalone Star acts on
  the selected circuit/variation; the separate star filter remains available.
- Centered circuit names, hid empty tag lines, compacted Search, joined the
  source buttons, and added dark inset controls with black borders and fine edge
  highlights. Folder typography/indentation and blue-gray scrollbars match the
  reference. The Orbitron title is a separate section aligned to the folder width.
- Bundled Orbitron (SIL OFL, included license) and registered it in app/display
  font menus. Added the same font-only changes to soundemote-com's vendored
  Sandbox, without replacing its differently-versioned runtime.
- Targeted desktop/mobile browser test passed variation paging, Star, absence of
  row stars/source labels, real Orbitron loading and unchanged circuit. Font
  normalization/options/family checks passed in both repositories; changed JS
  syntax and CRLF-aware whitespace checks passed. Cache: orbitron-inset1.

### Explorer Button Depth

- Idle buttons now have a raised top edge and lower shadow. Hover brightens the
  raised edge; pointer press and active toggles/tabs become inset. Text fields
  remain inset, disabled buttons do not get hover feedback, and keyboard focus
  has a visible outline. No geometry shifts or animations.
- Added computed-style checks for idle/hover/press/toggle depth and stable button
  bounds to the targeted Explorer browser test. Cache: buttondepth1.

### Explorer Heading Alignment

- Enlarged Orbitron heading to 20px (16px on narrow screens). The header split
  now follows the center of the 10px folder drag handle instead of its far edge.
- Added exact alignment checks before/after folder resizing and on mobile to
  the targeted split browser test. Cache: headingalign1.

### Explorer Button Typography

- Increased toolbar, action, tab, variation and preview button labels to 16px
  with a consistent medium-weight sans face. Narrow layouts wrap action/tab
  groups instead of shrinking labels to 11px. Existing button depth is unchanged.
- Added desktop/mobile button text-fit assertions. Cache: buttontext1.

### Explorer Playback Controls

- Restored per-circuit play/stop buttons alongside the shared preview control.
  Preview background is black; removed Preview playing/stopped label. Volume
  now shares the 16px control typography. Selection is phosphor blue; only an
  actually running preview (including its parent circuit) gets a gold outline.
- Bare Space in Explorer toggles isolated preview through the same handler as
  its button. Typing, modifier combinations, repeats and plugin host forwarding
  remain excluded; main workspace playback is not toggled.
- Targeted checks cover row controls, black background, Volume type, native
  audio and playing-state clearing, plus Space/typing/repeat behavior.
  No C++/patch changes. Cache: previewcontrols2.

### Circuit Row Favorite Order

- Per Argi's revised layout, each circuit row now starts with favorite toggle,
  play/stop, then its label. Removed the toolbar Star action; kept the favorites
  filter. Row toggles save the circuit's favorite without selecting or playing it.
- Updated browser coverage for row control order, favorite toggling and removal
  of the toolbar action. Existing variation strips remain below. Cache: rowfavorite1.
- Restored the detail/text area's previous #1c252b background; only the
  oscilloscope strip stays black, per clarification. Cache: textbg1.

### Temporary Circuit Icon Tuning

- Added temporary toolbar sliders for Star Size (16–38px) and Play Left
  (0–24px), with numeric readouts and refresh persistence. Defaults: 28px star,
  12px left offset. Values update shared CSS variables for every circuit row.
- Reserved icon tracks keep the larger star and movable play hit target from
  colliding with each other or the circuit name. Variation rows remain unchanged.
- Targeted browser assertions cover live size, actual horizontal movement and
  saved settings. These tuning controls can be removed after Argi chooses values.
  Cache: icontune1.

### Row Position Tuning

- Locked favorite stars to 24px and removed Star Size. Temporary controls are
  now Star Left, Play Left and Text Left, each applied independently through
  shared CSS variables and saved with the Explorer view. Negative Star/Text
  offsets move right. Existing Play Left settings are retained.
- Updated browser assertions for fixed size, missing size slider, exact star/text
  displacement and stored positions. Cache: iconpositions1.

### Expanded Play Offset And Star Filter

- Play Left now reaches 200px, including restored values beyond the previous
  24px cap. The favorites filter is labeled Star and sits next to the source
  buttons; row stars still toggle each circuit's favorite.
- Browser assertions exercise a 72px offset and Star filtering on/off.
  Cache: playrange1.

### Final Explorer Icon Positions And Scope Fit

- Locked Star Left to 6px, Play Left to 13px and Text Left to -12px (12px right).
  Removed temporary sliders, their styling and saved tuning fields. Star is 24px.
- Explorer now initially selects Text, including when a prior session saved
  Performance, while preview Performance controls are not available.
- Scope canvas fills its entire preview strip instead of occupying only 48px
  of an 84px box (32px of 64px on mobile). Its existing GL zero line at canvas
  half-height is therefore centered in the actual strip and uses its full height.
- Targeted checks cover fixed offsets, no tuning controls, Text selection,
  preview audio, scope bounds and a rendered zero-signal screenshot.
  Cache: scopefit1.

### Explorer Load Save Identity

- Successful Explorer loads now replace current filename, selected filename,
  factory slug and header reference for presets and variations, instead of
  retaining the previous circuit's saved filename. Old writable handles and
  freshness baselines are detached before setting the new reference.
- User preset loads obtain a fresh server baseline. Factory/variation references
  retain folder paths and do not inherit permission to overwrite another file;
  existing freshness guards remain in force. Preview behavior is unchanged.
- Targeted VM checks passed factory/user presets, both variation sources, handle
  detachment, header-reference updates and failed fetch/commit preservation.
  JS syntax and whitespace checks passed. Cache: loadidentity1.

### Explorer Save And Load Follow-Up

- Named portal jack labels remain visible in compact IO view even with hidden
  titles; the shared GL label renderer no longer discards their bus names.
- Original-file metadata/overwrite preserve safe relative paths and explicit
  factory/user roots. Loads request a fresh baseline for their actual source,
  including nested circuits and user variations; successful overwrite clears
  dirty state through the existing saved-state path.
- Confirmed Load closes Explorer. Load errors raise the fault dialog above open
  dialogs and focus it after it becomes visible; Tab stays within it and Escape
  dismisses the fault before the underlying Explorer.
- Variation strip slot 0 is the original, saved variations start at 1. Save
  Variation creates a new entry from the live patch rather than silently
  overwriting the selected variation or reusing the parent name. The disk catalog
  includes user variations attached to factory circuits so refresh retains them.
- TEMP-only server proof covers nested/source-specific overwrites, duplicate
  basenames, stale/traversal rejection, and variation preservation of the original.
  Targeted VM identity checks and syntax checks passed. No user patch files edited.
  Cache: explorerfixes1. Backups: TEMP/explorer-five-fixes-backup.
- Added explicit Delete Variation with confirmation, enabled only for selected
  user variations. Deleting the currently loaded variation keeps its working
  circuit but detaches the deleted save target and marks it edited; the original
  is never substituted as the overwrite target.
- Browser acceptance passed real Analog Horror portal-label collection, confirmed
  load close, original overwrite URL/source and dirty-star clearing, fault-dialog
  hit testing/focus/Escape, edited live values saved as variation 1 alongside
  original 0, persistence after refresh, and confirmed variation deletion.
  The separate desktop/mobile paging/layout browser test passed as well.
- Restarted only the verified Python server on port 8767 to activate the new
  server routes; the protected 8765/8766/8080 servers were not touched.

### Explorer Preview Stops Builder

- Replaced preview duck/un-duck with the normal full builder-engine Stop path.
  A prepared preview stays silent until builder shutdown completes, then ramps
  up its own volume. Stopping/swapping/closing preview never restarts the builder.
  A failed preview startup leaves the builder alone. Removed obsolete duck code.
- Per Argi's follow-up, confirmed Load now keeps Explorer open again; file
  identity/baseline updates are unchanged. This supersedes the earlier auto-close.
- Expanded native preview test to start the actual builder first, check that its
  AudioContext closes, verify preview audio, unchanged patch/history and no resume
  after stopping or closing Explorer. Native browser playback, targeted
  startup-failure and identity checks passed. Cache: previewstop1.

### Explorer Variation Visibility

- A favorited circuit retains its entire variation strip without requiring
  individual variation favorites. Factory circuits also retain user-saved
  variations in Factory view; User view retains their parent row for access.
- Verified DSF variations already exist on disk and in the live catalog;
  no patch files were changed. Added focused filtering regression checks.
- Filtering contracts and browser check passed: real DSF numbered variations
  are visible with favorites and Factory filtering enabled together.
- Cache: varfilter1.

### Circuit Explorer Diagram

- Implemented the Circuit tab using a cached, read-only projection of the
  selected patch. Dynamic-port helpers operate on copies; the builder patch,
  camera, dirty state, history, DSP and audio context are not repurposed.
- Argi refined the proof to title-only boxes, one inlet/outlet per module,
  no IO-name lists, and collapsed parallel wires. Saved top-left anchors remain;
  widths shrink to titles (capped by saved width), heights are 34px. The model
  retains actual endpoint details; missing-node wires are not fabricated.
- Drawing uses shared WebGL lines, plates and glyph text. The shared presenter
  copies the finished GPU picture to the preview canvas, not a 2D drawing or
  vector fallback. Unknown module types remain visibly represented.
- Fit on selection/resize, wheel zoom, drag pan, double-click fit. Cached models
  are per detail/variation; stale frames are canceled. Resize, DPR and context
  restoration are event-driven. Hidden views cancel frames and release backing.
- Targeted model tests and JS syntax passed. Cache: circuitdiagram1.
- Browser proof passed for real Analog Horror/DSF and synthetic dynamic/feedback
  circuits, empty state, static idle, wheel/pan/fit, mobile sizing, 2x DPR,
  context recovery, hidden backing cleanup, and unchanged builder state/context.
  The app-wide outer-wheel guard now yields only to the diagram canvas.
- Removed Star's special active outline; it now uses the shared pressed-button
  styling. Browser CSS check confirmed its border stays unchanged when enabled.
- Renamed the Explorer Performance tab and its visible status text to Canvas;
  existing stage behavior and internal identifiers are unchanged.

### Circuit Diagram Navigation

- Both left and middle drag pan the local diagram camera. Wheel zoom remains
  anchored at the cursor. Track the initiating pointer and clear drag state on
  release/cancel; suppress middle-button autoscroll/auxiliary default actions.
- Targeted actual-browser input test passed for both drag buttons, cursor-locked
  wheel zoom, cleanup and autoscroll suppression. JS syntax passed. Cache: circuitnav1.

### Circuit Explorer Part 5

- Factory and User originals share direct overwrite routing again; removed the
  Factory server prohibition and automatic User-copy save paths. Library code
  and manifests are unchanged. Source identifiers still resolve file roots.
- Added a baseline-checked tags-only endpoint. A JSON decoder locates the tag
  value without reserializing other patch fields (including CRLF and numeric
  formatting). Updates every matching deployment-index alias. The live catalog
  reads tags afresh from disk; Factory manifests contain paths, not cached tags.
- Edit defaults off and persists across selections/reload. Off guards mutation
  handlers and disables save/tag/behavior/destructive controls. On exposes
  editable pills, tag chips, an amber perimeter and EDITING header label.
- Removed the variation title row. The grid is first; paging follows Behavior
  Save. Remaining height goes to Circuit/Canvas/Text; Volume stays at the bottom.
  Behavior icons are loop: ➿, pitched: 🎹, one-shot: 💥.
- Deleted the test-owned saved-patches/analoghorror.json after TEMP backup.
  Browser tests block unmocked POSTs; backend tests use temporary roots only.
- Passed: TEMP tag-only byte preservation/index aliases/fresh scans/stale-write
  rejection, original-path overwrite, library model/direct overwrite, structured
  tags/live-state preservation, and JS/Python syntax checks.
- Browser suites test_explorer_five_fixes and test_circuit_explorer_variations
  each hit a boot-ready timeout, and were not rerun. The edit-mode suite proved
  browse-only controls/layout and captured both states, then hit an asynchronous
  test assertion before the tag request finished; its wait now targets the response.
- Screenshots: TEMP/explorer-v3-edit-off.png and TEMP/explorer-v3-edit-on.png,
  1280x900 with the real DSF circuit loaded. Screenshot inspection caught and
  corrected editable-pill height clipping the circuit label.
- Cache suffix: part5edit1. Existing keyedge1 work and all real patches were left
  unstaged. No plugin build, library-content changes, or push. Restart the local
  Python server to activate the new endpoint and direct Factory-write policy.
- Follow-up awaited browser proof confirmed Factory pill edits send only tags,
  and stored Edit mode is true before reload. The reload proof stopped at the
  boot-ready gate (startup needs the start-button interaction again); reload
  acceptance remains unconfirmed. No full suites were repeated.
- Tag controls retain flat pill styling in Edit mode, with no raised/inset
  button shadow. The final screenshot pair includes the compact grid/pager.
- Final 1280x900 screenshots inspected with DSF loaded: editable pills have
  computed border 0px, shadow none and height 17px; the circuit label fits.
  Both states show the grid first, no title row, pager after Save, a flexible
  circuit frame and bottom-aligned Volume. Testing stopped within 15 minutes.

### Part 5 Follow-up: Pending Edits And One Overwrite

- Supersedes the preceding immediate tag-save design. Removed its tag editor,
  footer Tags button, tags-only endpoint and separate behavior Save. Name edits
  now change the patch's display name on Overwrite, not its original file path;
  the separate filename Rename action is removed from this Explorer.
- The former editable row pills consumed clicks instead of selecting a preset.
  Row name/pills now select together in either mode. Tags-pane chips alone edit
  tags, with immediate pending row pills and outlines, without disk writes.
- Selection membership has an outline in both modes; active filters have a
  separate filled style. Overwrite highlights while dirty, with Unsaved changes.
  Switching preset or turning Edit off presents Overwrite / Discard / Cancel.
- One Overwrite writes the whole pending patch to its original Factory/User
  path and updates matching index aliases for tags, name and behavior. Live node
  edits are preserved alongside pending metadata; concurrent duplicate saves
  are blocked, and failed saves retain the draft. No automatic User copies.
- Name input uses the folder-pane width. Grid/frame/Volume layout is unchanged.
  Removed obsolete tag-editor styles and unused metadata/baseline helpers.
- Restarted the verified Python server on 9331. Protected servers were untouched.
  Cache suffix: pendingedit2, appended without replacing earlier suffixes.
- PASS: actual browser selection/name/pill targets, pending tags/name/behavior,
  all three transition decisions, one-click Overwrite, real reload persistence,
  distinct filter/membership styles. Actual overwrite HTTP requests targeted
  only a TEMP copy of the real bass1; its nodes/connections stayed unchanged,
  and both index aliases received the saved tags/name/behavior.
- PASS: concurrent-save/failure/live-edits unit proof, independent tag-schema
  tests, original-path overwrite proof, column geometry/icons, JS/Python syntax.
  No full suites or engine/plugin builds; tests ran once within the time box.
- Library test stopped at its existing path check: the working tree currently
  deletes patches/acoustic/bass3.json, still referenced by the Factory manifest.
  Left that manifest and all concurrent patch changes alone for Architect.
- Replaced obsolete immediate-tag-save browser/disk tests with the pending-edit
  browser + TEMP backend proof and the loaded-patch/concurrent-save unit test.
  Removed files were backed up under TEMP/explorer-pending-fixes-backup.
- Inspected TEMP/explorer-pending-bass1.png at 1280x900: real bass1 loaded,
  Bass remains outlined after saving/reload, no clipped chips/controls, compact
  Name input and bottom-aligned Volume. No real patch files were test fixtures.
- One local checkpoint; no push. keyedge1 and all unrelated work remain unstaged.

- Preview audio verification (2026-12-04): ran test_preset_preview_audio.mjs once
  against hyperpluck/strange arp pluck soft2.json with --gradient on port 9331.
  PASS: native audio peak 0.805866, RMS 0.220946; 589 gradient snapshots with
  0.556865 travel; builder stops, patch/history unchanged, stop/close never resumes it.
  No production changes for this verification; full handoff evidence is in coms.
