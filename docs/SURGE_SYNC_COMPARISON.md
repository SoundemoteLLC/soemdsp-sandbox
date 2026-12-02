# Surge Oscillator sync vs sandbox Reset sync — comparison and plan

Status: research only (2026-12-02). No engine code, no shipped wasm touched. Untracked.
Related: [SYNC_RESET_SUBSAMPLE_PLAN.md](./SYNC_RESET_SUBSAMPLE_PLAN.md), [TRIGGER_RISING_ONLY_PLAN.md](./TRIGGER_RISING_ONLY_PLAN.md), `library/include/soemdsp/trigger/trigger.h`, `library/include/soemdsp/math/poly_blep.h`.

## 1. What "Surge Oscillator" actually is

`native_modules/surge_oscillator/surge_oscillator.cpp` is **not** Surge XT code (no BLIT, no windowed-sinc table, no oversampling). It is a sandbox PolyBLEP oscillator with:

- A **built-in sine driver**. With nothing in Sync, the reset fires on the sine's upward zero crossing.
- **Linear interpolation of that crossing**, `frac = -prev / (x - prev)`. A sine is nearly a straight line at 0, so the timing error is about 1e-5 samples at 220 Hz and 6e-4 samples at 1760 Hz.
- A **sub-sample phase restart**, `phase = (1 - frac) * inc`.
- A **post-only, fixed-height BLEP**. The saw reuses `-1 + 2p - polyBlep(p, inc)`, so the reset gets the after-the-jump half of a 2-point PolyBLEP sized for a full -2 jump. The real jump is `-2 * phaseBefore`, and the sample before the jump gets no correction.
- No BLAMP and no latency. The triangle is a leaky integrator of a BLEP square, clamped.
- An external Sync input that gives a **full reset on every `dynamic_trigger_hit`**, ignoring the height. A sine or ramp patched there fires on many samples in a row.

Real Surge XT (Classic) convolves sub-sample-placed discontinuities with a long windowed-sinc impulse table. That design is closer to the "16pt sinc" rows below. The in-app module does not do this.

## 2. Our Reset path (PolyBLEP follower; Basic Shape has none)

- `graph_engine.cpp` `process_polyblep`:
  - `dynamic_trigger_hit` (law: Unipolar, RisingOnly, Bipolar or Absolute) gives a height h, applied as `partial_reset_phase`.
  - Back-to-back positive hits (up to 4 samples) are composed into one reset that lands at the height-weighted centre.
  - The phase on the hit sample is the composed phase, with no explicit fraction.
- `polyblep.cpp` `soemdsp_polyblep_sample_reset_masked`: the hit sample outputs `0.5 * (wave(phaseBefore) + wave(phaseAfter))`. That is a one-sample box, not a placed BLEP. There is no BLAMP for slope jumps and no lookahead or latency.
- Timing comes only from how the **driver's own BLEP** splits its edge across two samples. Because the driver's PolyBLEP already starts one sample *before* the edge, the follower inherits a free "pre-edge" half. This is why the crude mean-of-two still reaches the 2-point kernel floor with a 0..1 antialiased square driver.
- Basic Shape (`basic_shape.cpp`): a naive waveform plus `partial_reset_phase` at the start of the sample. No BLEP and no fraction.

## 3. Measurements

Setup:
- Saw follower, 48 kHz, 65536-point Blackman-Harris FFT.
- Metric: energy **between harmonics of the driver** (±6 bins kept), in dB relative to the total. Lower is cleaner. This catches both aliasing and timing jitter.
- The JS models (box: `/workspace/surge-sync-compare/sim.mjs`, `run.mjs`, `run2.mjs`) were cross-checked against the **real wasm** on ArchIV (`%TEMP%\surge-sync-compare\wasmcheck.mjs`: `soemdsp_combined.wasm` plus `surge_oscillator.wasm`). The Surge and PolyBLEP-follower rows match the wasm to 0.1 dB.

