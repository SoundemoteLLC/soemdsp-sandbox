# Spectral Reverb

Module Browser: Spectral. Native `spectral_reverb` version 4, graph type 298
(`spectralReverb`). A long, diffuse tail with no feedback delay network.

## How it works

Every STFT frame, per channel and bin:

1. The frame's power `|X|^2` goes into a pre-delay history (whole hops).
2. Build: the (pre-delayed) power flows through a one-pole swell, so the
   energy enters the tail over about Build ms (total energy unchanged).
3. The bin's energy store decays and takes the swell in:
   `E = E * keep + inject * swell`. `keep` is the power kept per hop for a 60 dB
   fall over `Decay x m(f)`; `inject` is fixed (the per-hop share of a 1 s decay).
4. Resynthesis: the store is smeared across frequency (Spread, below), then
   each bin is given a fresh random phase, magnitude `sqrt(E) * sqrt(Overlap)`,
   inverse FFT and Hann overlap-add. The store itself is not smeared.

Damping lives inside the decay, not after it: `m(f) = 1 - Damping x f^2 / (f^2 +
fc^2)` (floor 2%), fc = Damping Frequency. The highs' decay times are shorter,
so the tail darkens as it rings (air-absorption shape).

## Phase and Spread (version 4)

Version 1 gave every bin a fresh random phase every frame. For noise that is the
smooth, grainless wash. For a steady tone it is a warble at about the bin spacing,
so the speed followed FFT Size. Versions 2 and 3 tried to tame the warble with a
tone detector, then with a shared Motion (Hz) frequency drift on a continuously
tracked phase. Default Motion 20 Hz still warbled a tone at about 9 Hz (modulation
index about 0.42). Version 4 removes Motion and the tracked phase entirely.

Resynthesis is then:

- Spread: each bin's energy is smeared across a Gaussian whose width (FWHM) is
  Spread x ERB(f), with ERB(f) = 24.7 x (0.00437 f + 1) (Moore and Glasberg).
  One ERB is about one critical band. The smear runs on a uniform ERB-number
  (Cam) grid so the kernel is constant-width in Cam (a cheap blur, energy
  preserved by source-normalised weights and a final scale). Spread 0 skips the
  smear (random-phase bins only). The energy store, decay, damping, Build and
  Pre-Delay are unchanged.
- Phase: every frame, every bin gets a new random phase (the same draw on Left
  and Right). Width adds a fixed per-bin offset, in turns, to the right channel
  only: 0 is mono, 100% is fully decorrelated. There is no phase tracker, no
  detune, and no coherence gain; `outScale = sqrt(Overlap)` is the only level
  compensation, because random-phase frames add as power.

A tone then decays as a band of hiss instead of a warbling sinusoid. The
envelope modulation index stays around 0.47 .. 0.52 (Rayleigh, as with any
random-phase band), but the median rate sits well above the 5 .. 15 Hz warble
range (about 60 Hz at the default Spread 1, 2048/4x). Noise does not ring at
the window length (autocorrelation about 0.009).

The wet path waits half a window (Overlap / 2 hops) on top of Pre-Delay: a
random-phase frame spreads its energy over the whole window, so without it the
tail would start half a window before the dry. Pre-Delay 0 = the tail swells up
with the dry sound.

Hold: the decay stops (`keep = 1`). On entering Hold a second store starts from
the tail as it is and keeps running as a 60 s decay (with Damping); each band is
raised to it, never lowered. Input layers onto a held tail and settles at what a
60 s decay sustains: no unbounded growth.

Level: a sustained sound's tail reaches its own power at Decay 1 s; every
doubling of Decay adds 3 dB (energy proportional to decay time, as in a room).
A single hit's tail starts at the same level at any Decay. No leveling, no
compressor. The smear is scaled so total energy is kept.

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
| Decay | 0.1 .. 60 s | 4 s | 60 dB time below Damping Frequency |
| Damping | 0 .. 100% | 60% | highs decay up to (1 - Damping) x faster |
| Damping Frequency | 200 .. 16000 Hz | 2500 Hz | |
| Pre-Delay | 0 .. 300 ms | 0 ms | whole hops |
| Build | 0 .. 2000 ms | 60 ms | swell, energy kept |
| Width | 0 .. 100% | 100% | L/R phase decorrelation |
| Spread | 0 .. 4 ERB | 1 ERB | FWHM of the Gaussian smear in critical bands; 0 = unsmeared random-phase bins |
| Mix | 0 .. 100% | 40% | dry delayed by FFT Size |

Face: FFT Size / Overlap row, Hold button, then two controls per row (at most
four on a row). Tips live in the docked tips panel from each param's description.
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
  - Spread 0: tone index 0.460, median 20.8 Hz, level 6.0 dB; noise index 0.460, median 147 Hz, ringing 0.009, level 5.8 dB.
  - Spread 1 (default): tone index 0.518, median 59.6 Hz, level 6.0 dB; noise index 0.457, median 149 Hz, ringing 0.009, level 5.8 dB.
  - Spread 3: tone index 0.477, median 135.3 Hz, level 5.8 dB; noise index 0.459, median 147 Hz, ringing 0.009, level 5.8 dB.
  The index stays in the random-phase / Rayleigh range; Spread raises the tone's median rate out of the 5 .. 15 Hz warble band. Noise is not metallic at any of these settings. Tail levels stay on the Decay 4 s calibration (+6.0 dB expected).
- CPU (one core, JS per-sample calls included): 3.66% at 2048/4x, 3.84% 4096/4x, 5.98% 2048/8x, 3.29% 16384/4x, 10.86% 512/16x.
- Memory: 10.14 MB per instance from the memory pool (two cores; the pre-delay history is most of it), fixed: it does not grow with Decay.
Graph: scripts/test_spectral_chain_engine.mjs (head publishes, member joins with
one latency, bypassed member passes frames, other Overlap runs).
Browser: scripts/test_spectral_reverb_browser.mjs (spawn, native audio, UI
params reach the engine, Hold, FFT Size handoff, desktop / phone GL).

History: replaces the spectral tail prototype that was inside Noise Convolution
Reverb (native v8, removed in v9). Version 4 removes Motion (native v3).
