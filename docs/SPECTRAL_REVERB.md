# Spectral Reverb

Module Browser: Spectral. Native `spectral_reverb` version 12, graph type 298
(`spectralReverb`). A long, diffuse tail with no feedback delay network.

## How it works

Every STFT frame, per channel and bin:

1. The frame's power `|X|^2` goes into a pre-delay history (whole hops).
2. Build: the (pre-delayed) power flows through a one-pole swell, so the
   energy enters the tail over about Build ms (total energy unchanged).
3. The bin's energy store decays and takes the swell in:
   `E = E * keep + inject * swell`. `keep` is the power kept per hop for a 60 dB
   fall over `Decay x m(f)`; `inject` is fixed (the per-hop share of a 1 s decay).
4. Resynthesis: the store is smeared across frequency (Spread, below). By default
   each bin is given a fresh random phase, magnitude `sqrt(E) * sqrt(Overlap)`,
   inverse FFT and Hann overlap-add. With Split up, stable harmonics skip the smear
   and keep a continuous phase instead. The store itself is not smeared. Blur (default off) then smears each bin's
   power across neighbouring STFT frames and adds a random phase-drift step (Blur).

Damping lives inside the decay, not after it: `m(f) = 1 - Damping x f^2 / (f^2 +
fc^2)` (floor 2%), fc = Damping Frequency. The highs' decay times are shorter,
so the tail darkens as it rings (air-absorption shape).

## Phase, Spread, Blur and Split

Version 1 gave every bin a fresh random phase every frame. For noise that is the
smooth, grainless wash. For a steady tone it is a warble at about the bin spacing,
so the speed followed FFT Size. Versions 2 and 3 tried to tame the warble with a
tone detector, then with a shared Motion (Hz) frequency drift on a continuously
tracked phase. Default Motion 20 Hz still warbled a tone at about 9 Hz (modulation
index about 0.42). Version 4 removes Motion and the tracked phase entirely, and
smears energy with Spread. Version 5 added two audible options for the remaining warble on a held pitched sound.
Version 6 makes Split hold its last decision through the tail after the input stops, and
makes Diffusion a longer, wet-scaled allpass that is clearly audible across its range.
Version 7 makes Spread continuous at 0: a vanishing width is the identity (each bin
keeps its energy), not a Cam-grid remap that used to make 0 and 0.00001 sound different.

Resynthesis is then:

- Spread: each bin's energy is smeared across a Gaussian whose width (FWHM) is
  Spread x ERB(f), with ERB(f) = 24.7 x (0.00437 f + 1) (Moore and Glasberg).
  One ERB is about one critical band. The smear runs on a uniform ERB-number
  (Cam) grid so the kernel is constant-width in Cam (a cheap blur, energy
  preserved by source-normalised weights and a final scale). Spread 0 is the
  identity limit of a vanishingly small width: each bin keeps its own energy
  (random-phase bins only, no bypass that remaps through the grid). A tiny
  width adds the blurred Cam path minus the grid's unblurred remap, so the
  sound stays at that identity until the Gaussian actually bleeds; by Spread 1
  the correction has faded and the smear is the Cam-grid Gaussian as before.
  The energy store, decay, damping, Build and Pre-Delay are unchanged.
- Phase: every frame, every bin gets a new random phase (the same draw on Left
  and Right). Width adds a fixed per-bin offset, in turns, to the right channel
  only: 0 is mono, 100% is fully decorrelated. There is no phase tracker, no
  detune, and no coherence gain; `outScale = sqrt(Overlap)` is the only level
  compensation, because random-phase frames add as power.

A tone then decays as a band of hiss instead of a warbling sinusoid. The
envelope modulation index stays around 0.47 .. 0.52 (Rayleigh, as with any
random-phase band), but the median rate sits well above the 5 .. 15 Hz warble
range (about 53 Hz at the default Spread 1, 2048/4x, this build). Noise does not
ring at the window length (autocorrelation about 0.008).

- Blur: a spectral diffuser on the resynthesis, not a time-domain allpass.
  It adds a soft white wash underneath the tail. At 0 (the default) it is off. The
  knob is the smear time constant in milliseconds (X ms = tau X ms, up to 1000 ms,
  default 0, DC gain 1 so energy is preserved over time, no compressor) and a
  per-bin random phase-drift step (8 turns/s at 100 ms, scaled with the time).
  The energy store, decay times and damping tilt are unchanged. The earlier
  8-stage 11-140 ms allpass (then called Diffusion) is gone: it rang metallic.
