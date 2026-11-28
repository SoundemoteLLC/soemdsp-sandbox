# Plan: Spectral Notcher (one-stop spectral notch / phaser)

Status: queued by Argi 2026-11-28.

## Goal
One spectral effect that covers every notch and phaser style. It works by
attenuating STFT bins at chosen frequencies, so notches can be perfectly deep
and placed anywhere, unlike allpass phasers.

## Spacing modes (each is a different law, none overlap)
1. **Harmonic**: notches at n * f0, tracking the incoming pitch (or a Pitch input).
   Linear spacing that moves with the note. Classic talking comb.
2. **Inharmonic**: notches at f0 * n^(1 + Stretch), still pitch-tracked, but the
   spacing grows or shrinks with n. Stretch = 0 is disallowed here (that would be
   Harmonic); its range excludes 0, so the two modes never coincide.
3. **Octave**: notches at Base * 2^(k / PerOctave). Geometric spacing, not
   pitch-tracked. Phaser-like spread, same count in every octave.
4. **Frequency**: notches at Offset + k * SpacingHz, absolute Hz, never
   pitch-tracked. Linear but fixed. Moving Offset gives a barber-pole style shift
   that Harmonic can't do.

Why they're distinct: Harmonic is linear and pitch-tracked, Inharmonic is
nonlinear and pitch-tracked, Octave is geometric and fixed, and Frequency is
linear and fixed.

## Shared controls
- Sweep: moves all notches together (in the mode's own unit: harmonic phase,
  stretch-relative, octaves, or Hz).
- Count: number of notches.
- Width: bin width of each notch.
- Depth: 0..1; 1 means bins are zeroed.
- Shape: 0..1, continuous morph from hard flat-bottomed notch (0) to soft
  smooth phaser dip (1). Only the dip profile, not a separate mode.
- Invert: bipolar -1..+1, continuous. -1 = full notches, 0 = flat (no effect),
  +1 = full peaks (keeps only the notched bands).
- Spread: per-notch independent motion (detuned sweep rates), the "alien"
  multi-notch growl.
- Drift: bipolar -1..+1, continuous (not a switch). Endless sweep rate:
  0 = static, + = notches rise forever, - = fall forever. Barber-pole / Shepard
  style: notches wrap around the range and fade in at one edge while fading out
  at the other, so there's never an audible jump. Works in every spacing mode, each in
  its own unit (harmonic phase, stretch-relative, octaves, Hz). Combine with
  Spread for notches drifting at different endless rates.
- Mix.

## Curves (per-notch shaping across notch index; each a bipolar -1..+1 curve amount)
- Spread curve: pulls notches closer together or pushes them farther apart
  along the index (bunch low / bunch high), on top of the mode's spacing law.
- Depth curve: per-notch depth along the index.
- Width curve: per-notch width along the index.
- Tilt curve: depth versus frequency in Hz (not index): notch lows hard and highs gently, or
  the reverse.
- Drift curve: per-notch endless drift rate along the index (low notches crawl,
  high notches race, or the reverse).

## Extra continuous controls
- Resonance edge: 0..1, adds small peaks on both shoulders of each notch for a
  metallic zing.
- Pitch glide: 0..1, how fast Harmonic/Inharmonic notches catch up to a new
  pitch (instant to slow swoop).
- Stereo offset: bipolar -1..+1, shifts L notches up and R notches down (or the reverse).
- Envelope follow: bipolar -1..+1, input loudness pushes Sweep and Depth
  (negative closes on loud notes).
- Count morph: Count is continuous; the newest notch fades in by the fractional
  part instead of popping.

## No switches
Every control except the spacing-mode selector is continuous (0..1, bipolar,
or ranged). No on/off toggles.

## Pitch source (Harmonic and Inharmonic only)
A Pitch input; if it's unpatched, a simple bin-peak f0 estimate. The control is
hidden or ignored in Octave and Frequency modes.

## Rules
- Parameter definitions are the only source of limits.
- Event-driven UI, no tooltips, leave text boxes as HTML.
- Display: one notch marker per notch over a 1:1 pixel-honest spectrum.
- Bump ?v= cache-busts.

## Testing (scope rule)
Test only this module: one sweep per mode, plus Depth=1 to confirm true zeros
Drift at +1 and -1 for 20 s each to confirm no wrap clicks, and Inharmonic with Stretch near 0 to confirm it can't equal Harmonic. Run each test once,
re-run only failures, 15-minute time box. No full patch or module sweeps.

## Testing scope
- Test only the touched files and their direct dependents. Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- No REAPER. 15-minute time box. Commit, then stop after reporting.
