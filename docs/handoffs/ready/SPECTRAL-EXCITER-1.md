# SPECTRAL-EXCITER-1: Spectral Harmonic Exciter

Status: plan, not built. Decisions from Argi, 2026-12-01 (t62u and the Frequency-input follow-up). Origin: Sandy's sketch, passed to Badger to plan with Argi before anyone builds. Written by Badger from a read of the current `master` tree (Spectral Notcher `native_modules/spectral_notcher/spectral_notcher.cpp`, engine type 297; Pulse Train `native_modules/pulse_train/pulse_train.cpp`; shared spectral headers under `library/include/soemdsp/spectral/`). No code was changed.

Related: `docs/handoffs/ready/SPECTRAL-NOTCHER-1.md`, `docs/SPECTRAL_CABLE_PLAN.md`, APP_POLICY §1.

## 1. What it is

A stereo STFT effect that finds the strong spectral peaks and adds new partials at 2x, 3x, 4x, ... of each peak (or, when an F jack is patched, of that one frequency). Unlike a waveshaper, it only adds harmonics related to what is already playing, with no intermodulation smear. Dry is delayed to match the FFT Size so Mix stays aligned: Mix 0 is that dry, Mix 1 is the added harmonics alone, Mix 0.5 is an equal blend. Harmonics L and Harmonics R carry those added partials alone (same as Mix 1 per channel, ignore Mix).

## 2. What the Notcher already gives us (the design leans on this)

1. **The STFT stack is shared, and Size / Overlap are knobs, not a fixed 2048 / 4x.** The Notcher header and `spec_stft.h` / `spec_dual.h` already implement periodic Hann, stereo, FFT Size 512..16384 (default 2048) and Overlap 1x / 2x / 4x / 8x / 16x (default 4x). Latency equals FFT Size; dry is delayed to match. A Size or Overlap edit warms a second core and crossfades for 50 ms (`spec_dual.h`). The face row is `nodeGraphSpectralChainFftFaceRow()` / `NODE_GRAPH_SPECTRAL_CHAIN_FFT` in `public/node-graph-module-definitions.js`. The Exciter uses this same stack, including the Size and Overlap knobs. A fixed 2048-only engine would be a step backwards from the module we are copying.

2. **Working FFT memory is shared scratch, not per-instance state.** `soemdsp::spectral::SharedRows<0>` / `SharedRows<1>` in `library/include/soemdsp/spectral/spec_scratch.h` (the Notcher comments this at the `Core` fields). Analysis and overlap-add are `stft_gather`, `stft_overlap_add` and `stft_ola_gain` in `spec_stft.h`. The Exciter uses the same.

3. **It already belongs on a spectral chain.** `spec_chain.h` `ChainLink`: a module publishes its frames on a cable, and as a chain member it takes the head's frames instead of analysing audio (no extra delay) when FFT Size and Overlap match; otherwise the cable is audio. The Notcher already does this (`spectralInputs`, the comment on `spectralNotcher` in `node-graph-module-definitions.js`). The Exciter does the same, so it can sit in a chain with the Notcher and the other spectral processors.

4. **Spacing laws and Count morph are already written down in the Notcher.** Harmonic is `f0 (1 + q)`; Inharmonic is `f0 (1 + q)^(1 + e)` with `e = +-(0.05 + 0.75 |Stretch|)`, never 0 (header of `spectral_notcher.cpp`). Count is continuous: `N = ceil(Count)`, and the newest slot fades by the fractional part (`place()`, `if (i == n - 1 && fracCount > 0) w *= fracCount`). Pulse Train's `fadeOf` in `pulse_train.cpp` is the same idea: `fade = C - (nFwd - 1)` on the extra pulse, 1 at integer C, 0 when C is 0.

5. **The display is the shared spectral face, not a private canvas.** Notcher uses `displayType: "spectralStyle"` with `notchMarkers: true` in `public/modules/spectralDisplay/spectral-display-face.js`, plus native taps `soemdsp_spectral_notcher_display_power`, `display_gain`, notch Hz / weight and `soemdsp_spectral_notcher_f0`. The Exciter uses that face and draws the added partials over the input spectrum.

6. **Do not copy the Notcher's f0 path.** The Notcher picks `f0` as: first patched jack wins, ƒ (absolute Hz) > Pitch (MIDI ♯/♭) > Frequency knob if Source is Frequency > harmonic-sum bin-peak estimate (`f0_harmonic_sum.h`). Argi's rule for the Exciter is different and is settled in §4: default is per-peak tracking; a patched F (Hz) jack disables tracking; no auto-estimate, no MIDI Pitch jack, no Source switch.

