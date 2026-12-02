# Safe Cleanup And Refactoring

Status: bounded cleanup pass completed on 2026-12-02; see SAFE_CLEANUP_REPORT.md
for commits, skipped operations, and remaining guard review.

## Goal

Remove proven dead files and code, consolidate identical sample-rate handling,
and improve safety-checker accuracy without changing audio output. Work on
`master` in `C:/Users/argit/Documents/_PROGRAMMING/soemdsp-sandbox`.

The hidden-substitution checkpoint is `1bf863a7`, following `476c73e9`,
`c0d19424`, and `cea0863e`. Recheck the actual HEAD before starting; these
commits are context, not a revision to restore over newer work.

## Execution Rules

- Check `git status` and `git log` before every commit. Other agents may commit
  concurrently. Stage explicit paths or hunks; never include their work.
- Execute the numbered items in order. Make one local commit per code/file
  cleanup item. Worktree removal, branch deletion, and GC need operation
  reports, not empty commits. Do not push.
- Re-grep immediately before every deletion. Check HTML boot lists, worklet
  source lists, dynamic loading, registrations, tests, and build references.
  Skip anything still referenced; report the reference instead of widening scope.
- Never force-push, use `git reset --hard`, or discard another agent's work.
- Never stop servers on ports 8765, 8766, or 8080.
- Use PowerShell single-quoted literals and UTF-8 commit messages without BOM.
- Do not touch `patches/init.json`, `patches/acoustic/`, or `diag_*` scripts.
- Do not build audio plugins.
- For changed JS/WASM, append `-clean1` to the applicable `?v=` cache-bust
  strings in `public/index.html` and `public/perform.html`; preserve existing
  `-reachfix1` and `-sa1` components. Check the actual WASM loader URL too.
- Test only touched behavior. Run each targeted test once; no full module or
  patch sweeps. Stop execution at 15 minutes total and report remaining items.
  Do not rush destructive operations to fit the time budget.

## 1. Untrack Bug Patches

First inspect `public/modules/portal/portal-lanes.js` and confirm it does not
read `patches/bugs` at runtime. Confirm the ignore rule exists.

If safe, run:

```powershell
git rm --cached -r patches/bugs
```

Keep every local patch file on disk. Verify representative files remain and
the directory is ignored. If runtime reads depend on tracked contents, skip.

Suggested commit: `Stop tracking local bug patches`.

## 2. Remove Tracked Scratch Files

Recheck references and tracked state for each candidate:

- `search-width.txt`: ripgrep dump.
- Root `styles.css`: verify it is empty and unreferenced.
- `tmp_resolve.py`.
- `backups/`: inspect for old Codex patches and waveform-check HTML dumps.

Delete only confirmed scratch artifacts with `git rm`. Before recursive
filesystem operations, verify resolved paths stay inside the intended repo.
Do not delete unrelated or untracked backups.

Suggested commit: `Remove obsolete tracked scratch artifacts`.

## 3. Remove Never-Loaded JavaScript

Inspect `index.html`/`perform.html` at their actual repo locations, plus the
worklet source lists. Verify whether the supplied `node-graph-live-runt.js`
name is current or refers to `public/node-graph-live-runtime.js`.

Candidates:

- `public/modules/led/led-display.js`.
- `public/modules/led/led-settings.js`.
- `public/modules/waterfallXyz/waterfall-xyz-display.js`.
- `public/modules/additiveGraph/additive-yellow-graph-sidecar.js`.
- `public/modules/audioPlayer/audio-player-efficient-sidecar.js`.
- `bug-button-live-evaluator.js`.
- `keypad-live-evaluator.js`.
- `noise-detector-live-evaluator.js`.
- `phone-tone-live-evaluator.js`.
- `t-series-live-evaluator.js`.

Resolve the evaluators' real paths rather than assuming their directories.
Re-grep each one before deletion. If loaded, registered, or called, skip it.

In `node-live-audio-worklet-native-graph.js`, inspect
`processAdditiveYellowGraphSidecar` and `useYellowSidecar`. Remove their branches
only if the sidecar path is proven unreachable; preserve native processing.
Do not delete a live implementation merely because its name suggests legacy code.

Suggested commit: `Remove proven unloaded module JavaScript`.

## 4. Remove Deprecated Functions With Zero Callers

In `public/modules/additiveGraph/additive-graph-math.js`, inspect deprecated
functions near the originally reported lines 857, 1042, 1055, 1379, 1576,
1603, 1765, and 2074, plus `additiveGraphApplyEffect` near 2384.

Trace the legacy/test sampler near 1386 before considering removal of
`additiveGraphFilterResponseGain`. Do not retain code solely for legacy
compatibility. If the sampler itself has no current callers, remove that
retired chain together. Preserve live functionality and current test coverage.

Other candidates:

- `mapNativeGraphPortId` in `node-live-audio-worklet-native-graph.js`.
- `nativeYellowGraphA1Only` in that file.
- `defaultIfZero` in `public/lib/math/soem-math.js`.
- `defaultIfNearZero` in that file.

Check exports, aliases, string-based dispatch, and global references as well
as ordinary function calls. Remove only proven unused definitions.