- Shimmer / Interval: each hop, Shimmer blends a pitch-shifted copy of the
  energy store (bins moved by 2^(Interval/12), energy split across fractional
  bins). The tail climbs or falls as it decays. A broadband scale keeps the
  shift from raising total store energy. 0 is off (continuous).
- Split: per bin, a consistency measure (phase-advance vs the expected
  instantaneous frequency, averaged over about 12 windows) is gated by a local
  spectral peak and by amplitude stability, then smoothed over about 200 ms with
  hysteresis (enter 0.75, leave 0.4) so a held saw does not flip. Tonal energy is
  resynthesised with a tracked instantaneous-frequency phase and no Spread; noisy
  energy still gets Spread and a random phase. Classification only updates while
  the input is still driving the bin (a peak-held input envelope with a ~150 ms
  fall); once the input goes quiet, the last decision is held and tonal bins keep
  ringing with a continuous phase in the tail. 0 is version-4 behaviour. At 100%
  a steady 110 Hz saw's 8th-harmonic envelope index drops from 0.51 to 0.30 and
  stays stable while the note is held; after the note stops, the tail's
  autocorrelation stays high (0.72 vs 0.25 with Split off) and the envelope-modulation
  rate falls to the decay (2 Hz vs 29 Hz).

The wet path waits half a window (Overlap / 2 hops) on top of Pre-Delay: a
random-phase frame spreads its energy over the whole window, so without it the
tail would start half a window before the dry. Pre-Delay 0 = the tail swells up
with the dry sound.

Hold: the decay stops (`keep = 1`). On entering Hold a second store starts from
the tail as it is and keeps running as a 60 s decay (with Damping); each band is
raised to it, never lowered. Input layers onto a held tail and settles at what a
60 s decay sustains: no unbounded growth.

Level: a sustained sound's tail reaches its own power at Decay 1 s. The wet
output is then scaled by one broadband gain computed from the Decay knob
(the inverse square-root of the undamped store's steady-state growth relative
to Decay 1 s) so loudness stays roughly even across 0 .. 60 s. The gain is the
same for every bin, so damping and timbre are untouched. It is static math
from the parameter, not a compressor. Blur's temporal smear already has DC
gain 1, so its sustained level stays put. The smear is scaled so total energy
is kept.

FFT Size / Overlap changes carry the tail over: the new core takes the old
core's energy and swell, read at the same frequencies (scaled by the size
ratio), warms one window and crossfades 50 ms.

## Spectral chains

A chain processor like Delay / Freeze (soemdsp/spectral/spec_chain.h,
ChainLink). Fed by a spectral module with the same FFT Size and Overlap, it
joins that chain (no analysis, no added delay); otherwise it analyses its own
input. Latency is the FFT Size (one window), reported for delay compensation.

## Parameters

| Param | Range | Default | Notes |
|---|---|---|---|
| FFT Size | 512 .. 16384 | 2048 | delay = size |
| Overlap | 1x .. 16x | 4x | |
| Hold | Decay / Hold | Decay | button |
| Decay | 0 .. 60 s | 4 s | 60 dB time below Damping Frequency; 0 is the continuous limit of a vanishing decay (engine SAFETY floor 1e-18 s). Wet loudness is evened by one broadband output gain from the Decay setting (damping and timbre stay untouched). |
| Damping | 0 .. 100% | 60% | highs decay up to (1 - Damping) x faster |
| Damping Frequency | 200 .. 16000 Hz | 2500 Hz | |
| Pre-Delay | 0 .. 300 ms | 0 ms | whole hops |
| Build | 0 .. 2000 ms | 60 ms | swell, energy kept |
| Width | 0 .. 100% | 100% | L/R phase decorrelation |
| Spread | 0 .. 4 ERB | 1 ERB | FWHM of the Gaussian smear in critical bands; 0 is unsmeared (the limit of a tiny width) |
| Blur | 0 .. 1000 ms | 0 ms | smear time constant of the soft white wash under the tail (X ms = tau X ms); 0 = off (the default). Nonlinear slider so small times stay usable. |
| Split | 0 .. 100% | 0% | tonal/noisy split (held through the tail); 0 = all bands smeared + random phase |
| Shimmer | 0 .. 100% | 0% | share of the energy store pitch-shifted by Interval each hop; 0 = off (continuous) |
| Interval | -24 .. +24 st | +12 st | bipolar, 0 at centre; shimmer pitch shift in semitones (fractions OK); +12 (the default) = up an octave per hop; 0 leaves pitch alone |
| Mix | 0 .. 100% | 40% | dry delayed by FFT Size |

