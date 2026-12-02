# Plan: Rising-only trigger law (TRIG-RISE-1)

> **Status (2026-12-02):** built as **mode 2 (Rising only)** of the per-patch trigger law switch, not as a replacement of Unipolar (TRIGGER-LAW-SWITCH-1, `docs/GATES_TRIGGERS.md` §3). The detector is now `dynamic_trigger_hit` / `dynamic_trigger_height` (the `unipolar_trigger_*` names below are the names at the time of writing); the JS `absHit` became `nodeGraphDynamicTriggerHit`; the tests are `scripts/test_trigger_laws.mjs`. The long-way branch of `partial_reset_phase` stays (Unipolar and Bipolar use it).

**Audience:** whoever implements it in soemdsp-sandbox.
**Status:** plan only. Argi approved changing the app-wide law in `trigger.h` (2026-12-02, t1360u / t1361u). This document is the §19 proposal: implement only after Argi signs off on this plan.
**Related:** [GATES_TRIGGERS.md](./GATES_TRIGGERS.md), [SYNC_RESET_SUBSAMPLE_PLAN.md](./SYNC_RESET_SUBSAMPLE_PLAN.md), [APP_POLICY.md](./APP_POLICY.md) §19.

## Hard constraint (Argi, t1361u)

**Keep the unipolar trigger law of 4394d58f / 7f353428: every rising increment still fires, with strength in proportion to the rise. The ONLY change is that falling or downward movement never fires.**

- No threshold, hysteresis, deadband, minimum height, squaring or "full hit on any change" is added.
- Rises keep exactly the heights they have today: `0.1 -> 0.2` still hits with 0.1, `-0.2 -> 0.5` still hits with 0.5.
- No hit ever has a negative height, so no trigger ever causes a backward (long-way) reset.
- This applies to every trigger input: Reset / sync, Trigger, Clock, Retrigger, Advance, Latch, Clear, Recapture, Freeze rises, envelopes, Sample & Hold, dividers, sequencers. Held Gate (`gate_on`, x > 0) does not change.

## Current law vs new law

`x` = this sample, `p` = previous sample.

| | Current (`unipolar_trigger_hit`) | New |
|---|---|---|
| Hit | `\|x\| > \|p\|`, or upward zero crossing `p <= 0 < x` | upward zero crossing `p <= 0 < x`, or `p > 0` and `x > p` |
| Velocity | `\|x\| - \|p\|`; `x` on a crossing | `x - p`; `x` on a crossing (same values) |
| Height (`unipolar_trigger_height`) | `sign(x) * velocity`, clamped to -1..1 | velocity, clamped to 0..1 |

Equivalent statement of the new law: take the positive part `u = max(x, 0)`. It hits when `u` rises, and the velocity is the rise of `u`.

| Example | Current | New |
|---|---|---|
| `0.1 -> 0.2` | hit 0.1 | hit 0.1 (same) |
| `-0.2 -> 0.5` | hit 0.5 | hit 0.5 (same) |
| `-1 -> +1` (bipolar square) | hit 1 | hit 1 (same) |
| `0.5 -> 0.2` | no hit | no hit (same) |
| `-0.1 -> -0.2` | hit, height **-0.1** (long-way reset) | **no hit** |
| `0 -> -1` | hit, height **-1** (long-way hard reset on oscillators) | **no hit** (matches GATES_TRIGGERS: negative is rest) |
| `0.3 -> -0.9` | hit, height **-0.6** | **no hit** |
| `-1 -> -0.5` | no hit | no hit (rising while negative stays at rest) |

Every hit that disappears is one where the signal moved down. No new hits appear. Rejected alternative: "fire whenever `x > p`", which would add new hits while the signal rises below zero (`-1 -> -0.5`). That is more than "the only change", so it is not in this plan.

## What it fixes: the bipolar antialiased square

Today a PolyBLEP square at -1..1 with Antialiasing On drives Reset badly: about **-3 dB** of the follower's energy sits between the driver's harmonics (44.1 kHz, driver period 10.3 samples, follower 2.37x). See SYNC_RESET_SUBSAMPLE_PLAN "Implementation status".

Cause: the BLEP spreads the falling edge over two samples, for example `+1 -> 0.3 -> -0.9 -> -1`. Under the current law the `0.3 -> -0.9` and `-0.9 -> -1` steps fire negative hits. Their total size is `(1-a)^2` or `a^2`, where `a` is where the edge fell between samples, so every cycle gets a different long-way nudge. That is jitter. A naive square fires nothing on its falling edge, which is why it sounded "cleaner" than the antialiased one.

Under the new law the falling edge fires nothing. The rising edge still arrives as a proportional split (`1-a^2`, then `a^2`), which PolyBLEP's edge composition (0a8ed640) adds up to one reset. A JS model of the follower, checked against the wasm to within about 0.3 dB, predicts this for a sine follower (energy between driver harmonics):