| Path | 220×1.5 | 220×2.37 | 220×5.1 | 1760×1.5 | 1760×2.37 | 1760×5.1 |
|---|---|---|---|---|---|---|
| **Surge Oscillator** (internal sine), real wasm | −33.6 | −32.2 | −27.3 | −23.2 | −23.2 | −17.5 |
| **Ours**, PolyBLEP sq **0..1** driver (Rising only = Unipolar here), real wasm | **−37.6** | **−35.3** | **−31.2** | **−26.9** | **−23.9** | **−19.5** |
| Ours, PolyBLEP sq **−1..1** driver (Rising only), real wasm | −29.5 | −29.3 | −26.8 | −19.1 | −19.4 | −16.2 |
| Ours, naive sq 0..1 driver | −23.3 | −22.2 | −18.3 | −14.3 | −12.4 | −8.3 |
| Ours, sine driver (Rising only: smeared partial reset) | −1.9 | −31.2 | −22.7 | −4.2 | −21.3 | −18.8 |
| Ours, naive phasor 0..1 driver (Rising only: hits every sample) | 0.0 | 0.0 | 0.0 | −0.1 | −0.2 | −0.3 |
| **Half law**, current follower (no fraction used) | −23.3 | −22.2 | −18.3 | −14.3 | −12.4 | −8.3 |
| Half law, causal, post-only BLEP of height 2 (**= Surge Osc, bit-for-bit**) | −33.6 | −32.2 | −27.3 | −23.2 | −23.2 | −17.5 |
| Half law, causal, post-only BLEP, exact jump height | −32.4 | −33.3 | −31.6 | −21.5 | −22.2 | −18.8 |
| Half law + linear-interpolated time, phasor/ramp/sine driver, 2pt BLEP both sides (1-sample latency) | −37.5 | −35.7 | −31.7 | −27.7 | −24.3 | −19.0 |
| Half law + linear-interpolated time, PolyBLEP sq 0..1, 2pt | −36.3 | −32.2 | −29.3 | −24.8 | −22.7 | −17.9 |
| Half law + linear-interpolated time, PolyBLEP sq −1..1, 2pt | −34.7 | −32.6 | −28.0 | −25.6 | −21.8 | −16.9 |
| Half law, naive sq (no fraction exists) | −24.7 | −22.1 | −18.6 | −14.8 | −13.1 | −8.8 |
| Half law, phasor/ramp/sine, **4pt B-spline BLEP** (2-sample latency) | **−47.6** | **−45.9** | **−41.6** | **−37.6** | **−33.1** | **−27.8** |
| Half law, phasor/ramp/sine, **16pt Kaiser-sinc BLEP** (8-sample latency) | −50.9 | −50.0 | −45.4 | −42.2 | −35.1 | −37.3 |
| Exact (analytic) timing, 2pt PolyBLEP, exact jump | −37.5 | −35.7 | −31.7 | −27.7 | −24.3 | −19.0 |
| Exact timing, no BLEP | −21.4 | −19.5 | −15.7 | −12.4 | −10.2 | −6.4 |

Below 5 kHz, where aliasing is not masked (real wasm), at 220×2.37: Surge −43.4, ours 0..1 −52.6, ours −1..1 **−36.1**. At 1760×5.1: Surge −28.5, ours 0..1 −51.5, ours −1..1 −35.8.

Reset-time error against exact (RMS / max, in samples):

| Driver and estimate | Error |
|---|---|
| Sine, zero-crossing linear interpolation | 1e-5 / 1.3e-5 at 220 Hz; 6e-4 / 8e-4 at 1760 Hz |
| Phasor/ramp, half law, linear interpolation | ~1e-10 (exact, because the ramp is linear through 0.5) |
| PolyBLEP sq 0..1, half law | 0.052 / 0.073 (Hermite interpolation does not help: 0.059) |
| PolyBLEP sq −1..1, half law | 0.41 / 0.5 |
| Naive sq | 0.29 / 0.5 |

Sine follower ×2.37 (slope jump at the reset), exact timing:

| | 220 Hz | 1760 Hz |
|---|---|---|
| 2pt BLEP, no BLAMP | −49.2 | −34.5 |
| 2pt BLEP + BLAMP | −49.3 | −38.7 |
| 8pt sinc + BLAMP | −54.0 | −42.7 |
| Ours today | −44.1 | −35.0 |

Harmonic fidelity, 220×2.37, compared with the 16pt-sinc reference up to 12 kHz:

| Path | RMS deviation | Mean above 8 kHz |
|---|---|---|
| Surge Osc | 1.9 dB | −1.4 dB |
| Ours 0..1 | 1.0 dB | −1.3 dB |
| Exact 2pt | 0.8 dB | −1.3 dB |
| 4pt B-spline | 1.6 dB | −2.6 dB (it trades brightness for alias rejection) |

## 4. What dominates, honestly

1. **The driver, not the follower.**
   - With an antialiased **0..1** driver, our PolyBLEP follower is already **3–4 dB cleaner than Surge Oscillator**, and about 9 dB cleaner below 5 kHz.
   - With the default **−1..1** PolyBLEP square it is 4–6 dB *dirtier* overall and about 7 dB dirtier below 5 kHz. This is very likely what Argi hears.
   - A naive driver (Basic Shape, or Antialiasing Off) is about 10 dB worse. A sine or phasor driver under Rising only isn't hard sync at all: it gives a smeared partial reset or a reset on every sample.
   - Surge Oscillator sounds consistent because its internal driver is always a clean sine read at its zero crossing.
2. **After timing is right, kernel length is the limit.**
   - With exact analytic timing, the 2-point PolyBLEP floor is −37.5 dB at 220 Hz (−19 dB at 1760×5.1).
   - Surge Oscillator sits about 4 dB *above* that floor, because of its post-only, height-2 BLEP.
   - A 4-point kernel gains about 10 dB. A 16-point sinc gains about 13–15 dB.
3. **Timing error is small once a fraction exists.**
   - The PolyBLEP 0..1 square's built-in split is ~0.05 samples off, which costs 1–3 dB.
   - Linear-through-threshold drivers (ramp, sine, triangle) give essentially exact timing.
4. **BLAMP matters only for sine and triangle followers at high pitch:** about +4 dB at 1760 Hz, nothing at 220 Hz. Saw has no slope jump at a reset.

**Does built-in sync have an inherent advantage?** Not in principle. A driver that passes linearly through the threshold carries its exact crossing time in the signal (1e-10 samples here), so no side channel is needed. The real advantages of built-in sync are:
- it can never be fed a naive or bipolar driver;
- it knows the event one sample early, so it can apply both halves of the BLEP with zero latency.