Face: FFT Size / Overlap row, Hold button, then Build / Decay / Damping, Damping
Frequency / Pre-Delay, Spread / Blur / Split, and Width / Mix / Shimmer / Interval (at most four
on a row). Tips live in the docked tips panel from each param's description.
Display: the shared WebGL spectral style face (Mini Waterfall default).

## Measured (scripts/test_spectral_reverb.mjs, 48 kHz)

- Steady white noise at Decay 1 s (at the default Spread 1): 0.03 / 0.01 / 0.00 / 0.00 / 0.01 / -0.05 dB (1024/4x, 2048/4x, 2048/8x, 4096/4x, 2048/2x, 8192/16x).
- Decay 1 / 4 / 12 s: measured T60 0.98 / 4.12 / 12.16 s (200-800 Hz), 1.00 / 3.98 / 12.08 s (8-12 kHz), Damping 0.
- Decay 4 s, Damping Frequency 2500, Spread 0 (so the measured high band is the bin decay, not energy smeared in from lower bins): Damping 30% -> 10 kHz T60 2.87 s; 60% -> 1.75 s (tilt -16.6 dB after 1 s, -34.8 after 2 s);
  100% -> about 0.3 s (highs gone within a second). Lows stay about 4.0 s.
- Hold: +0.04 dB over 5 s; fed noise for 20 s, +0.15 dB over the last 5 s (settling to the 60 s ceiling).
- Pre-Delay 0 / 50 / 200 ms: onset 41.5 / 91.6 / 240.4 ms after the input (latency 42.7 ms at 2048).
- Build 500 ms: energy centre +485 ms, energy within 0.3 dB.
- Width 0 / 50 / 100%: L/R correlation 1.00 / 0.626 / -0.029 (mono source).
- Spread, a steady 1 kHz tone (envelope modulation index = std / mean; median = the frequency below which half the modulation power
  lies) and steady noise (700 .. 1400 Hz band) at 2048/4x, Decay 4 s:
  - Spread 0: tone index 0.485, median 18.6 Hz, level 0.0 dB; noise index 0.464, median 143 Hz, ringing 0.008, level 0.0 dB.
  - Spread 1 (default): tone index 0.508, median 52.5 Hz, level 0.2 dB; noise index 0.462, median 144 Hz, ringing 0.008, level 0.0 dB.
  - Spread 3: tone index 0.479, median 127.9 Hz, level 0.1 dB; noise index 0.460, median 145 Hz, ringing 0.009, level 0.0 dB.
  The index stays in the random-phase / Rayleigh range; Spread raises the tone's median rate out of the 5 .. 15 Hz warble band. Noise is not metallic at any of these settings. Tail levels stay on the Decay 1 s calibration (0 dB expected), because a broadband output gain evens loudness across Decay.
- Warble fixes, a band-limited 110 Hz saw (8th harmonic envelope 820-940 Hz) and
  noise ringing, at 2048/4x, Decay 4 s, Spread 1:
  - Baseline (Blur 0, Split 0): saw index 0.511, median 39.3 Hz, level -0.1 dB, quarters 0.486 / 0.504 / 0.536 / 0.558; noise ringing 0.009, level 0.0 dB.
  - A (Blur 60 ms, Split 0): saw index 0.520, median 36.4 Hz, level 0.0 dB; noise ringing 0.009, level 0.0 dB.
  - B (Blur 0, Split 100%): saw index 0.295, median 35.4 Hz, level 0.0 dB, quarters 0.286 / 0.317 / 0.277 / 0.295 (no flip); noise ringing 0.009, level 0.0 dB.
  - A+B (Blur 60 ms, Split 100%): saw index 0.488, median 29.1 Hz, level -0.5 dB; noise ringing 0.009, level 0.0 dB.