Suggested commit: `Remove unused deprecated helpers`.

## 5. Consolidate Identical Sample-Rate Fallbacks

In `native_modules/graph_engine/graph_engine.cpp`, inventory copies of:

```cpp
sampleRate < 1.0f ? 44100.0 : (double)sampleRate
```

The reported count is approximately 156; verify rather than assume it.
Account for `g.sampleRate` and `g->sampleRate` spellings. Add one inline
`engine_sr(g)` helper, placed after the necessary type definition:

```cpp
// SAFETY: host sample rate not yet set
```

Preserve the exact comparison, fallback, conversion, and evaluation semantics.
Do not add finite checks, change float precision, or consolidate expressions
with different behavior. Reference callers and pointer callers must resolve
to the same helper without adding new audio behavior.

Before modifying the source, capture graph-engine checker counts and preserve
the baseline combined WASM for the null test. Run:

```powershell
node scripts/check_param_clamps.mjs --changed
```

Run that command before every engine C++ commit. Existing warnings must be
reported, not concealed by labeling parameter substitutions as safety.

Build `graph_engine.wasm` and `soemdsp_combined.wasm` from a clean, committed
source checkout in a git worktree under `$env:TEMP`, never in the main tree.
If a temporary source commit is needed before building, run the checker before
it too; amend only this item's own latest commit with its rebuilt artifacts.

Null test: run one deterministic simple patch against baseline and rebuilt
combined WASM with identical sample rate, parameters, input, seed, block size,
and initial state. Compare actual output samples bit-for-bit, including signed
zero. Check both runs produce non-silent, finite output so an empty schedule
cannot yield a meaningless pass. Do not normalize or tolerate a difference.
If any output differs, stop and investigate; do not call the change audio-neutral.

Suggested commit: `Centralize identical graph sample-rate fallback`.

## 6. Annotate Legitimate Guards

Comments only in `graph_engine.cpp`; do not change executable code.

Mark proven NaN-to-zero and index/buffer guards with:

```cpp
// SAFETY: <specific reason>
```

Examples include `if (!(m == m)) m = 0;`, `(v == v) ? v : 0.0`, and validated
port, slot, and LUT bounds checks. Inspect each guard's purpose individually.
Keep the marker where the checker recognizes it: on the guarded line or
directly above it.

Do not tag NaN guards that substitute a nonzero value, such as `m = 0.5`.
List each such fallback, its line, and replacement value in the report.
Do not legitimize ordinary parameter restrictions through comments.

Run the changed-file checker before committing and report the engine-file
count before and after annotation. Verify that only comments changed.

Suggested commit: `Document genuine graph math and index safety guards`.

## 7. Exclude Uncompiled Original Sources From The Checker

Update `scripts/check_param_clamps.mjs` to skip
`native_modules/**/originalcode/**`, except compiled
`FlowerChildFilterCore.h`. Confirm the current CMake reference reported at
`CMakeLists.txt:44-46` and identify its exact path before writing the exception.

Do not blindly prune an entire `originalcode` directory before traversal can
reach the exception. Add a focused fixture check proving ignored original
sources are excluded while the compiled header is still scanned.

Suggested commit: `Exclude archived sources while retaining compiled filter checks`.

## 8. Remove Only Merged, Clean Temporary Worktrees

Inspect `git worktree list --porcelain`, resolved absolute paths, status,
and HEAD ancestry. Candidates under `$env:TEMP`:

- `hs-f0-build`, `hs-f0-build2`, `hs-f0-build3`.
- `sa-merge-build`.
- `sync-la-wt`, `sync-la-wt2`.
- `strange-attractor-wt`.

For each, require HEAD to be an ancestor of current `master`, require a clean
worktree, then use `git worktree remove` without `--force`.
Skip and report dirty, unmerged, missing, or ambiguous candidates. Do not
manually delete directories as a workaround.

Never touch the euclidean-sequencer or stft worktrees, which hold unmerged work.

## 9. Delete Named Merged Branches Only

Use `git branch -d`, lowercase `d`, for:

- `sandy-nconv`.
- `sandy-vfltdef`.
- `bugfix/text-keyboard`.
- `codex/consolidate-release-links`.
- `codex/convolution-resonator`.
- `codex/hypersaw-grouped-controls`.
- `preset-explorer`.
- `spectral-exciter`.

Confirm each is merged into current `master`. Skip checked-out or unmerged
branches and report why. Keep every `backup*` branch. Do not use `-D`.

## 10. Garbage Collection

Last, run `git gc` once. Do not add aggressive or immediate-prune flags.
Do not run it while another agent is performing a conflicting git operation.

## Completion Report

Report:

- Each item: commit SHA and one-line summary, or operation outcome for 8-10.
- Every skipped candidate and the reference, dirty state, or other reason.
- Graph-engine checker count before and after; distinguish existing warnings
  from new warnings and from runs that scanned no source files.
- Step 5 null-test result, baseline/rebuilt revisions, and simple patch used.
- Every nonzero NaN fallback found in step 6.
- Focused test results, elapsed time, remaining work, and final repo status.

Do not claim the ten items are complete if the 15-minute limit ends the run early.