## 3. Engine

- Type name `spectralHarmonicExciter`, label Spectral Harmonic Exciter. Engine type is the next free id at build time (as of this read of `master`, Notcher is 297 and Spectral Reverb is 298 in `public/node-live-audio-worklet-native-graph.js`). Sandy records the id when she lands the module.
- Native home: `native_modules/spectral_harmonic_exciter/`, following the Notcher's shape (one `.cpp`, combined wasm, `soemdsp-native-target: spectralHarmonicExciter`).
- STFT, Size / Overlap, dual-core 50 ms crossfade, dry delay, shared scratch and chain membership as in §2.
- Do not touch the REAPER plugin.

## 4. Two source modes (settled)

Default is full tracking (the per-peak finder below). An F input (Hz), user-supplied, when patched, disables tracking and excites harmonics of that frequency (no peak search, cheaper). When F is unpatched, fall back to per-peak. There is no auto fundamental estimator, no MIDI Pitch jack, and no Notcher-style Track / Freq Source switch. This is no longer an open question.

"Patched" is a flags bit on the sample export, the same way the Notcher's ƒ jack is `flags bit0 = use fHz` on `soemdsp_spectral_notcher_sample`.

### 4.1 Per-peak (default, F unpatched)

Each frame, one pass over bins `1 .. bins-2`: a bin is a peak when it is louder than both neighbours and its magnitude is above Threshold, and when its frequency sits inside Focus (Focus Lo .. Focus Hi, default the full band). Keep the loudest `kMaxPeaks = 48` so the cost stays flat no matter how dense the sound is. 48 is a constant in the 32..64 range Argi's cost question pointed at; it can be tuned later without changing the design.

Peak frequency uses **3-point parabolic interpolation** of magnitude around the peak bin k, with neighbours a, b, c:

`delta = 0.5 * (a - c) / (a - 2*b + c)`, then `f = (k + delta) * sr / size`.

The spectral library has no shared peak interpolator today (`f0_harmonic_sum.h` is a different estimator and is not used here). A phase-vocoder reading (phase difference across frames divided by the hop) is more accurate but needs previous-frame phase; it is not in this plan. Source phase for Locked mode is the peak bin's phase (or a 2-bin interpolation of re/im around k + delta).

Argi asked how expensive a peak finder is, and whether finding hundreds of partials would be dear. The scan is O(bins) — 1025 bins at the default 2048-point size — and is cheaper than the FFT the module already does. Adding the harmonics is the part that scales (peaks times Count). The cap is what keeps that flat.

### 4.2 F patched (Hz)

Skip the peak search. The patched value is one fundamental f0. 0 Hz adds nothing. Cost that frame is just Count writes, not peaks times Count. Focus still applies: if f0 is outside Focus Lo .. Focus Hi, add nothing. Threshold is ignored in this mode (the frequency is explicit). Use the phase of the bin nearest f0 (interpolated if cheap) as the Locked-mode source phase.

## 5. Adding the harmonics

For each source (each kept peak, or the one f0):

- Count C is how many harmonics are added, starting at k = 2. k = 1 is the source itself and is not added; the input already has it. N = ceil(C) added partials, at k = 2, 3, ..., N+1.
- Frequency, matching the Notcher's first two spacing laws with q = k - 1 (so 1 + q = k):
  - **Harmonic:** `k * f`
  - **Inharmonic (the Stretch option):** `f * k^(1 + e)`, where Stretch is e itself (Argi, 2026-12-02, t422u): 0 is exactly harmonic, no 0.05 floor. The knob range is -3 .. +2 (mid 0, mid-skew so the centre stays exactly harmonic), so `k^(1+e)` runs from a reverse series toward 0 Hz (e < -1), through the source (at -1 every partial lands on the source and adds to it), to a wide stretch `k^3` at +2. The earlier Notcher-matching law `e = +-(0.05 + 0.75 |Stretch|)` was too limited. Stretch is a Spacing choice plus this Stretch knob, used in Inharmonic and in Octave. The Notcher's Frequency spacing (and its Base / PerOctave octave placement) are notch-placement laws and are not used here.
  - **Octave (t427u, 2026-12-02):** partial n at `f * (2^(1+e))^n` for n = 1, 2, ... (2x, 4x, 8x, ... when Stretch is 0). Stretch applies to the octave ratio, so e = 0 is exact octaves and other values stretch or squeeze them. This is a deliberate departure from the Notcher, which ignores Stretch in Octave and uses Base / PerOctave instead. Odd/Even is ignored, because every octave partial is an even harmonic of the source. Tilt and Count apply per octave partial. Locked phase uses the integer multiplier `2^n`, plus a detune phase when Stretch is off zero, so it stays continuous.
