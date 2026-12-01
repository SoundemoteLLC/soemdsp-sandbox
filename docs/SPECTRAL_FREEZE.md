# Spectral Freeze

Native listening proof on `codex/spectral-resonator`, 2026-11-18.
Module Browser: Spectral; native type 273, `spectral_freeze` version 2.

## Interaction

1. Feed voice, music or an instrument into Mono or Left/Right.
2. Click Frozen or Decay while the wanted sound plays.
3. Stop the source: Frozen holds the captured spectrum forever; Decay fades it
   with the Decay slider (T60, time to -60 dB).
4. Return to Live to release. Switching Frozen and Decay while held is
   continuous: decay starts from the current level, without a new capture.
   A wired Freeze gate holds while it is above 0, in the mode the button shows
   (Frozen or Decay). If the button is Live and the gate is high, the hold is
   Frozen. Each rise of the gate (the app's unipolar trigger,
   docs/GATES_TRIGGERS.md) captures; at 0 or below it releases.
5. Click Recapture, or send its input a trigger (any rise of its level), to replace the held
   spectrum while held. Requests latch until an available analysis boundary.
   Requests arriving during a transition coalesce into the next capture.
   Snapshot Rate, while held, requests a capture on that same path at a
   steady Hz rate (0 is off). The timer restarts when a hold begins.

Capture waits for a complete initial selected-size analysis window, then uses the
latest available frame at the next hop. It may capture silence intentionally;
there is no undocumented noise gate. Held is 1 after an active capture is ready
in either held mode, 0 when not held or before capture. Recapture while Live
(and the Freeze gate is not holding) is ignored.

## Controls

- Freeze: three-way choice, default Live. Frozen holds the capture forever.
  Decay holds it and fades magnitudes with the Decay slider. The face greys the
  Decay slider (striped, still adjustable) in Live and Frozen, via
  `NODE_GRAPH_FACE_INACTIVE_PARAMS`. A wired Freeze gate holds while high, in
  the button's held mode; Live + high gate is Frozen.
- Recapture: click-only action; each click increments a request counter, rather
  than toggling an on/off state. The face button lights while it is held down.
  Ignored while Live unless a wired Freeze gate is holding.
- FFT Size: 512, 1024, 2048, 4096 (default), 8192 or 16384 samples. Changing size
  remaps the held spectrum using measured phase-advance frequencies; it does not
  recapture the live input or silence.
- Capture Blend: milliseconds, default 20. A new capture or remapped spectrum
  warms its preallocated second core, then smoothstep-crossfades over this time.
  Zero permits an abrupt handoff after warming.
- Snapshot Rate: Hz, default 0 (off), 0 to 3000, nonlinear mid 200 Hz (so
  0-20 Hz still has about the first 29% of slider travel). While held (Frozen
  or Decay), jumps to a fresh capture this many times per second, the same as
  pressing Recapture. The timer restarts when a hold begins. Requests wait for
  the next FFT hop and are crossfaded by Capture Blend; requests that arrive
  during a blend combine into the next capture. The real top speed is one
  snapshot per hop, which depends on FFT Size, Overlap, and sample rate (about
  94 Hz at 2048/4x and 48 kHz; 1500 Hz at 512/16x and 48 kHz; 3000 Hz at
  512/16x and 96 kHz). Asking for more still lands at most once per hop. With
  Capture Blend at 0, a running hold can recapture in place every hop.
- Follow: 0-100% amount, default 0%. How strongly the held spectrum continuously
  glides toward the live input; it does not take a new snapshot. 0% holds the
  capture unchanged; 100% is near-live. The slider maps through a cubic taper
  onto the existing exponential blend rate (1-exp(-dt*Hz)): 40% is 10.24 Hz
  (about 100 ms to two-thirds), 50% is 20 Hz (about 50 ms), 100% is 160 Hz
  (each hop almost replaces the held spectrum). Silent input eventually fades
  the held sound. For hard periodic snapshots, use Snapshot Rate.
- Decay: T60 in seconds (time for held magnitudes to fall 60 dB), 0.05 to 60,
  default 4, nonlinear time slider. Used only in Decay mode; 0 no longer means
  infinite (Frozen is the infinite hold). Values below 0.05 are clamped to 0.05.
  Recapture starts again from current input.
- Diffusion: extra phase excursion, 0..100%, default 0. The captured phase advance
  always continues; diffusion optionally adds motion without a complex crossfade.
- Stereo Spread: opposite-channel diffusion motion, default 100%. Requires
  Diffusion above zero; otherwise captured stereo remains unchanged in intent.
- Mix: delayed live versus held signal, default 100%. Capture/release has its
  own 20 ms smoothstep handoff. It is not a whole-signal limiter or auto-leveler.

## DSP And State

Selected FFT size / quarter-size hop, Hann analysis/synthesis with normalized
four-way OLA. Live and held share selected-size latency: 10.67 to 341.33 ms at
48 kHz. Size changes intentionally change timing; plugin host latency
compensation has not been verified. They require warming plus Capture Blend.

Magnitude, complex phase and measured inter-frame phase advance are captured
per channel/bin. Subsequent held frames advance those phases and optionally
decay magnitudes. This is neither a time-domain loop nor repetition of an
unchanged FFT frame. DC and Nyquist remain real; Hermitian symmetry is restored.

Inputs remain measured during hold so Recapture can take new material.
All buffers are preallocated per instance from the existing native pool.
No processing-time allocation, JS DSP fallback, private canvas or new shared
renderer/engine abstraction. The face uses the existing shared GL 1D Trace.
Reset/rate change clears the capture; it is not yet serialized into patches.
Invalid/non-finite signal state resets only this module. Held becomes zero.

## Verification

- `test_spectral_freeze.mjs`: 44.1/48/96 kHz; Live/dry latency, capture sustained
  after source silence, retained approximately 440 Hz pitch, stereo scaling,
  one-sample Recapture, release, Decay-mode T60 fade, silent capture, no memory growth
  and local non-finite recovery. All six sizes retain correct dry latency;
  held-tone pitch survives remapping, counted Recapture requests reach DSP,
  Capture Blend bounds the DC transition slope, Refresh follows live power,
  Snapshot Rate fires hard captures at the requested times, lands at most once
  per hop when the rate is at or above the hop rate (Capture Blend 0), and
  coalesces during a Capture Blend handoff. Additional checks: monotonic decay
  at the 0.05 s T60 minimum, smooth Frozen↔Decay switching with no recapture,
  Live+high-gate holds as Frozen (Decay slider ignored), and Decay's face
  inactive rule outside Decay mode.
- `test_spectral_freeze_graph.mjs`: switch versus wired-gate override, stereo,
  Recapture, real Held output and continued synthesis match direct native processing.
- `test_spectral_freeze_browser.mjs`: actual worklet capture/Held, continued sound
  after source amplitude zero, Live release and desktop/mobile GL presentation.

Listening acceptance is required, particularly on complex held sounds during size
changes and recaptures. Remapping is not lossless: down-sizing reduces spectral
resolution. Capture persistence, spectrum display and transposition remain future
work. No hidden limiter or automatic gain normalization is applied.