- Split, after a 2 s 110 Hz saw stops (150 ms gap, then 1.4 s of tail, 820-940 Hz): Split 0 ringing 0.25, median 29.3 Hz; Split 100% ringing 0.722, median 2.0 Hz. Harmonics keep a continuous phase in the tail; the envelope index is high in both cases because the tail is decaying.
- Blur, an impulse at Decay 2 s, 2048/4x: the getter follows configure. Correlation of the wet tail vs Blur 0 is 0.004 at 60 ms and 0.007 at 100 ms (the temporal smear changes the envelope). Energy centroid 198.7 / 248.9 / 280.7 ms at 0 / 60 / 100 ms. Level vs 0 is +0.01 dB at 60 ms and -0.05 dB at 100 ms (DC-gain-1 smear, no compressor).
- Blur metallic ringing (noise-burst tail, peak autocorrelation 8-200 ms): the old 8-stage 11-140 ms allpass was 0.0331 / 0.1073 / 0.2317 at 0 / 60% / 100% (peaks at 89.5 and 97.3 ms) and failed the regression (limit 0.0863). The spectral Blur is 0.0331 / 0.0407 / 0.0387 / 0.0389 at 0 / 60 / 100 / 1000 ms (peaks at 26.9, 33.7 and 12.7 ms).
- Decay 0 (impulse, 2048/4x, Damping 0): finite, correlation 1.000 with Decay 1e-6, centroid 63.65 ms (vs 198.7 ms at Decay 2 s). The late tail after 200 ms is gone (near-instant).
- Wet RMS vs Decay 4, 2048/4x, Mix 100%, 2 s warm: with Damping 0, Decay 0 / 0.25 / 1 / 4 is within 0.07 dB (noise) and 0.19 dB (held saw). Blur 0 / 100 / 1000 ms is within 0.71 dB (noise) and 0.88 dB (held saw). With default Damping 60%, Decay 0..4 is 3.06 dB (noise; the preserved high-frequency tilt) and 0.32 dB (saw). Uncompensated this Decay span was about 21 dB.
- CPU (one core, JS per-sample calls included): 3.32% at 2048/4x, 3.46% 4096/4x, 4.51% 2048/8x, 3.22% 16384/4x, 9.49% 512/16x. At 2048/4x the four Blur/Split combos were 3.44% (baseline), 2.64% (A, Blur 60 ms), 4.33% (B), 3.37% (A+B).
- Spread continuity (2048/4x, a short 110 Hz saw then silence): Spread 0 vs 1e-5 correlation 1.000000, peak absolute difference 2.4e-7 (1e-6 of RMS).
- Smoothed per-sample sweeps of every knob (Decay, Damping, Damping Frequency, Pre-Delay, Build, Width, Spread, Blur, Split, Hold) over a sustained 110 Hz tone at 2048/4x, Mix 100%: no NaN and no near-silent hops. Worst hop vs the settled wet level was 19.78 dB (Decay; the broadband output gain moves with the knob in one hop); others were 6.70 .. 17.14 dB, all under the 30 dB floor.
- Memory: 11.47 MB per instance from the memory pool (two cores; the pre-delay history is most of it). The old 4 MB allpass delay lines are gone. Fixed: it does not grow with Decay.
Graph: scripts/test_spectral_chain_engine.mjs (head publishes, member joins with
one latency, bypassed member passes frames, other Overlap runs).
Browser: scripts/test_spectral_reverb_browser.mjs (spawn, native audio, UI
params reach the engine, Hold, FFT Size handoff, desktop / phone GL).

History: replaces the spectral tail prototype that was inside Noise Convolution
Reverb (native v8, removed in v9). Version 4 removes Motion (native v3).
Version 5 added Diffusion (wet-tail allpass) and Split (tonal/noisy resynthesis).
Version 6 holds Split through the tail and makes Diffusion longer and wet-scaled.
Version 7 makes Spread continuous at 0.
Version 8 applies parameter changes once per STFT hop, rebuilds the Spread kernel
only when the width changes, and does not clear the tail or the diffusion buffers
while dragging (a real Diffusion 0	o on crossing clears stale delay lines once).
Smoothed knob moves no longer drop out.
Version 9 replaces the time-domain allpass diffuser with a spectral one (temporal smear of each bin's power plus a random phase-drift step); the default is 0 so the pre-diffusion character is back. The allpass chain and its delay buffers are gone.
Version 10 sets Decay's parameter minimum to 0 (hop_keep SAFETY floor 1e-18 s, so 0 is the continuous limit of a vanishing decay). Wet loudness is evened across Decay by one broadband output gain (not per-bin, so timbre and damping stay untouched). Diffusion is renamed Blur: a soft white wash underneath the tail (no legacy alias). The time-domain allpass remains gone. Version 11 makes Blur a 0-1000 ms time-constant control (X ms = tau X ms, default 0, nonlinear slider); there is no migration from the old 0-1 percentage.
Version 12 adds Shimmer and Interval: each hop a share of the energy store is redistributed by the Interval ratio (semitones), so the wash climbs or falls as it decays. Default shimmer 0, interval +12. Broadband scale refuses store-energy gain.