- Any partial with `f_k >= Nyquist` is dropped (Argi: yes). No fold-back. Partials at or below 0 Hz, or non-finite, are also dropped. Partials at or below the source are kept: at Stretch -1 they land on the source and add to it; below -1 they run in reverse toward 0 Hz (t431u / t437u: do not special case any Stretch value).
- **Count fade**, Pulse Train / Notcher style: the newest added harmonic (k = N+1) fades by `fadeOf(C, N) = C - (N - 1)`, which is 1 at integer C. C = 0 is silent; 0 < C < 1 fades in the first added harmonic (k = 2), the same as Pulse Train when C < 1. Cite `fadeOf` in `pulse_train.cpp` and the Notcher's `if (i == n - 1 && fracCount > 0) w *= fracCount`.
- **Drive:** level of the added harmonics.
- **Tilt:** a curved taper across harmonic index, mellow (higher k quieter) to bright (higher k louder or flatter). Not a linear ramp.
- **Odd/Even:** a continuous blend. Odd-heavy fades even k (2, 4, 6, ...); even-heavy fades odd k (3, 5, 7, ...); the centre is both at full.
- Write by accumulating into the spectrum (complex add) with a small 2- or 3-bin kernel so interpolated frequencies are not snapped to the bin grid. Harmonics from different peaks that land in the same bins add.

**Phase switch** (Argi wants to hear both):

- **Locked:** new partial phase = source peak phase times k, so the added series is locked to the note.
- **Free:** each partial has its own advancing phase (`phase += 2 * pi * f_k * hop / sr` each frame). Smoother and more airy.

## 6. Knobs, jacks and display

Knobs (Argi: the list is fine). Focus is the frequency range from the sketch, written as two ends so "leave the bass alone" works:

- Drive
- Tilt (curved taper rolloff)
- Odd/Even
- Count (fractional, edge fade as in §5)
- Focus Lo, Focus Hi (default 0 .. Nyquist)
- Threshold
- Stereo (width of the added partials: 0 = identical L/R, 1 = wide). Mid-preserving level pan, not a phase offset, so the L+R sum is independent of Stereo (a phase-only width can cancel in mono). Each partial has a fixed pan from a golden-angle function of its index k, scaled by Stereo, so a mono input is stereoized, slots stay put when Count changes, and Odd/Even still leaves both sides. Range is only in the parameter definition (t433u).
- Mix (0 = delayed dry, 1 = added harmonics only, 0.5 = equal blend)
- Spacing: Harmonic / Inharmonic / Octave (persisted by key; 0 and 1 keep their meaning)
- Stretch (the exponent e, -3 .. +2, mid 0 so the knob centre is exactly harmonic; used in Inharmonic and Octave)
- Phase: Locked / Free
- FFT Size and Overlap, from the shared spectral-chain FFT row

Jacks:

- Audio In / Left / Right and Mono, same shape as the Notcher, including spectral-chain behaviour on those jacks
- F (ƒ) in Hz
- Mix output (0 = dry delayed, 1 = harmonics only, 0.5 = equal linear blend of dry and harmonics). A spectral-chain publisher / member publishes that same blend.
- Harmonics L and Harmonics R, the per-channel added partials. Same latency, ignore Mix, silent when bypassed (t434u: the mono Harmonics jack was removed). Stereo applies to these jacks and to the Mix L/R outputs.

No Pitch (♯/♭) jack. No load-time aliases (APP_POLICY §1).