| Driver -1..1, Antialiasing On | Today | New law | New law + crossing interpolation (stage 2) |
|---|---|---|---|
| 10.3-sample period | -2.6 dB | -17.5 dB | to measure |
| 4411 Hz | -2.9 dB | -16.8 dB | to measure |
| 1234.5 Hz | -3.7 dB | -26.7 dB | to measure |

A 0..1 antialiased driver reaches -29.7 / -24.0 / -36.2 dB today. The remaining gap is the upward crossing's share being placed by height weight, not at the actual crossing; stage 2 targets it.

## Sub-sample position for Sync / Reset

Strengths stay proportional (hard constraint). Only *where in time* a Reset lands may use interpolation:

1. **Stage 1 (the law):** rising-only hits. PolyBLEP's existing edge composition gives sub-sample timing from the proportional split.
2. **Stage 2 (crossing interpolation, Reset only):** when a hit is an upward zero crossing (`p <= 0 < x`), its crossing fraction is `frac = -p / (x - p)` (SYNC_RESET_SUBSAMPLE_PLAN step 5, threshold 0). The follower places that hit's share of the reset at `frac` inside the sample, not at the sample start, and its BLEP at the same position. The strength stays `x`. Later hits of the same edge compose as now. Keep stage 2 only if the spectrum test shows it beats stage 1.
3. Other oscillators (Sinc, Additive, DSF, Spectral Osc, ...) get the same edge composition through a shared helper in `trigger.h` (a separate §19 item, already listed as open in SYNC_RESET_SUBSAMPLE_PLAN).

## Code changes (when approved)

- `library/include/soemdsp/trigger/trigger.h`:
  - `unipolar_trigger_hit`: `hit = crossUp || (p > 0 && x > p)`; velocity `crossUp ? x : x - p`.
  - `unipolar_trigger_height`: velocity clamped to 0..1, with no sign flip.
  - Update the comment block and examples.
  - `partial_reset_phase` / `partial_reset_delta` keep their `h < 0` branch only if a non-trigger caller still needs it. The grep found none; per APP_POLICY "delete over compatibility", the implementer removes the long-way branch and its callers' comments unless Argi says to keep it.
- `public/node-graph-stdlib/node-graph-shared-dsp-helpers.js` `absHit` (JS trigger divider path): same law. It is the only JS copy of the law found. `public/lib/visual/scope-sync.js` already uses an upward zero crossing and does not change.
- `process_polyblep`: the `h > 0` checks in the edge composition become always true. Simplify them, don't add aliases.
- Docs: GATES_TRIGGERS.md (law, examples, §7 oscillator note); comments in `node-graph-module-definitions.js` that say "height h (-1..1) ... h<0 the long way" (lines near 1038, 1183, 3268, 3391, 3520, 22079, 26342) become "height h (0..1)". Also SYNC_RESET_SUBSAMPLE_PLAN status.
- Rebuild: a `trigger.h` change reaches every user below, so this is the one case that needs the full `scripts/build_native_modules.ps1` (all module wasm + combined + graph engine). Bump the combined wasm `?v=` and the JS files touched.

## Affected modules and inputs

Everything below includes `trigger.h` (or `pluck_exciter.h`) and changes only for inputs fed by a signal that moves downward through or below zero. Inputs fed by 0..1 gates, clocks and triggers behave identically.

**Oscillator Reset / sync (height + partial reset; loses negative long-way resets):** basic_shape, dsf_oscillator, filter_morph_oscillator, hypersaw2, robin_oscillator, robin_sinusoid, sinc, sine_warp, sine_wavetable, softpop_oscillator, softpop2, softwave, spectral_osc, vibrato_generator, wow_and_flutter. graph_engine: process_polyblep, process_sinc, process_dsf_oscillator, process_additive_osc / process_additive_out, process_filter_morph_oscillator, process_hypersaw2, process_robin_oscillator, process_robin_sinusoid, process_robin_supersaw, process_softwave_osc, process_spectral_osc, process_vibrato_generator, process_wow_and_flutter, process_ellipsoid_osc, softpop_reset_edge, sin_cos_pair_advance.

**Velocity triggers (envelopes, drums, exciters; lose hits on downward swings):** attack_decay, electro_clap, electro_kick, electro_snare, electro_tom, ellipsoid_decay, exp_adsr, exponential_mix, exponential_skew, formant_filter (plosive), hyperbolic_decay, linear_envelope, modal_snare, power_decay, pulse_train, resonant_envelope, robin_leaky_envelope, robin_sinepulse, sample_player, and `pluck_exciter.h` users comb_pluck and mode_resonator.

