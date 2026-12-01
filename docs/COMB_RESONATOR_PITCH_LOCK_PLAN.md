# Comb Resonator: pitch-locked mode — plan

Status: **plan only, nothing built** (written 2026-12-01, MasterBot).
Scope: the main **Comb Resonator** (`combResonator`, native type 66,
`native_modules/comb_resonator/comb_resonator.cpp`). **Comb Pluck is out of
scope and is not touched** by any stage below (see "What Comb Pluck does and
does not get").
Argi's words (2026-12-01): "i want a plan for doing pitch locked comb
resonator, i want the main comb resonator updated, im trying to figure out the
comb pluck, because it's getting bloated and i don't like using it, so just for
now let's work on the comb resonator."
The REAPER plugin is **not** touched (it only changes with Argi's permission).

## 0. What the attachment is

The attachment is a single-file browser lab, "Pitch-Locked Comb Resonator &
3-Exciter DSP Lab" (HTML + a Web Audio ScriptProcessor). Argi tried it (the DSP
was written with Gemini) and **likes how it sounds**. He said to ignore all its
UI and treat it as a **code cheat sheet**: its DSP is the reference for how
pitch lock should work and sound. We adapt that DSP to our library and module
conventions; we do not port its page.

The DSP in the lab (everything below is what the plan keeps, changes or drops):

| Lab piece | What it does | Plan |
|---|---|---|
| Loop | `y = x + g * LP(delay(y, D))`, one-pole LP inside the loop, exciter `x` added in. Same topology as our Feedback comb. | Keep. |
| Damping, "locked" | LP cutoff `fc = f0 * m`, `m = 48 * (1.35/48)^damping` (48x f0 bright .. 1.35x f0 dark), pole `a = exp(-2 pi fc / fs)`, Damping 0 = LP bypassed. So the number of partials that survive per wavelength is the same on every note. | **Adopt.** Today's pole is `damping^2` in samples, so it is a *fixed Hz* cutoff and the timbre changes with the note. |
| Phase-delay compensation | exact phase delay of the loop LP at f0: `theta = atan2(a sin w0, 1 - a cos w0)`, `tau_lp = theta / w0`; read delay = `fs/f0 - tau_lp`. | **Adopt**, extended to every other delay in the loop (section 3). |
| Fractional delay | 4-point cubic Lagrange (FIR, no state). | **Adopt** for Locked (reasons in section 3.3). |
| Decay | per-pass gain `G = 0.001^(1/cycles)` (T60 in cycles, 35..950) or seconds (0.2..4 s), divided by the LP magnitude at f0 so the *fundamental* rings for the asked time whatever Damping is. | **Adopt** the compensation; Decay is a T60 (section 4). Cycles mode: decision D2. |
| Polarity | feedback sign +/-1, same delay length. | Adopt with a tuning fix (D3: the lab's "-" sounds an octave low). |
| Exciters | three single-cycle bursts of length `T0 = 1/f0` fed in once: 0->+1 ramp, -1->+1 ramp, "Center-Edge Trisaw" (0->+1, jump +1->-1 at p, -1->0). | **Not in the module.** Comb Resonator stays audio-in. Reproduced by a demo patch (section 10). |
| Clamps | loop value clamped to +-2.5, output to +-1 and scaled 0.46. | **Drop.** That is fake clipping. Our loop is unbounded with the non-finite reset (comb_core.h). |
| UI | piano, scopes, sliders | ignored |

Numbers for the lab's default sound, used as the reference preset in the tests:
Damping 0.35 gives `m = 13.8` (fc = 13.8 x f0); Decay 0.52 gives 195 cycles,
T60 = 0.886 s at A3 (220 Hz).

## 1. Why: what today's module does (measured, not guessed)

The Comb Resonator uses `comb_core.h`: Thiran allpass on the fraction of
`D = fs/f`, one-pole loop LP with pole `damping^2`, `g = exp(-D/(tau fs))`.
Nothing compensates the loop LP's phase delay or its loss, and the LP corner is
fixed in Hz. I computed the exact open-loop phase of that structure at 48 kHz
(analysis only, no audio: the fundamental is where the loop phase is -2 pi) and
the detune of the fundamental in cents:

| Damping | 41 Hz | 110 | 220 | 440 | 880 | 1760 | 3520 | 7040 |
|---|---|---|---|---|---|---|---|---|
| 0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | -0.1 | -0.9 | -4.8 |
| 0.35 | -0.2 | -0.6 | -1.1 | -2.2 | -4.4 | -8.8 | -17.6 | -33.5 |
| 0.70 | -1.4 | -3.8 | -7.6 | -15.1 | -29.9 | -57.2 | -100.0 | -138.7 |

(negative = flat). So with any Damping the comb is audibly flat on high notes
(100 cents at 3.5 kHz, Damping 0.7), and the amount depends on the note. Also:

- The LP magnitude at f0 at Damping 0.7 is 1.000 at 110 Hz but 0.847 at 3520 Hz
  and 0.634 at 7040 Hz, so **Decay is not the decay you hear** on high notes.
- The Thiran allpass alone (Damping 0) is accurate to about 1 cent up to 3.5 kHz
  but 8 cents flat at 7 kHz. It is also a recursive filter: changing its
  coefficient while it runs (ƒ gliding) is not click-free.
- `comb_feedback_gain` (one `exp`) and `comb_hp_coef` (one `exp`) run on every
  sample on every stereo lane. That is today's cost floor (section 8).

The lab's recipe fixes the first three. The lab's Lagrange read with its LP
compensation measures within 0.02 cents up to 3.5 kHz and 0.6 cents at 7 kHz
(same analysis); the plan's extra correction pass makes 7 kHz exact.

## 2. What "pitch-locked" means here

One sentence: **the loop's total phase delay at the resonant frequency is
exactly one period (or half a period for "-"), so the lowest resonance sits on
the note to a fraction of a cent, whatever Damping, Decay and the note are.**

Definition of the loop at the note `f0` (Hz) with `w0 = 2 pi f0 / fs` and
`T = fs / f0` samples:

```
total loop delay at f0 =   D_read          (integer tap + fractional part)
                         + (interp phase delay at f0 - mu)   (tiny for Lagrange)
                         + tau_lp(f0)      (loop damping LP, exact, atan2)
                       =   T          for "+"  (and Feedforward "+")
                       =   T / 2      for "-"  (D3)
```

Locked means we solve that equation for `D_read` every time `f0`, Damping or
the sample rate changes (not every sample if nothing changed), and we also
solve the **gain** so that one pass at f0 has gain exactly `G` (section 4).
Everything the lock needs is a function of `(f0, Damping, Decay, Hold,
Polarity, Topology, fs)`; no state, no feedback into the solve.

Things the lock deliberately does **not** claim: partials above f0 are not
exactly harmonic (LP and interpolator phase delay varies a little with
frequency; section 3.4 puts numbers on it), and the Low Cut highpass is outside
the loop so it never moves the pitch (already true today).

## 3. DSP design

### 3.1 Inputs and priority (reuse, no legacy aliases)

Same rule as **Spectral Notcher** (commit 8e0b17c0): **ƒ first, then Pitch,
then the Frequency knob.**

- ƒ wired: absolute Hz, replaces everything.
- else Pitch (♯/♭) wired: MIDI note, A4 = 69 = 440 Hz, `soemdsp::math::midi_to_hz`
  (`library/include/soemdsp/math/midi_hz.h`). Same law as the Notcher; it does
  not use Freq Ref (the Notcher does not either).
- else the **Frequency** knob (Hz, with its MOD), as today.

Jacks: `inputs: ["In", "Left", "Right", "Pitch", "f"]`, labels
`{ In: "Mono", Pitch: "♯/♭", f: "ƒ" }`, label aliases
`{ Mono: "In", "ƒ": "f", "♯/♭": "Pitch" }` exactly as the Notcher (those map the
jack stamp to the key; they are not legacy). **No other aliases.** APP_POLICY
Pitch convention: ♯/♭ then ƒ, adjacent (the pitch-family order rule).

Engine: `process_comb_resonator` already reads `kPortPitchCv` into `g.mixPitch`
and passes it to `resolve_osc_hz`, which ignores it (pitch tracking was retired
on Hz modules). The plan adds one small helper next to `resolve_osc_hz`
(`resolve_f_pitch_knob_hz`: ƒ, else `midi_to_hz(Pitch)`, else knob, then
`clamp_hz_nyquist`). The Notcher keeps its own copy in
`spectral_notcher.cpp` (`applySources`); this plan does not touch the Notcher.
Moving both onto one library helper afterwards is a separate small job.

The Hz policy line ("Frequency and ƒ are absolute Hz, they do not track `pitch`")
is the reason Hz modules had no Pitch jack. Adding ♯/♭ here follows the
Notcher precedent Argi chose; APP_POLICY gets one sentence in the same commit.

ƒ <= 0 or NaN on a wired jack (what Keyboard sends after note-off still has to
be checked in stage 3): keep the **last valid Hz** so the ring is released at
its own pitch instead of snapping to the 10 Hz floor (D6).

### 3.2 The solve (one function, library)

New header `library/include/soemdsp/filter/comb_lock.h` (additive; `comb_core.h`
is unchanged, which keeps Comb Pluck bit-identical). One pure function:

```
struct CombLock { double dRead; int dInt; double mu; double c0,c1,c2,c3;
                  double lpPole; double g; double dTrap; double tauLp; double passGain; };
CombLock comb_lock_solve(double f0, double fs, double damping, double decay,
                         int hold, int polarityMinus, int topologyFF, int capacity);
```

Steps (the lab's math plus the generalisation):

1. `f0` clamped to Nyquist and buffer limits (DSP-side clamp, not a limit on
   the knob; the knob's min/max stay in the parameter definition).
2. Target total delay `Dtot = T` (+) or `T/2` (-).
3. Loop LP: `fc = min(0.46 fs, f0 * m(Damping))`, `m = 48 * (1.35/48)^Damping`,
   `a = exp(-2 pi fc / fs)`; Damping 0 = LP exactly off (pole 0).
   Complex response `Hlp(w0)`; `tau_lp = -arg(Hlp)/w0` (the lab's atan2).
   Feedforward has no loop LP: `tau_lp = 0`.
4. `D_read = Dtot - tau_lp`; `dInt = floor(D_read)`, `mu = D_read - dInt`;
   Lagrange taps `c0..c3` (formulas in the lab, nodes -1,0,1,2).
5. One correction pass: the cubic's own phase delay at w0 is `mu + eps(mu, w0)`
   with `|eps| < 0.02` sample at 0.25 fs; subtract `eps` from `D_read`
   and recompute `dInt/mu/c0..c3` once. (Measured: the 7 kHz note goes from
   -0.6 cents to 0.00, and the 14 kHz note from +9..10 cents to -1.6.) Two
   lines, no iteration to convergence.
6. Gain: section 4.
7. DC-trap window: `dTrap = Dtot` (the true loop period), **not** `D_read`.
   The trap is exact for partials that are periodic over its window; with the
   LP compensation `D_read` is shorter than the period, so using it would leave
   a trace of the fundamental in the mean.

Minimum read delay: the 4-tap read needs `dInt >= 2` (taps at `dInt-1 ..
dInt+2`, `1` is the freshest written sample), so `D_read >= 2`. That is `f0`
up to about 0.4 fs for "+" (the engine's own clamp is 0.499 fs) and about 0.2 fs
for "-" (T/2). Above that the delay
sits on its floor and the pitch stops following. It is physics, not a limit we
add, and the display shows it (section 7).

### 3.3 Interpolator: why 4-point Lagrange, and what it costs

Lab choice, and Argi likes the sound. Properties measured at 48 kHz:

| | phase-delay error, mu = 0.5 | magnitude, mu = 0.5 |
|---|---|---|
| 4-pt Lagrange | 0 samples (exact at mid), <= 0.018 samples at 0.25 fs for mu = 0.25 | 0.00 dB at 0.05 fs, -0.15 dB at 0.15 fs, -1.07 dB at 0.25 fs, -2.2 dB at 0.3 fs, **per pass** |
| 1st-order Thiran (today) | +0.003 samples at 0.05 fs, +0.09 samples at 0.25 fs | 0 dB (allpass) |

- Lagrange is FIR: no state, so a gliding `D` is click-free; Thiran's
  recursive state clicks when its coefficient moves (section 5).
- Its droop is a little extra damping on high partials that depends on `mu`
  (note-dependent). It is small below 0.15 fs (0.15 dB per pass at worst), so
  for the musical range it is inaudible; at the top of the spectrum it adds to
  Damping. This is a real trade-off, called out, not hidden.
- Alternative, a tuned allpass: `a = sin(w0 (1 - tau)/2) / sin(w0 (1 + tau)/2)`
  makes the allpass phase delay exactly `tau` **at f0** for any f0 (I checked it
  numerically to 1e-6 samples); flat magnitude. Cost: not click-free when `a`
  moves, and its phase delay drifts at the partials (with today's Damping 0.35
  LP, a 3.5 kHz note has its 4th partial 6.9 cents flat and its 3rd 2.1 flat;
  the Lagrange version with the lab's Damping 0.35 is +1.6 / +1.5 sharp). Kept
  as the fallback if the droop is ever audible; the stage-2 harness prints both
  so we can look at them instead of arguing.

### 3.4 What stays un-locked (honest list)

Only the **fundamental** is locked. The loop LP's phase delay shrinks as the
frequency rises, so a delay compensated at f0 puts the partials above it a
little **sharp**. Measured with the Lagrange read, LP compensation and the
correction pass (48 kHz, cents sharp, partials 2 / 3 / 4):

| Damping | note | 2nd | 3rd | 4th |
|---|---|---|---|---|
| 0.35 (m = 13.8, the lab's default) | 110 .. 880 Hz | +0.1 | +0.3 | +0.5 |
| 0.35 | 3520 Hz | +0.7 | +1.5 | +1.6 |
| 1.0 (m = 1.35, darkest) | 110 .. 1760 Hz | **+42** | **+72** | **+92** |

So a moderately damped comb is harmonic to under a cent, and a very dark one
is deliberately stretched (the 2nd partial a quarter-tone sharp). That is what
the lab does too, and it comes from the one-pole loop filter, not from the
lock. It is a listening item for stage 6, not something to "fix" by
detuning the fundamental.

- Notes above about 0.2 fs have no room for partials anyway.
- At high notes the clamp `fc <= 0.46 fs` removes the bright end of the
  Damping range (at `m = 48` fc hits the clamp above 460 Hz); a high note cannot
  have 48 harmonics below Nyquist.

## 4. Feedback, Damping and Decay

**Decay becomes a T60** (seconds for the ring at f0 to fall 60 dB) in Locked
mode. Today's Decay is "seconds to 1/e", i.e. tau = T60 / 6.908. The key stays
`decay`; the definition's tooltip text and unit label change (D2).

Per-pass gain at f0 that gives that T60:

```
G = 10^( -3 / (T60 * f0) )            one pass takes 1/f0 s
g = G / ( |Hlp(w0)| * |Hinterp(w0)| ) the loop gain we apply
Hold: G = 1 - 1e-12                   (T60 = infinity at f0)
```

This is the lab's "divide by the filter magnitude at f0". Effect: **Damping
only changes how fast the partials above f0 die; it no longer shortens the
fundamental, and Decay holds at every pitch.** Seconds already mean the same
wall-clock time at every note; the compensation is what keeps them true when
Damping or pitch changes.

Is `g` safe? For "+" the feedback teeth are at k f0 and `g |H(k f0)| <=
g |H(f0)| = G < 1`; DC is the only other tooth and the DC trap makes its loop
gain `g/2`, so we need `g < 2`. With the lab's Damping range (`m >= 1.35`,
`|H(f0)| >= 0.8`), `g = G / 0.8 <= 1.25`: **no gain cap is needed**. Keep one
invariant assert `g < 1.9` (a stability invariant, not a loudness limit); if the
Damping range is ever widened, the bound has to be re-derived. For "-" the
teeth are the odd harmonics and DC is not a tooth, so there is no extra bound.
The lab's `min(0.9982, ...)` cap is dropped: it silently defeated the Decay at
dark settings (its 950-cycle decay became about 30 cycles at the darkest
Damping).

No clipping anywhere: loud input or Hold may ring as loud as it likes; the only
guard stays `comb_nonfinite_reset`.

Decay "cycles" mode (T60 as a count of periods, the lab's 35..950 cycles): not
in v1 (D2). A cleaner future form than a second unit is one **Decay Track**
amount (0 = seconds, 1 = cycles); only if listening asks for it.

## 5. Behaviour when the pitch changes

- ƒ / Pitch / knob change -> `comb_lock_solve` runs again (event-driven: only
  when the resolved Hz, Damping, Decay, Hold, Polarity, Topology or fs differ
  from the cached solve; no timer, no per-sample branch on "is it modulated").
- `D_read` moving = the read tap moves through the stored ring. With the FIR
  Lagrange read that is a smooth pitch bend of the ring (like changing a
  string's length), no click from the interpolator. A **step** (new MIDI note on
  ƒ) is a jump of the tap: the ring that is already in the loop (period T1) is
  read back at T2, which gives a short burst of the old pitch fading as the
  loop rebuilds. That is the same as any comb retune and is also what today's
  module does; it is not a regression.
- Option, decide after listening (D5): a **Glide** param (ms, default 0 = the
  step above) that slews `log2(f0)` before the solve, so octaves take the same
  time at every pitch. Not in v1.
- LP pole and gain follow f0 (they are functions of it), so a gliding note keeps
  the same timbre per wavelength; the ring's level changes only through `G`.
- Free <-> Locked toggle (stage 3 only): same buffer, law changes, no reset.

## 6. Polarity, odd harmonics, Feedforward

- "+" : resonances at k f0 (all harmonics). `D = T`. DC trap on, as today.
- "-" : negative feedback gives resonances at odd multiples of **half** the
  delay's frequency. Today (and in the lab) the delay is T, so "-" sounds an
  **octave below** ƒ with odd partials (f0/2, 3f0/2, ...). For a pitch-locked
  module that is surprising. Plan: in Locked, "-" uses `Dtot = T/2`, so the
  resonances are f0, 3f0, 5f0 (closed-pipe / clarinet colour) and the note you
  asked for is the note you hear (D3). No DC trap for "-" (the loop already
  cancels DC every pass, as today).
- Feedforward ("+"): peaks at k f0 with `D = T` and the same interpolator
  compensation (no loop LP). Feedforward "-": `D = T/2` so peaks sit at f0, 3f0,
  5f0 and notches at 0, 2f0, 4f0. Depth, Damping and Decay behave as today (Depth
  FF only; Damping/Decay FB only).
- Hold: section 4.

## 7. Displays: chances to *show* it

All GPU lines through `gl-line-renderer.js`, drawn from the math (as the
existing decay view is), 1:1 with what the DSP does, no timers, no
`title=`. Argi learns by seeing and hearing, so these are the useful ones, in
order of value:

1. **Response (comb teeth) with a ƒ line.** Magnitude of
   `1 / (1 - g H(w) e^{-jwD})` on a log-frequency axis, with a vertical line at
   the note and a **cents readout** between the first tooth and the line. In
   Free the tooth is visibly off the line on high notes; in Locked it sits on
   it. This is the picture of "pitch lock".
2. **Taps.** Left: the impulse response as stems at 0, T, 2T, ... (height
   `g^k |H|^k`, with the LP smear). Right (zoomed on one tap): the four Lagrange
   coefficients `c0..c3` at the current `mu`, plus `D_read` and `tau_lp` as
   numbers. Shows what "fractional delay with compensation" is.
3. **Phase.** Unwrapped loop phase vs frequency, with the -2 pi k crossings, the
   Free curve and the Locked curve overlaid: Locked crosses exactly at f0. The
   most direct display of the compensation.
4. **Poles (later).** z-plane: the first 8 resonant poles at angle
   `2 pi k f0 / fs`, radius `(g |H(k f0)|)^(1/T)` per sample, plus the LP pole
   on the real axis and the Feedforward zeros on the unit circle. Teaches why
   Damping fades upper partials faster.
5. The existing **decay view** (`pluckHitFace`) stays the default face and gets
   the Locked law (T60 axis, -20/-40/-60 dB ticks, top-partial curve). It also
   marks the case where the delay is on its 2-sample floor (pitch not
   tracking) and shows the achieved T60.

Rules kept: knob values only for the static curves (no wired ƒ, as the file
header says, 2026-11-17); a live ƒ marker would be a separate, opt-in trace like
Comb Pluck's. `pluck-hit-display.js` is **shared** with Comb Pluck and Mode
Ping: edits branch on `type === "combResonator"` only, and stage 5 re-checks
that the other two render the same as before. Duplicated math between native
and the display is a divergence risk (APP_POLICY, no diverging versions): a test
compares the display's numbers with the native solve.

## 8. CPU cost and cost badges

- Today per sample per lane: Thiran (a few flops), LP, `exp` in
  `comb_feedback_gain`, `exp` in `comb_hp_coef`, DC trap (O(1)), divide in
  `comb_delay_samples`.
- Locked adds a 4-tap read (4 loads, 3 mul-adds, wrap handling) per lane per
  sample, replacing the Thiran. The solve (`exp`, `sincos`, `atan2`, `exp10`) runs
  **once per node** (not per lane) and **only when its inputs changed**, so with
  static knobs and unwired ƒ it costs nothing per sample, and a stage-0 cache
  also removes today's two `exp` per lane per sample (bit-identical results
  from identical inputs).
- Worst case: ƒ or Pitch moving every sample = one solve per sample per node.
  Budget (measured in stage 0 and stage 3 with the wasm harness, goal): static
  <= today; ƒ moving <= 2x today. If it misses, the first cut is solving every
  N samples with linear interpolation of `D_read`; the second, a cheaper `atan2`
  (the LP phase delay has a closed form). Both are mechanical, but do not do
  either unless the measurement says so.
- Memory: unchanged (one pool block of 23048 floats per lane; "-" needs half the
  delay). The memory-reservation work discussed separately is not part of this.
- **Debugger cost badges** (`constraint: "cpu" | "ram" | "gpu"` on a parameter
  definition): mark **Tuning** (stage 3 only) `constraint: "cpu"` (the per-sample
  solve when ƒ moves). Do **not** mark Frequency or Decay (delay length and
  time are not CPU cost, APP_POLICY). No `ram` marks. New display modes: `gpu`,
  matching what other line faces get today. If a Glide param is added later,
  badge it `cpu`.

## 9. Parameters, jacks, patch compatibility

Final shape (after stage 6):

| Item | Key | Notes |
|---|---|---|
| Jack | `Pitch` (♯/♭) | new, before ƒ |
| Jack | `f` (ƒ) | existing |
| Frequency | `frequency` | unchanged range from the definition (10..20000, mid 110) |
| Decay | `decay` | now T60 in Locked (D2); range stays from the definition |
| Hold, Damping, Low Cut, Topology, Polarity, Depth, Amplitude | unchanged keys | Damping law changes in Locked (section 3.2) |

Interim (stages 3..5): one extra choice `tuning` = Free | Locked (stable keys,
persisted by key not index per APP_POLICY), **default Free**, so every saved
patch sounds as it does now while we A/B. Face: one `choices` row "Free /
Locked". Engine slot: a spare generic Control (the module already reuses
`timingMode`, `mode`, `stages`, `shape`, `width`, `hpfFrequency` for its own
keys; `native-graph.js` has the push list; `process_comb_resonator` and
`comb_resonator.cpp` signature get one `tuning` int; version 3 -> 4; metadata
JSON mirrors the definition's limits).

APP_POLICY section 1: **no legacy helpers, no migrators, no dual keys**.
Therefore `tuning` is a development switch, not a compatibility layer, and the
end state is **one law**: stage 6 makes Locked the only law and deletes the
`tuning` param and the Free path in the same commit. After that, saved patches
that use Comb Resonator sound different on purpose (Decay is T60, ~7x shorter
for the same number; Damping meaning changed; the pitch is now right) and the
Architect re-tunes them. Patches on disk that use it: `patches/acoustic/bass1.json`
.. `bass3.json`, `bass4shader.json` (acoustic/ is left alone by agents),
`patches/game/guitar pluck.json`, `patches/game/solve the aliasing.json`,
`patches/foley/gotsound.json`, and `tests/fixtures/view-real-*.json`. Patches
already carry `paramMeta` copies (tooltip text, mid, smoothing); the definition
stays the only source of limits and the engine ignores saved limits.

Definitions carry per-control `tooltip` text as documentation fields (the
repo convention, COMB_PLUCK_PLAN says to fill them); no hover pop-ups and no
`title=` attributes are added anywhere.

## 10. What Comb Pluck does and does not get

- Comb Pluck is untouched: `comb_core.h` keeps every existing function with its
  current behaviour (the new header is additive), `comb_pluck.cpp` is not edited,
  its output is bit-identical (stage-0 golden hash re-checked after stage 3).
- Side effects, for whoever works on Pluck next: its tooltip says Decay is "the
  same law as Comb Resonator" (tau); after this it is not. The comment "both
  ring identically" in `comb_core.h` stops being true. Only when Argi decides
  Pluck should adopt the lock does it get `comb_lock.h`.
- Worth bringing over in a **cleaner form**: nothing in code. The part of
  Pluck's "tap" idea that matters, a one-period exciter that cannot flange the
  loop, is exactly the lab's exciter, and it already exists as parts: the
  PolyBLEP oscillator has **Cycle = Single trigger** (one cycle per Reset hit) and
  the Comb Resonator's DC trap makes the unipolar 0->+1 exciter safe. So the
  demo is a **patch**, not a feature: Keyboard (ƒ, Gate) -> PolyBLEP (ƒ, Single
  trigger, Reset = Gate) -> Comb Resonator (ƒ). The lab's third shape
  (Center-Edge Trisaw) has no oscillator equivalent; if Argi likes it, it is a
  candidate **oscillator waveform**, not a comb feature. That keeps the
  resonator a strict effect and keeps the bloat out.

## 11. Stereo

Unchanged routing (`soemdsp/routing/stereo_route.h`): one independent comb per
running lane (Mono / Left / Right), each with its own buffer, LP state and DC
trap. The **solve is shared** by the three lanes (same ƒ / Pitch / knobs for the
whole node), computed once per sample (or once per change) and passed to the
lane calls, so stereo costs three reads, not three solves. Left+Right with the
same input must give identical outputs in Locked (test). Outputs Mono / Left /
Right and the "Mono = average when running separately" rule are unchanged.

## 12. Staged implementation and test points

Rules for every stage: edit only what the stage touches; **one** targeted run,
within a 15-minute box; no full patch or module test suite without Argi's
permission; Argi does not do audio testing, so every check below is a
headless number (the wasm harness in `scripts/test_graph_engine.mjs`, section
5a already runs Comb Resonator headless). Rebuild wasm before committing it (the
tree has others' leftover wasm). Bump the `?v=` cache-busts of every JS file
touched. No push without Argi. Do not touch `patches/acoustic/` or the `diag_*`
scripts, `patches/init.json`, or other agents' uncommitted hunks.

**Stage 0 — baseline and a free speed-up (no sound change).**
Capture goldens from the current wasm: impulse and a 1 kHz noise burst through
Comb Resonator for (f, Damping, Decay, Topology, Polarity, Hold) in a small grid
(include Comb Pluck and Mode Ping as controls). Move the per-sample `exp`
calls behind a per-node cache keyed on their inputs.
Test: outputs **bit-identical** to the goldens (Comb Pluck too); a timing line
for static and moving-ƒ cases is the cost baseline.

**Stage 1 — ƒ / Pitch / Frequency priority (no DSP change).**
Pitch jack, helper, engine wiring, definition, one APP_POLICY sentence.
Test: ƒ wins over Pitch and knob; Pitch 69 = 440 Hz equals ƒ 440 equals knob 440
(identical output); Pitch 57 = ƒ 220; unwired = knob; NaN/negative ƒ keeps the
last Hz (D6); Free output still equals the stage-0 goldens when only the knob is
used.

**Stage 2 — the lock core, offline (library only).**
`comb_lock.h` plus a node/C++ harness that prints, for f0 from 30 Hz to 0.3 fs
and Damping 0, 0.35, 0.7, 1: detune of the fundamental in cents, per-pass gain
at f0, achieved T60, `D_read`, `mu`; and the same for the tuned-allpass
alternative.
Test: |detune| < 0.5 cent everywhere up to 0.15 fs and < 2 cents up to 0.3 fs
(measured with the correction pass: 0.00 at 7 kHz, -1.6 at 14 kHz);
`g < 1.9` always; achieved T60 within 3 % of Decay for "+" and "-"; Hold gives
`G` = 1 - 1e-12 at f0 and partials still decay. This is the table that goes into
the doc as "built".

**Stage 3 — wire Locked behind `tuning` (default Free).**
`comb_resonator.cpp`, engine, push list, definition + face row, `cpu` badge.
Test, through the real wasm: Free = stage-0 goldens (bit-identical); Locked:
FFT peak of the impulse response within 1 cent of ƒ at 110, 440, 1760, 7040 Hz
for both polarities and Damping 0 / 0.35 / 0.7; Feedforward peaks/notches at the
predicted frequencies; measured T60 vs Decay (fundamental, Goertzel envelope);
Left/Right identical for identical input; no NaN/inf for ƒ stepping 100 Hz ->
10 kHz and back; Comb Pluck and Mode Ping goldens unchanged. Also check what
Keyboard `ƒ` outputs after note-off, for D6.

**Stage 4 — pitch-change behaviour.**
Step and glide tests (ƒ ramp over 50 ms, step): no NaN/inf, bounded click metric
(max sample jump relative to the ring level) recorded; decide D5 from the
numbers; if Glide is added, its test is that an octave takes the same time at
110 Hz and 1760 Hz.

**Stage 5 — displays.**
Response, Taps, Phase (Poles later) as `displayModes` on the existing face; the
decay view moves to the Locked law. Test: the display's numbers (first tooth
position, `D_read`, `tau_lp`, achieved T60) equal the native solve to 1e-9 for a
grid of settings; Comb Pluck and Mode Ping faces render unchanged; GPU-only,
no DOM text beyond the existing readout style.

**Stage 6 — listening pass, then one law.**
Argi (or a short A/B he asks for) plays the lab's sweep E2, B2, E3, B3, E4, B4,
E5 through the demo patch (section 10) in Free vs Locked. If he approves: make
Locked the only law, delete `tuning`, the Free path and the stage-3 branch;
update definition text, `module_faces_inventory.json`, and bump the engine
version; hand the 7 patches to the Architect. If he does not: the switch stays
off by default and nothing is lost.

## 13. Decisions only Argi can make

- **D1 Replace or keep both?** Recommended: develop behind `tuning`, then make
  Locked the only law (policy: one code path); old patches change on purpose.
  Alternative: keep Free as a permanent musical mode (two laws, one extra
  switch).
- **D2 Decay.** Recommended: T60 in seconds (same key `decay`, same range, the
  default becomes ~7x shorter than today's tau=1 s). Alternatives: keep tau
  (1/e); add the lab's cycles mode later as a Decay Track amount.
- **D3 Polarity "-" pitch.** Recommended: it sounds **at ƒ** (half-length delay,
  odd harmonics), the lab's and today's behaviour is an octave lower. Argi says
  which he wants.
- **D4 Damping law.** Recommended: the lab's `48x .. 1.35x` of f0, exponential,
  with exactly zero = LP off. One thing to listen for: the step between Damping
  0 and just above 0 (0 is off, 0.001 is already a 5 kHz LP at 110 Hz). If
  automation from 0 shows a step, switch to a law that tends to infinity at 0
  (e.g. `m = 1.35 / Damping`), and the plan changes only the mapping.
- **D5 Pitch step vs glide.** Recommended: no Glide param in v1; add it only if
  stage 4 shows steps are unpleasant.
- **D6 ƒ <= 0 (no note).** Recommended: keep the last valid pitch so releases
  ring at their own note.
- **D7 Interpolator.** Recommended: 4-pt Lagrange (the sound Argi likes);
  the tuned allpass is the fallback if the high-partial droop is ever heard. The
  stage-2 numbers settle it; no decision needed unless he hears a difference.
- Questions about other bots' work (the Notcher's shared helper, Comb Pluck's
  future, patches/acoustic) are for Argi to take to the bot in charge (Badger,
  Misty, Sandy or Moth); this plan does not ask them.