Display (Argi: yes): `displayType: "spectralStyle"`, added to `NODE_GRAPH_SPECTRAL_FACE_MODULES` in `spectral-display-face.js`, with markers for the added partials over the input spectrum (the Notcher's `notchMarkers` path, or the same idea under a partials list). Native read-only taps, same spirit as the Notcher's: input bin power, plus each added partial's Hz and amplitude, of the running core.

## 7. CPU (measured on ArchIV)

Unmeasured. At a given FFT Size / Overlap the transform is the same cost as Spectral Notcher. The peak scan is one pass over the bins and is cheaper than that FFT. Harmonic writes scale with `min(peaks, 48) * Count`, or with Count alone when F is patched. Expect the module to sit in the same class as the Notcher. After it runs, Sandy measures on ArchIV and pastes the numbers here.

Measured on ArchIV, 2026-12-01 (`node scripts/test_spectral_harmonic_exciter.mjs`, combined wasm in Node, 1 s of stereo audio at 48 kHz):

| Case | ms per 1 s | Load |
| --- | --- | --- |
| Graph node, FFT 2048, 4x, 2 peaks, Count 2.5 | 34.0 | 3.4 % |
| FFT 2048, 4x, 35 peaks, Count 32 (735 partials) | 67.5 | 6.8 % |
| FFT 16384, 16x, 48 peaks, Count 32 (1006 partials) | 166.3 | 16.6 % |

The last row is the worst case (largest window, highest overlap, full peak cap, maximum Count).

A rough, unmeasured order of magnitude only: a 2048-point stereo FFT already dominates; 48 peaks times a Count of 8 is a few hundred sparse bin writes, well below that FFT.

## 8. Builder, tests and commits

Sandy builds this in her worktree, once this plan is the one to follow.

Test only this module (a small native/script test like `scripts/test_spectral_notcher.mjs`): the peak cap, Nyquist drop, Count fade at integer and fractional values, F-patched skips the finder and uses `k * f0` (and the Inharmonic law when Stretch is on, including Stretch 0 = harmonic and the wide -1..+2 range), unpatched F uses per-peak, Locked vs Free both run, Mix 0 / 0.5 / 1 (dry, equal blend, harmonics only) with dry aligned at FFT Size latency, Harmonics L/R ignore Mix, match the per-channel partials and differ on stereo input, Stereo 0 keeps mono input identical on L/R while Stereo > 0 stereoizes it, a chain member adds no extra delay and publishes the Mix blend, and values across the definition's full range stay finite. No full-patch or all-module sweeps. No Playwright. Argi does his own listening in the app.

Commit only touched files, staged by path (`git add -- <path>`, then `git commit -m "..." -- <path>`). Wait and retry if `index.lock` is busy. No stash, reset, force, branch switch or amend. **No push until Argi says push.** Do not edit `patches/bugs/`. No REAPER.

## 9. Decisions (Argi, 2026-12-01)

From t62u and the Frequency-input follow-up.

1. **Stretch option.** Yes. Harmonic / Inharmonic / Octave. The exponent is Stretch itself (§5); widened to -1..+2 with 0 = the pure law (t422u, 2026-12-02), not the Notcher's 0.05-floor law. In Octave, Stretch changes the octave ratio (t427u).
10. **Octave spacing (t427u, 2026-12-02).** Third Spacing choice. Partials at f*(2^(1+e))^n. Stretch applies; Odd/Even is ignored.
9. **Mix (t422u, 2026-12-02).** Mix 1 is the added harmonics alone (same as Harmonics L / R per channel), Mix 0 is the delayed dry, Mix 0.5 is an equal blend. Linear crossfade of dry and harmonics. The chain publishes the same blend.
2. **Peak-finder cost.** The scan is O(bins), cheaper than the FFT; cost scales with peaks times Count, so keep the loudest 48. Recorded in §4.1.
3. **Display.** Yes: added partials drawn over the input spectrum (§6).
4. **Phase switch.** Yes: Locked and Free, so he can hear both (§5).
5. **Harmonics above Nyquist are dropped.** Yes. No fold-back.
6. **Knob list.** Fine as sketched. Focus is a Lo / Hi range. Size / Overlap come along because they are part of the Notcher STFT the engine reuses.
7. **Builder.** Sandy, in her worktree.
8. **F input (Hz), user-supplied.** When patched, disable tracking and excite harmonics of that frequency (skip the peak search). When unpatched, per-peak. No auto-estimate, no MIDI Pitch jack. Settled; not an open question.

## Standing rules

- `patches/bugs/` is Argi's sketch pad. Skip it and never edit it.
- No push. No stash, reset, force, branch switch or amend. Commit only your own files by path (`git commit -- <path>`), waiting on `index.lock`.
- No legacy helpers, aliases, dual keys or migration layers (APP_POLICY §1).
- Parameter definitions own ranges and tooltips (APP_POLICY §25); no hover pop-ups (§12); no arrow cursors (§24).
- No REAPER unless Argi gives permission himself.

## Testing scope

- Test only this module and its direct dependents (the new native file, its definition and display entry, the small script test).
- Run each test once; after a fix, re-run only the tests that failed.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- No Playwright.
- Commit, then stop after reporting. Argi does his own flow testing in the app.