Without a hidden channel we need 1 sample of latency for a two-sided 2pt BLEP, or we accept the post-only version, which costs about 3–5 dB (that is the Surge Oscillator's own design). A naive square driver can never be fixed; its fraction is gone.

## 5. Argi's `dynamic_trigger_half` proposal

How it works: it fires on an upward crossing of 0.5, re-arms below 0.5, and always gives a full reset.

What it gets right:
- Exactly one hit per driver cycle for **any** driver shape (sine, ramp, phasor, triangle, −1..1 or 0..1 square, DSF).
- The crossing time is linear-interpolatable, and it is exact for ramp, sine and triangle. It is ~0.05 samples off for a 0..1 PolyBLEP square, and ~0.4 samples off for a −1..1 PolyBLEP square, because 0.5 sits high on that edge.
- It removes the −1..1 falling-edge problem and the sine/phasor smearing completely.

What it gives up: the amplitude-dependent, proportional "analog" Reset. It is a different law, so it belongs as a switch option. Badger owns the switch.

What it needs: it **only helps if the follower uses the fraction**. Used as a plain hit on today's follower it measures −23 dB, the same as a naive driver. Paired with the follower changes in fixes 1 and 2:
- 2pt kernel: every driver reaches the exact-timing floor (−37.5 dB), on par with today's best 0..1 path and better than Surge Oscillator.
- 4pt kernel: −47.6 dB, about 14 dB better than Surge Oscillator.

## 6. Plan, ranked by audible payoff

1. **Sub-sample reset time from the signal, consumed by every follower.**
   - Changes:
     - Add `dynamic_trigger_half` (and a crossing-fraction getter, e.g. `dynamic_trigger_fraction()`) to `trigger.h`.
     - Followers restart at `phase = (1 - frac) * inc`.
     - Followers use the exact jump: `wave(0) - wave(phaseBefore + frac*inc)`.
     - Followers apply a two-sided placed BLEP. That needs 1 sample of latency, reported to PDC, or a post-only variant with no latency at −3 to −5 dB.
     - Optionally, the proportional laws could also expose a fraction through edge composition.
   - Payoff: up to ~35 dB at 220×1.5 for sine/phasor drivers, and ~5 dB for the common −1..1 PolyBLEP square (−29.5 → −34.7 at 220×1.5). It makes sync driver-independent, which is the real reason Surge Oscillator "sounds better".
   - CPU: one divide per hit and 2 multiply-adds per event, negligible.
   - Library change, so Architect approval is needed (APP_POLICY §19). Badger owns the law switch.
2. **Longer BLEP kernel, shared in `poly_blep.h`, plus a small per-oscillator residual ring buffer** (applies to natural wraps too).
   - 4-point polynomial: B-spline measured at +10 dB, 2-sample latency. Prefer a flatter 4pt polynomial, because the B-spline dulls by about 2.6 dB above 8 kHz; this was not measured.
   - 16-point windowed-sinc table (Surge-XT-like): +13–15 dB, 8-sample latency.
   - CPU: 4–16 multiply-adds per event (events are at most a few per follower cycle) plus one ring-buffer read per sample. Roughly 1–2% of a simple oscillator, negligible against graph overhead.
3. **BLAMP for slope jumps at a reset** (sine, triangle, trisaw followers), from the same kernel's integral.
   - Payoff: about +4 dB at high pitch, nothing at low pitch.
   - CPU: one more multiply-add per event.

Not worth it on its own:
- Replacing the mean-of-two with an exact-height BLEP under today's laws. It already equals the 2pt floor with a 0..1 antialiased driver.
- Hermite or cubic crossing estimates. They don't help on PolyBLEP edges, and linear interpolation is already exact on ramp, sine and triangle.

Interim, no code: drive Reset with a 0..1 antialiased driver (Amplitude 0.5 + Bias 0.5). This already beats Surge Oscillator. Basic Shape stays naive by design.

After fixes 1 and 2, Surge Oscillator's sync can be removed: any oscillator driven by any driver would measure at or below Surge Oscillator's numbers. The −1..1 PolyBLEP square needs fix 1 to get there.

## 7. Implemented (2026-12-02, uncommitted): Half law + 2-sample sync lookahead

- What landed:
  - `trigger.h`: `TriggerLaw::Half = 5`, which fires on an upward crossing of 0.5 with a full reset. It also adds `dynamic_trigger_fraction()` and `dynamic_trigger_half_law()`.
  - `poly_blep.h`: `kLookaheadSamples = 2` and `poly_blep4` (the 4-point B-spline step).
  - `graph_engine.cpp`: PolyBLEP and Basic Shape Reset under Half restart at the sub-sample crossing. The jump is band-limited over n-2..n+1, the outputs run 2 samples late, and the latency is reported to PDC (`node_native_latency`). Other laws are bit-identical to before.
  - Command Center: a **Half** button on Trig, and a read-only "Lookahead samples 2" next to PDC.
- Measured (real wasm, saw follower; full band | below 5 kHz):

| Path | 220×1.5 | 220×2.37 | 220×5.1 | 1760×1.5 |
|---|---|---|---|---|
| Surge Osc | −33.6 \| −47.1 | −32.2 \| −43.4 | −27.3 \| −36.7 | −23.2 \| −37.4 |
| Half, sine driver | −38.4 \| −77.1 | −35.9 \| −75.6 | −31.6 \| −70.2 | −28.7 \| −56.0 |
| Half, PolyBLEP sq −1..1 | −35.3 \| −41.6 | −32.7 \| −39.6 | −28.0 \| −35.9 | −26.4 \| −32.4 |
| Half, PolyBLEP sq 0..1 | −37.6 \| −44.2 | −32.3 \| −42.1 | −29.3 \| −38.5 | −25.5 \| −34.9 |

- Still open:
  - The 4-point kernel is applied only to the reset. The follower's own wraps keep the 2-point PolyBLEP, so the full-band floor stays near −38 dB and not the −47 dB a 4-point kernel on every edge would give.
  - Square drivers' 0.5 crossing is quadratic (a PolyBLEP edge), so linear interpolation is off by 0.05 samples (0..1) or 0.4 samples (−1..1). That gives the low-band residue. Possible fix: time a step-shaped edge by the centroid of its rise, using the lookahead sample.
  - Basic Shape is naive by design, so its own wraps alias (about −22 dB).
