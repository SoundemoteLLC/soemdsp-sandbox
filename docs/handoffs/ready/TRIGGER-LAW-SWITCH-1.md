# TRIGGER-LAW-SWITCH-1: Command Center sync/reset trigger law

**Status (2026-12-02): built, local commits, not pushed.** Argi's final answers (t75u) are in §10. What was built is in §12. Sections 1-9 are the plan as written; where an answer changed the plan (the rename, §3), the text below says so.


Status: plan, not built. Decisions from Argi, 2026-12-02 (t74u): a Command Center switch with three modes, Unipolar, Rising only and Bipolar. Written by Badger from a read of the current `master` tree, MasterBot's uncommitted edit of `library/include/soemdsp/trigger/trigger.h`, `docs/TRIGGER_RISING_ONLY_PLAN.md`, `docs/GATES_TRIGGERS.md` (dirty copy already describes rising only as the one law), `scripts/test_unipolar_trigger.mjs`, Command Center chrome in `public/index.html` (`#nodeSceneWindowControls`), and the patch-audio path through `normalizeNodeGraphPatchAudio`, the worklet (`setDelayCompensation` / `soemdsp_graph_set_delay_compensation`) and JS `absHit` in `public/node-graph-stdlib/node-graph-shared-dsp-helpers.js`. No code was changed. Do not edit `trigger.h` while MasterBot has an uncommitted edit there. Do not touch the REAPER plugin (`soemdsp-sandbox-audioplugin`).

Related: `docs/GATES_TRIGGERS.md`, `docs/TRIGGER_RISING_ONLY_PLAN.md`, `docs/SYNC_RESET_SUBSAMPLE_PLAN.md`, APP_POLICY §1 and §26.

## 1. What it is

One Command Center control picks the app-wide trigger law used by every Trigger, Clock, Retrigger, Advance, Latch, Clear and Reset input. The detector stays the one shared helper (`unipolar_trigger_hit` / `unipolar_trigger_velocity` / `unipolar_trigger_height` in `trigger.h`). The switch chooses which law that helper runs. There is still no per-module threshold, hysteresis or edge rule. Held Gate (`gate_on`, `x > 0`) does not change in any mode.

0..1 gates, clocks and triggers behave the same in all three modes: every hit is a positive-side rise. The modes only disagree when the signal goes negative or crosses zero downward.

## 2. The three modes

### 2.1 Unipolar (mode 1, default) — committed law, 4394d58f / 7f353428

