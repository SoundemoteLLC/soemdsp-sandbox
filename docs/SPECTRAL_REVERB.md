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

## Phase: every bin evolves continuously, Motion drifts it (version 3)

Version 1 gave every bin a fresh random phase every frame. For noise that is the
smooth, grainless wash. For a steady tone it is a warble: the tone sits in about
three bins, and three independent random phases make narrowband noise whose
envelope is Rayleigh-distributed (modulation index about 0.49) and fluctuates at
about the bin spacing, so the warble's speed followed FFT Size (median modulation
frequency 44.7 / 22.9 / 13.4 / 6.6 Hz at 1024 / 2048 / 4096 / 8192). Version 2
removed it for tones only, by detecting tonal bins; a tone and noise then
sounded different, and the warble came and went with the detector.

Version 3 has no detector. Every bin, tone or noise, is treated the same:

- Tracked phase: `psi` advances by the bin-centre advance (`k / Overlap` turns per
  frame) plus the average deviation of the input's phase advance, and is pulled
  to the input's phase by the input's share of the tail's energy (so the bins of
  a tone's main lobe stay aligned and resynthesise one steady sinusoid, and a
  decayed tail is left to run on its own).
- Drift (Motion): each bin's `detune` advances by a random frequency offset
  `drift` in [-1, 1] times Motion x hop time turns per frame. `drift` is redrawn
  with probability min(1, Motion x hop time) per frame, i.e. about Motion times a
  second. The output phase is `psi + detune` (Right adds Width x a fixed offset
  per bin). From Motion = frame rate / 2 (47 Hz at 2048 and 4x) the phase
  increments are uniform: a fresh random phase every frame, the original wash.
- Level: frames with the same phase advance add as amplitude, random ones as
  power. `levelGain` (from a table over the drift span, built per FFT Size /
  Overlap) is calibrated for noise-like bins, so the tail keeps Decay 1 s =
  0 dB at every Motion. There is no per-bin level correction.

The warble is then the same for a tone and for noise, and (up to about 20 Hz)
does not follow FFT Size. Where it differs is that the tone's lobe bins are
narrow in frequency: the modulation rate of a tone cannot exceed the width of its
spectral lobe (a few bins), so above about 20 Hz the larger FFT Sizes saturate
(5 .. 7 Hz at 8192).

Motion 0 is fully phase-continuous: a tone's tail is perfectly smooth, but the
tail of noise rings metallic, repeating at the window length (autocorrelation
0.67 .. 0.85 at 1024 .. 8192) because each bin keeps one fixed phase relation to
its neighbours. Motion decorrelates it: the ringing is below 0.06 from Motion
30 Hz at every size, from 20 Hz at 2048 and above (10 Hz at 4096, 5 Hz at 8192;
at 1024 20 Hz still leaves 0.27). Default Motion 20 Hz.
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
| Motion | 0 .. 200 Hz | 20 Hz | phase drift rate: 0 = phase-continuous (smooth tones, metallic noise), about 20 Hz a wash, 200 = random phase every frame |
| Mix | 0 .. 100% | 40% | dry delayed by FFT Size |

Face: FFT Size / Overlap row, Hold button, then two controls per row.
Display: the shared WebGL spectral style face (Mini Waterfall default).

## Measured (scripts/test_spectral_reverb.mjs, 48 kHz)

- Steady white noise at Decay 1 s (at the default Motion 20): -0.08 / -0.08 / -0.01 / 0.03 / -0.10 / 0.45 dB (1024/4x, 2048/4x, 2048/8x, 4096/4x, 2048/2x, 8192/16x).
- Decay 1 / 4 / 12 s: measured T60 0.97 / 4.05 / 12.1 s (200-800 Hz), 1.00 / 3.96 / 12.04 s (8-12 kHz), Damping 0.
- Decay 4 s, Damping Frequency 2500: Damping 30% -> 10 kHz T60 2.86 s; 60% -> 1.75 s (tilt -19 dB after 1 s, -38 after 2 s);
  100% -> about 0.3 s (highs gone within a second). Lows stay about 3.9 s.
- Hold: -0.01 dB over 5 s; fed noise for 20 s, +0.13 dB over the last 5 s (settling to the 60 s ceiling).
- Pre-Delay 0 / 50 / 200 ms: onset 43 / 99 / 245 ms after the input (latency 42.7 ms at 2048).
- Build 500 ms: energy centre +490 ms, energy within 0.1 dB.
- Width 0 / 50 / 100%: L/R correlation 1.00 / 0.63 / -0.02 (mono source).
- Warble, a steady 1 kHz tone (envelope modulation index = std / mean; median = the frequency below which half the modulation power
  lies) and steady noise (700 .. 1400 Hz band), the same Motion at 1024 / 2048 / 4096 / 8192 (all 4x):
  - Motion 0: tone index 0.000 .. 0.001 (smooth); noise rings, autocorrelation 0.85 / 0.82 / 0.78 / 0.67.
  - Motion 5: tone median 3.4 / 4.2 / 3.9 / 2.2 Hz; noise ringing 0.78 / 0.63 / 0.25 / 0.02.
  - Motion 20: tone index 0.45 / 0.42 / 0.47 / 0.48, median 10.3 / 9.3 / 7.6 / 6.8 Hz (1.5x spread, against 6.8x in version 1);
    noise index 0.45 / 0.45 / 0.46 / 0.47 (band modulation about 150 Hz, as the random wash), ringing 0.27 / 0.03 / 0.01 / 0.01.
  - Motion 30: tone median 18 / 16 / 9.8 / 5.1 Hz, noise ringing 0.03 / 0.01 / 0.01 / 0.01.
  - Motion 200: tone index 0.46 .. 0.53, noise index 0.45 .. 0.47, no ringing: the random wash.
- Tail level at Decay 4 s (+6.0 dB expected): noise 5.8 .. 5.9 dB at 1024 / 2048, 5.6 at 4096, 4.2 at 8192 (Motion 20); a tone 4.4 .. 5.9 dB
  at Motion 20 and 6.9 .. 7.7 dB at Motion 0 (a tone's aligned bins add up more than noise does, so at Motion 0 it is about 1.5 dB louder).
- CPU (one core, JS per-sample calls included): 3.5% at 2048/4x, 3.6% 4096/4x, 6.0% 2048/8x, 3.8% 16384/4x, 10.0% 512/16x (version 2: 4.3 / 4.5 / 7.0 / 5.1 / 10.6; version 1: 2.6 / 2.6 / 4.3 / 3.1 / 6.9).
- Memory: 10.4 MB per instance from the memory pool (two cores; the pre-delay history is 8.9 MB of it), fixed: it does not grow with Decay.
Graph: scripts/test_spectral_chain_engine.mjs (head publishes, member joins with
one latency, bypassed member passes frames, other Overlap runs).
Browser: scripts/test_spectral_reverb_browser.mjs (spawn, native audio, UI
params reach the engine, Hold, FFT Size handoff, desktop / phone GL).

History: replaces the spectral tail prototype that was inside Noise Convolution
Reverb (native v8, removed in v9).