**Fire-only triggers (clocks, S&H, dividers, sequencers, chaos, effect Resets):** arp, audio_player, binary_clock, blit_trigger, chord_memory, chord_sequencer, chua_attractor, clock, curve_attack_release, degree_phrase, degree_turing, delayed_trigger, electro_hat, fbm_field, flanger, formula_noise, gravity_walker, hyperpluck, linear_attack_release, logistic_map, lorenz_attractor, lut_cell, phaser, phosphillator, ping_envelope, pluck_envelope_fb, pulse_explosion, pump_curve, random_clock, ray_bouncer, robin_sinepulse_allpass, robin_supersaw, sabrina_reverb, sample_hold, surge_oscillator, trigger_counter, trigger_divider, turing_machine, vactrol_envelope, wavetable_adsr, spectral_freeze (`freeze_engine.h`: Freeze / Recapture rises). graph_engine: process_archimedes, process_blit, process_chaosfly, process_chorus, process_divider_sequencer (`divider_sequencer.h`), process_electro_kick, process_ellipsoid, process_ensemble, process_euclidean_sequencer, process_formant_filter, process_fractal_brownian_noise, process_hyperpluck, process_snowflake, process_step_register, process_sturmian_grid, process_theremin, process_transport, process_trigger_divider, process_vactrol, rising_reset, and the clock divider.

The categories are grouped from the grep; the implementer confirms each file while editing comments. No module code needs a behavior edit beyond PolyBLEP's simplification: the change is in the shared helper.

## Patches and behaviors that rely on falling-edge or negative hits

A scan of all 147 patch files for cables into trigger-class ports found these with sources that can go negative (check by ear after the change):

- `demo_patches/sawtooth_into_resonant_envelope.json`: DSF Oscillator Out -> Resonant Envelope Trigger. Today it fires on every growing swing in both directions; afterwards it fires only on rising positive movement, so roughly half the excitations and a different rhythm and level.
- `demo_patches/kick_and_snare.json`: Modal Snare "Snare L" and Robin Sinepulse "Kick" (audio) -> Resonant Envelope Trigger. Same effect.
- `demo_patches/little_t.json`: Waterfall Thru -> Modal Snare / Robin Sinepulse Trigger (depends on what passes through).
- `demo_patches/analogdream.json`: Named Portal Out -> Gravity Walker Clock, Ping Envelope Trigger, Vibrato Gate (depends on the portal's signal).
- `demo_patches/analoghorror.json`: Comparator Change -> Wavetable ADSR Gate (unchanged if Change is 0..1).
- `livedemos/superlove.json`: `t.0` -> Ping Envelope Trigger (check its range).
- Every other cable found comes from Clock, Keyboard, Transport, Sequencer, Divider, Euclidean, Sturmian, Momentary Button, Arp, Pitch Mutator or Pulse Train gate/trigger outs, which are 0..1. Those patches are unchanged.

Behaviors that go away by design:

- A Reset height below 0 ("long way") can no longer happen from a cable. That covers a `0 -> -1` Reset hard-resetting the long way, and a falling bipolar edge nudging the phase backward.
- Bipolar audio or LFO into an envelope / drum Trigger fires on rising positive movement only, at the same strengths as today's rising hits.
- **Smooth bipolar drivers sync more weakly.** A DSF at defaults driving PolyBLEP Reset got much of its pull from negative hits. The model gives about -0.6 to -4.8 dB between harmonics afterwards, against -4.9 / -23.3 dB today, so it sounds closer to free-running. That is the expected result of removing half the hits. Argi should hear it before signing off.

## Test plan (only what changes, run once, 15-minute box)

Headless node runs on the rebuilt combined wasm, with the pre-change combined as baseline (copy it to `%TEMP%` first):

1. `scripts/test_unipolar_trigger.mjs`: rewrite the table to the new examples above (rises keep their exact heights; downward moves never hit; heights never negative).
2. `scripts/test_polyblep_sync_subsample.mjs`: add a check that the antialiased -1..1 driver improves by more than 10 dB at the non-integer periods. The 0..1 driver numbers must stay within 0.5 dB, and 4410 Hz stays at about -91 dB.
3. `scripts/test_sinc_cycle.mjs`, `scripts/test_additive_cycle.mjs`, `scripts/test_spectral_osc.mjs`: replace the long-way cases (h = -0.5, -1) with "a downward move does nothing"; keep the positive partial and hard cases bit-identical to baseline.
4. `scripts/test_graph_engine.mjs` comb pluck check: expect the new law.
5. Bit-identity spot check: one module per category (PolyBLEP Reset, Exp ADSR Trigger, Sample & Hold Clock, Clock Divider) fed only 0..1 gates renders bit-identical to baseline.
6. One listen-free render of `sawtooth_into_resonant_envelope.json` before/after: hit count drops, as predicted.

No full patch or module sweeps.

## Stages

1. Argi signs off on this plan (§19).
2. Change `trigger.h`, the JS `absHit` and the comments/docs; full native build; tests 1-6. One commit, local.
3. Stage 2 crossing interpolation in PolyBLEP, kept only if it measurably beats stage 1. Separate commit.
4. Shared edge composition helper for the other oscillators (separate §19 item).