The law on `master` today (HEAD `trigger.h`, not MasterBot's dirty buffer).

- Hit when `|x| > |p|`, or an upward zero crossing `p <= 0 && x > 0`.
- Velocity is `|x| - |p|`, or `x` on the upward crossing.
- Height is `sign(x) * velocity`, clamped to -1..1. A negative height resets phase the long way around (`partial_reset_phase` / `partial_reset_delta` already implement this).

### 2.2 Rising only (mode 2) — MasterBot's pending edit

The law in `docs/TRIGGER_RISING_ONLY_PLAN.md` and in MasterBot's uncommitted `trigger.h`. Equivalent: take the positive part `u = max(x, 0)`; hit when `u` rises, velocity is the rise of `u`.

- Hit on an upward zero crossing `p <= 0 && x > 0`, or `p > 0 && x > p`.
- Velocity is `x - p`, or `x` on the upward crossing.
- Height is velocity, clamped to 0..1. No sign flip. There are no negative resets, so a falling or downward move never nudges phase the long way around.

This is the law that stops antialiased bipolar squares from firing jittery negative hits on their falling BLEP (`+1 -> 0.3 -> -0.9 -> -1`). See TRIGGER_RISING_ONLY_PLAN "What it fixes".

### 2.3 Bipolar (mode 3) — confirmed by Argi (t75u)

A mirror of Rising only for both polarities. Definition (as built):

- Positive-side rise, including an upward zero crossing, fires with a positive height (same hits and heights as Rising only on that side).
- Negative-side fall, moving further below zero, including a downward zero crossing `p >= 0 && x < 0`, fires with a negative height.
- A negative height resets the long way around, same as Unipolar.

In symbols (`x` = this sample, `p` = previous):

- `crossUp = p <= 0 && x > 0`
- `crossDown = p >= 0 && x < 0`
- `posRise = p > 0 && x > p`
- `negFall = p < 0 && x < p`
- Hit when any of those is true.
- Velocity is `x` on either zero crossing, otherwise `x - p` (positive on a pos rise, negative on a neg fall).
- Height is that velocity, clamped to -1..1.

Rising toward zero from below (`-0.2 -> -0.1`) does not fire, just as a positive fall (`0.5 -> 0.2`) does not fire.

### 2.4 Worked examples (height of the hit, or no hit)

| Example | Unipolar | Rising only | Bipolar |
|---|---|---|---|
| `0.1 -> 0.2` | hit **+0.1** | hit **+0.1** | hit **+0.1** |
| `-0.1 -> -0.2` | hit **-0.1** (long-way reset) | **no hit** | hit **-0.1** (long-way reset) |
| `-0.2 -> 0.5` | hit **+0.5** (crossing) | hit **+0.5** | hit **+0.5** |
| `0.5 -> -0.5` | **no hit** (`\|x\| == \|p\|`, not an upward cross) | **no hit** | hit **-0.5** (downward cross) |
| bipolar square `-1 -> +1` | hit **+1** | hit **+1** | hit **+1** |
| bipolar square `+1 -> -1` | **no hit** | **no hit** | hit **-1** |
| `0 -> 1` | hit **+1** | hit **+1** | hit **+1** |
| `0 -> -1` | hit **-1** (long-way hard reset) | **no hit** | hit **-1** (long-way hard reset) |
| `0.5 -> 0.2` | no hit | no hit | no hit |
| `-0.2 -> -0.1` | no hit | no hit | no hit |
| `-1 -> -0.5` | no hit | no hit | no hit |
| BLEP falling step `0.3 -> -0.9` | hit **-0.6** | **no hit** | hit **-0.9** |
| BLEP falling step `-0.9 -> -1` | hit **-0.1** | **no hit** | hit **-0.1** |

A naive bipolar square therefore fires once per cycle in Unipolar and Rising only (the upward edge at +1), and twice per cycle in Bipolar (upward +1, downward -1). Unipolar and Bipolar also disagree on a jump that keeps the same absolute value but flips sign (`0.5 -> -0.5`), and on the height of a downward crossing (`0.3 -> -0.9` is -0.6 vs -0.9).

Bipolar would bring back falling-edge hits on antialiased -1..1 squares, including the long-way nudges Rising only was written to remove. That is the tradeoff. Argi should hear it before this mode is settled.

## 3. How the mode reaches every native engine (cheaply)

Live audio already runs in `graph_engine` (combined wasm). The worklet does not call per-module trigger helpers itself. Closest existing pattern: Delay compensation. Command Center writes `patch.audio.delayCompensation`, the host posts `{ type: "setDelayCompensation", on }` (and also sends the flag on `setConnections` / `setPlan`), the worklet calls `native.soemdsp_graph_set_delay_compensation(handle, ...)`, and `graph_engine` stores it on the `Circuit`.

Do the same for the trigger law, with one extra step so every inlined `unipolar_trigger_hit` can read it without walking the `Circuit` on each sample:

1. One key, applied once: a worklet message `setTriggerLaw` plus the same field on the plan / connections payload, then `soemdsp_graph_set_trigger_law(handle, mode)`.
2. The graph setter writes the mode on the `Circuit` and immediately publishes it to a translation-unit slot that `unipolar_trigger_hit` reads (an `inline` slot in `trigger.h`, or an `extern` defined in a tiny shared `.cpp` if a single storage symbol is cleaner). Publishing at the setter is enough; also publishing once at the start of each process block is fine and still one read per block, not per sample.
3. Inside `unipolar_trigger_hit` (and height), a switch on that slot selects Unipolar, Rising only or Bipolar. The mode is constant for a whole session or until the user clicks, so the branch is extremely well predicted. That is the only added per-sample cost: one well-predicted branch on top of the compares the law already does. Do not pass the mode in as a per-sample or per-module parameter.
4. Do not template the whole graph (or every `process_*`) on the mode. That would triple code size for no real win over a predicted branch.

**Superseded by Argi's answer 3:** the shared API is renamed to `dynamic_trigger_hit` / `dynamic_trigger_velocity` / `dynamic_trigger_height` (C++) and `nodeGraphDynamicTriggerHit` (JS), every caller updated, no aliases (these are code names, not saved data, so APP_POLICY §1 needs no migrator). The one detector is `dynamic_trigger_hit`. No second detector, no `gate_hit` revival.

`partial_reset_phase` / `partial_reset_delta` must keep their `h < 0` long-way branch. Unipolar and Bipolar need it. TRIGGER_RISING_ONLY_PLAN's suggestion to delete that branch applies only if Rising only were the sole law; it is not, once this switch exists.

Standalone module wasms (used by `scripts/test_unipolar_trigger.mjs`, which today loads `trigger_counter`, `delayed_trigger` and `sample_hold` directly) each get their own copy of a header slot. Those three modules export a small `soemdsp_trigger_set_law` (or the test moves onto graph_engine and uses the one graph setter). Live audio does not need an export on every module wasm: those engines run inside `graph_engine`.

Do not touch the REAPER plugin. A `trigger.h` change still requires the full `scripts/build_native_modules.ps1` (all module wasm + combined + graph engine) and a cache-bust of the JS files touched, same as any other law change in this header.

## 4. JS mirrors

The rising-only plan found one JS copy of the law: the Trigger Divider path in `public/node-graph-stdlib/node-graph-shared-dsp-helpers.js` (`absHit` on HEAD; MasterBot's dirty buffer inlines a `risingHit`). That helper must follow the same three-mode slot the host and the worklet already hold (a single `nodeGraphTriggerLaw`, set on boot, on patch load and when the Command Center control changes). Do not leave a second inlined law in that file.

`public/lib/visual/scope-sync.js` already uses an upward zero crossing for display sync. Recommended: leave it as a display trigger, not a musical Reset, so it does not follow the law. Flagged in §10.

`nodeGraphGateOn` (`x > 0`) stays as it is in every mode.

## 5. Default, storage and APP_POLICY §1

Default mode: **Unipolar**, because it is the committed law (4394d58f). Missing or unknown values load as Unipolar.

**Recommended storage (flag for Argi, §10):** per-patch, one new field `patch.audio.triggerLaw`, values `"unipolar" | "risingOnly" | "bipolar"` only. This matches Delay compensation (`patch.audio.delayCompensation`): the law changes the sound of the patch (which edges fire, whether a Reset can go the long way), so a shared patch should play the same way on another machine. `normalizeNodeGraphPatchAudio` default the field to `"unipolar"` when it is absent. New patches also start Unipolar.

One key, one set of strings. Do not also accept `triggerMode`, a number, or a second spelling on load (APP_POLICY §1: no load-time aliases, no fallback readers). Mapping those strings to a native enum happens only in the worklet / graph setter, not as a patch-load alias. An unknown string is treated as absent and becomes Unipolar (fail soft to the default, not a hidden remap of an old name).

The alternative is app-wide (localStorage, like the Memory budget). That would make the instrument feel like one action everywhere, but a patch built around Unipolar negative hits would then depend on whoever last touched the switch. Per-patch avoids that. Argi should confirm.

## 6. Interaction with MasterBot's pending `trigger.h` change

MasterBot has an uncommitted edit that *replaces* Unipolar with Rising only in `trigger.h`, `GATES_TRIGGERS.md`, the JS helper and `scripts/test_unipolar_trigger.mjs`, plus a full native rebuild in progress. This plan must not touch `trigger.h` until that work is out of the way.

Recommendation:

- Her Rising only implementation becomes **mode 2**, not a replacement of the committed Unipolar law.
- She lands or folds that work first (or retargets the commit to add Rising only beside Unipolar instead of overwriting it). The switch work then adds the mode slot, Unipolar as mode 1, Bipolar as mode 3, and the Command Center plumbing.
- If her commit lands as a replacement, the switch work must restore Unipolar as mode 1 before adding the others.
- Keep the long-way branch in `partial_reset_phase`. Do not delete it as TRIG-RISE-1 suggested.
- Do not let her rewrite of `test_unipolar_trigger.mjs` drop the Unipolar cases. The extended test in §8 covers all three modes.

## 7. Where the UI control lives

Command Center, in the existing window-controls cluster `#nodeSceneWindowControls` in `public/index.html`, on the same block as Global smoothing, Memory budget and **PDC**. A plain HTML segmented control (or a three-state button in the PDC style) labelled **Unipolar**, **Rising only** and **Bipolar**. No WebGL (APP_POLICY §26). If `perform.html` still mirrors this Command Center chrome, the same control goes there, in sync.

Changing the control writes `patch.audio.triggerLaw`, updates the JS slot, and posts `setTriggerLaw` so the running graph flips without a setPlan. It should be audible immediately.

## 8. Tests

Extend `scripts/test_unipolar_trigger.mjs` so it can select each mode (via `soemdsp_trigger_set_law` on the standalone wasms it already loads, or via the graph setter if the test moves to `graph_engine`). Keep the current 0..1 cases, and add the table in §2.4 for all three modes: hits, heights, and the long-way vs no-reset cases (`0 -> -1`, `-0.1 -> -0.2`, a bipolar square's falling edge). 0..1 gates must be bit-identical across modes.

Test only this helper and the modules the script already touches (Trigger Counter, Delayed Trigger, Sample & Hold Clock). If oscillator Reset height is covered, add only the signed-height / long-way checks already used in `test_sinc_cycle.mjs` / `test_additive_cycle.mjs` style cases, and only if those files are being updated for the law. No full-patch or all-module sweeps. No Playwright. Argi does his own listening, especially Bipolar vs Rising only on an antialiased -1..1 square into Reset.

## 9. CPU (unmeasured)

Unmeasured. The added cost is one well-predicted branch inside `unipolar_trigger_hit`, with the mode constant for a block or a session. Expect no audible or measurable difference against a single hard-coded law, including on a busy patch with many trigger inputs. A rough, unmeasured order of magnitude only: well under 0.01 ms per block at 48 kHz. After it runs, the implementer may spot-check one heavy trigger patch on ArchIV and paste the number here. Do not template the graph to chase this.

## 10. Argi's answers (2026-12-02, t75u)

1. **Bipolar law:** yes, as in §2.3–2.4 (twice per cycle on a bipolar square, `0.5 -> -0.5` hits, BLEP falling edges fire again).
2. **Storage:** per patch, like PDC: `patch.audio.triggerLaw` = `"unipolar"` | `"risingOnly"` | `"bipolar"`. Missing means Unipolar.
3. **Names:** not `unipolar_trigger_*` (wrong with three modes). Renamed to `dynamic_trigger_*`, no aliases.
4. **Scope Sync / Reset:** keeps the plain upward zero crossing; it does not follow the law.
5. **New patches:** always Unipolar. The last choice is not remembered (app continuity: settings belong to the patch).
6. **Builder:** Badger's call. MasterBot landed Rising only as mode 2 (`5a48c20e`); Badger built the switch, the rename and Bipolar on top.

## 11. Builder, commits and docs when it is built

Do not start until Argi signs off on this plan (especially Bipolar and storage) and MasterBot's `trigger.h` work is landed or folded as mode 2.

When built: update `docs/GATES_TRIGGERS.md` so the detector section describes the three modes and points at the Command Center switch (it must not keep saying rising only is the one law). Leave `docs/TRIGGER_RISING_ONLY_PLAN.md` as the write-up of mode 2, and note that it is no longer a replacement of Unipolar.

Commit only touched files, staged by path (`git add -- <path>`, then `git commit -m "..." -- <path>`). Wait and retry if `index.lock` is busy. No stash, reset, force, branch switch or amend. **No push until Argi says push.** Do not edit `patches/bugs/`. No REAPER.

## 12. As built (2026-12-02)

- **Detector** (`library/include/soemdsp/trigger/trigger.h`): `enum class TriggerLaw { Unipolar = 1, RisingOnly = 2, Bipolar = 3, Absolute = 4 }`; one law slot `dynamic_trigger_law_mode` (a C++17 `inline` variable, so the combined wasm has one copy for graph_engine and every module object); `set_dynamic_trigger_law(mode)` (anything but 2 / 3 / 4 is Unipolar) and `dynamic_trigger_law()`; `dynamic_trigger_hit(now, &prev)` switches on the slot (one well-predicted branch); `dynamic_trigger_velocity()` is always >= 0; `dynamic_trigger_height(now)` is `sign(now) * velocity`, -1..1, except under Absolute, where `dynamic_trigger_absolute()` returns `|velocity|` (0..1 SAFETY clamp; a reset always takes the short way). Rising only only hits with now > 0, so it stays 0..1. `rising_only_trigger_hit` / `_height` were folded in and removed. `partial_reset_phase` / `partial_reset_delta` keep the long-way branch (Unipolar and Bipolar use it; Absolute never produces a negative height). Weak wasm exports `soemdsp_trigger_set_law(mode)` / `soemdsp_trigger_law()` in every module wasm that includes the header.
- **graph_engine:** `Circuit::triggerLaw` (default 1), `soemdsp_graph_set_trigger_law(handle, mode)` / `soemdsp_graph_trigger_law(handle)`, published to the slot by the setter and once at the start of `soemdsp_graph_process_block`. Version 383.
- **Host / worklet:** `normalizeNodeGraphPatchAudio` adds `triggerLaw` (only the four strings `"unipolar"` | `"risingOnly"` | `"bipolar"` | `"absolute"`; anything else is `"unipolar"`). setPlan / setConnections carry `triggerLaw`; the switch posts `{ type: "setTriggerLaw", law }`; the worklet calls `soemdsp_graph_set_trigger_law` (also after a graph clear, beside PDC). `globalThis.nodeGraphTriggerLaw` (1 / 2 / 3 / 4) feeds the JS twin `nodeGraphDynamicTriggerHit` (`node-graph-shared-dsp-helpers.js`; replaces `absHit` and `nodeGraphRisingOnlyTriggerHit`). Cache-bust `-triglaw2`.
- **Control:** Command Center, `#nodeSceneTriggerLawControl` right under PDC in `public/index.html` and `public/perform.html`: label **Trig**, four PDC-style buttons **Uni** / **Rise** / **Bi** / **Abs** (tooltips and aria labels say Unipolar, Rising only, Bipolar, Absolute). A click writes `patch.audio.triggerLaw`, marks the patch edited (`setNodeGraphPatchDirtyState("edited")`) and flips the running engine without a new plan.
- **Tests:** `scripts/test_trigger_laws.mjs` (+ `test_trigger_laws.cpp`) covers all four laws (including Absolute: same hits as Unipolar, heights always >= 0, and a -1..1 square into Reset taking the short way), 0..1 identical under every law, the antialiased square, the JS twin, Trigger Counter / Delayed Trigger / Sample & Hold / Surge Sync per law, and the combined wasm (graph setter reaches a module object).
- **Docs:** `docs/GATES_TRIGGERS.md` §3 describes the four laws and the switch; `TRIGGER_RISING_ONLY_PLAN.md` notes it is mode 2; the other docs use the new names.
- **Open:** Argi's listening (Bipolar vs Rising only vs Absolute on an antialiased -1..1 square into Reset); a look at the Trig row layout with four buttons; CPU not measured.
