# Spectral Reverb

Module Browser: Spectral. Native `spectral_reverb` version 2, graph type 298
(`spectralReverb`). A long, diffuse tail with no feedback delay network.

## How it works

Every STFT frame, per channel and bin:

1. The frame's power `|X|^2` goes into a pre-delay history (whole hops).
2. Build: the (pre-delayed) power flows through a one-pole swell, so the
   energy enters the tail over about Build ms (total energy unchanged).
3. The bin's energy store decays and takes the swell in:
   `E = E * keep + inject * swell`. `keep` is the power kept per hop for a 60 dB
   fall over `Decay x m(f)`; `inject` is fixed (the per-hop share of a 1 s decay).
4. Resynthesis: magnitude `sqrt(E) * sqrt(Overlap)` at the band's phase (see
   Phase below), inverse FFT and Hann overlap-add.

Damping lives inside the decay, not after it: `m(f) = 1 - Damping x f^2 / (f^2 +
fc^2)` (floor 2%), fc = Damping Frequency. The highs' decay times are shorter,
so the tail darkens as it rings (air-absorption shape).

## Phase: noise is random, a tone is coherent (version 2)

Version 1 gave every bin a fresh random phase every frame. For noise that is the
smooth, grainless wash. For a steady tone it is not: the tone sits in about three
bins, and three independent random phases make narrowband noise whose envelope is
Rayleigh-distributed (modulation index about 0.49) and fluctuates at about the bin
spacing, so the warble's speed followed FFT Size (median modulation frequency
44.7 / 22.9 / 13.4 / 6.6 Hz at 1024 / 2048 / 4096 / 8192).

Version 2 tells the two apart per bin and channel pair:

- Tone detector: the input power per bin is averaged over 12 windows (with its
  square); a steady sinusoid keeps its power (squared variation near 0), noise
  fluctuates by its own mean (variation 1). Below 0.1 the bin is a tone, above 0.5
  noise, in between a mix. (A detector on the phase advance alone fails: with
  4x overlap successive frames of noise agree in phase for about a window.)
- Tracked phase: `psi` advances by the bin-centre advance (`k / Overlap` turns per
  frame) plus the average deviation of the input's phase advance (the tone's
  true frequency), and is pulled to the input's phase by the input's share of the
  tail's energy, so the bins of a tone's main lobe stay aligned (the Hann lobe
  is `psi + pi k`) and resynthesise one steady sinusoid.
- Noise bins add a random phase redrawn every frame (as in version 1) that
  shrinks to nothing as the bin turns tonal. Right = Left + Width x an offset
  redrawn with it.
- Level: frames with the same phase advance add as amplitude, random ones as
  power; `coherentGain` (built per FFT Size / Overlap) corrects the magnitude so
  a tonal tail has the level of a noisy one (within about 1 dB).
- Motion (Hz, default 0): every tonal band drifts in frequency by up to +-Motion
  around the tone, the amount redrawn Motion times a second. Neighbouring bands
  then beat at a rate set by Motion, not by the bin spacing. 0 = steady.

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
A single hit's tail starts at the same level at any Decay. No leveling.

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
| Pre-Delay | 0 .. 300 ms | 20 ms | whole hops |
| Build | 0 .. 2000 ms | 60 ms | swell, energy kept |
| Width | 0 .. 100% | 100% | L/R phase decorrelation |
| Motion | 0 .. 200 Hz | 0 Hz | tone tail drift: 0 steady, higher a warble at that rate |
| Mix | 0 .. 100% | 40% | dry delayed by FFT Size |

Face: FFT Size / Overlap row, Hold button, then two controls per row.
Display: the shared WebGL spectral style face (Mini Waterfall default).

## Measured (scripts/test_spectral_reverb.mjs, 48 kHz)

- Steady white noise at Decay 1 s: 0.00 dB (1024/4x, 2048/2x/4x/8x, 4096/4x, 8192/16x).
- Decay 1 / 4 / 12 s: measured T60 1.00 / 4.02 / 12.18 s (200-800 Hz), 0.99 / 4.00 / 12.03 s (8-12 kHz), Damping 0.
- Decay 4 s, Damping Frequency 2500: Damping 30% -> 10 kHz T60 2.88 s (tilt -6.3 dB after 1 s, -14.4 after 2 s);
  60% -> 1.75 s (-19.8 / -37.4 dB); 100% -> about 0.3 s (highs gone within a second). Lows stay about 3.9 s.
- Hold: -0.04 dB over 5 s; fed noise for 20 s, +0.12 dB over the last 5 s (settling to the 60 s ceiling).
- Pre-Delay 0 / 50 / 200 ms: onset 42 / 91 / 242 ms after the input (latency 42.7 ms at 2048).
- Build 500 ms: energy centre +494 ms, energy within 0.3 dB.
- Width 0 / 50 / 100%: L/R correlation 1.00 / 0.64 / 0.00 (mono source).
- Warble of a steady 1 kHz tone (envelope modulation index = std / mean; median = the frequency below which half the modulation power lies),
  version 1 -> version 2 at Motion 0:
  1024/4x 0.49 -> 0.000 (median 44.7 Hz), 2048/4x 0.49 -> 0.001 (22.9 Hz), 4096/4x 0.48 -> 0.003 (13.4 Hz), 8192/4x 0.49 -> 0.008 (6.6 Hz),
  2048/8x 0.49 -> 0.001 (21.2 Hz). Motion 8: index 0.33 .. 0.44, median 2.2 .. 5.1 Hz at every size (a 2.3x spread, against 6.8x before).
  Motion 2 / 30: median 1.2 / 19 Hz. Motion 200 is the random wash again (index 0.44 .. 0.49).
- Steady noise tail: no periodicity (largest autocorrelation 0.007 .. 0.010 over lags of 2 .. 300 ms, as in version 1); tonal tail level within
  1.2 dB of the noisy one (Decay 4 s: +6.0 dB expected).
- CPU (one core, JS per-sample calls included): 4.3% at 2048/4x, 4.5% 4096/4x, 7.0% 2048/8x, 5.1% 16384/4x, 10.6% 512/16x (version 1: 2.6 / 2.6 / 4.3 / 3.1 / 6.9).
- Memory: 10.9 MB per instance from the memory pool (two cores; the pre-delay history is 8.9 MB of it), fixed: it does not grow with Decay.

Graph: scripts/test_spectral_chain_engine.mjs (head publishes, member joins with
one latency, bypassed member passes frames, other Overlap runs).
Browser: scripts/test_spectral_reverb_browser.mjs (spawn, native audio, UI
params reach the engine, Hold, FFT Size handoff, desktop / phone GL).

History: replaces the spectral tail prototype that was inside Noise Convolution
Reverb (native v8, removed in v9).