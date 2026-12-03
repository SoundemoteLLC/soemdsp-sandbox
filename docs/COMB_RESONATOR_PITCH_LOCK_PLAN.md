# Comb Resonator: pitch-locked mode — plan

## Authoritative decision update (2026-12-03)

### Deferred experiment: short symmetric FIR loop damping

Status: **planned only; do not implement until Argi returns to this experiment.**

Goal: audition FIR loop loss against the current IIR, keeping the current
IIR sound available and unchanged as the reference. No automatic replacement.

1. Capture a small native reference set: transient inputs, several notes,
   both polarities and the current IIR settings. Keep this experiment inside
   Comb Resonator; do not modify Comb Pluck or shared `comb_core.h`.
2. Prototype a symmetric three-tap FIR `[a, 1-2a, a]`, initially with
   `0 <= a <= 0.25`. Its known one-sample delay can be deducted from the loop;
   the symmetric magnitude is nonnegative over the sampled band in this
   range. This is a brightness/loss-shape control, not an invented Hz cutoff.
3. Optionally compare a five-tap FIR formed by convolving that kernel with
   itself. It has a known two-sample delay and stronger high-frequency loss.
   Keep coefficient sums normalized and verify the loop filter does not
   amplify any frequency. FIR alone is not a proof that the full feedback
   system is stable; include the existing DC correction in that analysis.
4. Account for the full loop delay, polarity and fractional interpolation.
   Check high-note delay-budget limits explicitly instead of hiding them.
   Linear phase is not zero latency, and the complete resonator remains IIR.
5. Do not label a short-kernel brightness control as Cutoff Hz unless an
   actual cutoff specification is implemented and verified. Establish the
   control design through listening before adding permanent UI controls.
6. Compare tuning, decay spectra, cost and coefficient-change transients
   against the IIR. Test notes, glides and transient excitation. Keep both
   options only if the FIR provides a useful sonic difference.

Acceptance: one bounded native proof, one audition, one local checkpoint and
one report. All displays remain on the existing WebGL/shader path. No plugin
builds, automatic patch rewriting, JS audio fallback or polling timers.

### Current IIR implementation

Latest control revision: percentage Damping is removed. Resonator has
Cutoff in multiples of the fundamental (`cutoffMultiple`, unit x / times);
Comb Filter has Cutoff in Hz (`cutoff`). Both use the standard mid-skew
parameter control. The DSP takes that physical cutoff directly, without the
old exponential percentage mapping, 0-as-bypass branch or 0.46-fs ceiling.
The matched-Z pole approaches identity continuously as cutoff rises; zero
cutoff is the closed end. A comb-local thirteen-term exponential avoids the
general approximation's small step near zero, without changing other DSP.

Cycles is first on the face and is the spawn default. Stored IDs remain
0=Seconds / 1=Cycles; explicit saved modes do not change. Ring is labelled
Cycles, unit #. The existing inactive-control table stripes Decay in Cycles
mode and Cycles in Seconds mode, without disabling either input. Filter's
irrelevant feedback controls are striped in Feedforward too. All updates use
the existing parameter-change contract, not polling. Old percentage values
are not silently reinterpreted as physical cutoff values; no patch files or
legacy aliases were added. Set the new cutoff explicitly when revisiting an
older percentage-based setup.

Revision verification: native/display parity passed for 48 settings / 384
values (maximum difference 0), including closed and very open cutoff values.
Endpoint/monotonicity checks passed. Native rendering verifies multiplier/Hz
equivalence, cycle/seconds equivalence, finite closed/open cases and stable
Free tails. Browser checks verified face choice order [Cycles=1, Seconds=0],
unchanged saved Seconds=0, both inactive stripe states, editable controls,
units # / times / Hz, normal mid skew and nonblank GPU faces. Native versions
are Resonator 6, Filter 2, graph 389. No plugin build was made.

Follow-up split: Comb Resonator is feedback-only and transient-focused, with
no Hold/Topology/Depth controls. Comb Filter owns feedforward/feedback, Depth
and Hold for continuous-signal use. Both still accept arbitrary audio; there
is no hidden transient detector or gate. Resonator adds independent Seconds
and Cycles decay settings (seconds remain the default), and new instances
default to Pitch Lock On. Existing explicit Locked Seconds audio must null
against v4. The mismatched period-mean correction is removed from Free only;
Locked keeps its current sound. No patches or plugin builds are changed.

Split verification: six Locked Seconds impulse renders null bit-for-bit
against v4; four Comb Filter topology/Hold combinations also null against the
old Locked path. Cycles nulls against its equivalent seconds setting at three
frequencies and both polarities. The reproduced Free case (440 Hz, Damping
0.35, Decay 5 s) had a late peak above 1.35 before the fix and 0.0000387
after it. Both types passed real native-graph Pitch/Hz routing and browser
GPU-face checks. The main thread's default module now uses Seconds / Pitch
Lock On; seconds and cycle counts remain separate editable values. Native
versions: Comb Resonator 5, Comb Filter 1, graph engine 388. The native clamp
checker still reports the existing 431 graph-file warnings; no broad clamp
cleanup was attempted as part of this split.

Argi approved dropping exact damped-T60 compensation in favor of a more
acoustically plausible, passive loop. This update supersedes conflicting
historical requirements and acceptance criteria below:

- Decay specifies the undamped loop T60 in seconds, not a promise that the
  damped fundamental will sustain for exactly that duration. Damping and
  interpolation losses may shorten the achieved decay; report that honestly.
- Never divide feedback by the damping/interpolation magnitude to recover
  lost energy. Do not add a hidden feedback cap to rescue that compensation.
- Both Free and Locked use pitch-coupled damping: cutoff follows
  `f0 * 48 * (1.35 / 48)^damping`, subject to the documented Nyquist guard;
  Damping 0 bypasses the loop low-pass. Old fixed-Hz damping is not preserved.
- Both modes use 4-point Lagrange interpolation (D7 approved). Locked
  compensates loop phase delay; Free leaves the damping pitch shift intact.
- Hold bypasses decay attenuation, not damping/interpolation losses. It is
  not an infinite-sustain promise when those losses are present.
- Tests must verify passive feedback and predicted achieved decay including
  losses, not enforce the obsolete 3% damped-T60 agreement with Decay.
- No plugin or Comb Pluck changes are authorized by this update.

Status: **implemented, ready for listening** (2026-12-03). The original
2026-12-01 proposal below is historical wherever the authoritative update
above differs.
Scope: the main **Comb Resonator** (`combResonator`, native type 66,
`native_modules/comb_resonator/comb_resonator.cpp`). **Comb Pluck is out of
scope and is not touched** by any stage below (see "What Comb Pluck does and
does not get").
Argi's words (2026-12-01): "i want a plan for doing pitch locked comb
resonator, i want the main comb resonator updated, im trying to figure out the
comb pluck, because it's getting bloated and i don't like using it, so just for
now let's work on the comb resonator."
The REAPER plugin is **not** touched (it only changes with Argi's permission).

Decided (2026-12-01), details in the sections they affect and in section 13:

- **D1.** Free | Locked is a **permanent** switch. He likes the old pitch
  bending, where damping pulls the pitch flat, and does not want to lose that
  flexibility. A single-law alternative is considered in section 9; it does not
  cover both sounds without a second control, so the switch stays.
- **D2.** Decay is a **T60 in seconds** in both modes (easier to dial in).
- **D3.** Polarity "−" uses a **half-length delay** so it sounds at the same
  pitch as "+". Flipping polarity must not jump an octave. Applies in Free and
  Locked (it already bothered him in the current module).
- **D5.** **No Glide on the Comb Resonator.** The comb just follows its ƒ
  (and Pitch / Frequency) input. If a note should glide, put **Note Glide**
  upstream. Keep click-free interpolation so a moving ƒ does not click
  (section 5).
- **D6.** No special case at 0, and no hold-last-pitch rule. Low ƒ is
  continuous: 0 behaves the same as 0.0001, floored only by the Frequency
  parameter definition's min.

D4 (Damping law) and D7 (interpolator) are still open.

## 0. What the attachment is

### Implementation checkpoint (2026-12-03)

- Native v4: passive pitch-coupled damping in both modes, Free/Locked phase
  handling, four-point Lagrange reads, polarity-minus half-period, seconds
  as undamped T60, no magnitude compensation or added clipping.
- Added Pitch at A440, with wired Hz taking precedence; Frequency's explicit
  definition floor applies to zero/non-finite Hz. Mode changes retain buffers.
- Existing decay face updated; Response, Taps and Phase are curated modes of
  the same GPU renderer. Their static curves follow knob settings, not live
  cables. The decay label is predicted (not a measured guarantee).
- The solver is cached per native lane, not yet shared between the three
  stereo-lane instances. Static controls do not repeatedly solve. No broader
  native object ownership changes were introduced.
- Baseline cache proof: 12 impulse/noise cases plus moving controls were
  bit-identical; unchanged Comb Pluck / Mode Ping control renders passed.
- Native v4 tests passed: finite moving-frequency/hold output, silent Amp 0,
  explicit Hz floor, passive feedback and damping losses. At 440 Hz, measured
  impulse-response frequencies were +Free 436.978, +Locked 440.230,
  -Free 433.530, -Locked 440.087 Hz. These are not claims of sub-0.5-cent
  measured accuracy; the existing DC trap is not included in the simple
  fundamental phase prediction and can contribute a small residual error.
- Real combined-graph test passed: Pitch 69 -> 440 Hz, wired Hz -> 880 Hz
  even with Pitch connected, finite nonzero audio through the comb.
- Display/native comparison passed for 48 settings / 384 values, maximum
  difference 0, using the same native polynomial math conventions.
- Chrome acceptance: Face / Response / Taps / Phase screenshots inspected,
  all nonblank through the real workspace GPU compositor, no page errors.
  This was an isolated in-memory test, not a saved user patch modification.
- Graph and combined WASM rebuilt in a clean temporary worktree. No plugin
  build, no full sweep, no patches edited by this task. Listening approval and
  broader modulation torture tests remain manual acceptance work.
- Clamp checker was run before the engine source commit; it flagged existing
  whole-file debt as well as three local guards. The local guards now carry
  explicit SAFETY reasons. The final changed-file check passed for Comb
  Resonator (one file); that does not audit the already-committed graph file
  or claim a clean repository-wide clamp audit.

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
| Damping, "locked" | LP cutoff `fc = f0 * m`, `m = 48 * (1.35/48)^damping` (48x f0 bright .. 1.35x f0 dark), pole `a = exp(-2 pi fc / fs)`, Damping 0 = LP bypassed. So the number of partials that survive per wavelength is the same on every note. | **Adopt in Locked.** Today's pole is `damping^2` in samples, a *fixed Hz* cutoff, and that (plus the uncompensated phase delay) is the Free sound he wants to keep. D4 is still open for the exact Locked mapping. |
| Phase-delay compensation | exact phase delay of the loop LP at f0: `theta = atan2(a sin w0, 1 - a cos w0)`, `tau_lp = theta / w0`; read delay = `fs/f0 - tau_lp`. | **Adopt in Locked**, extended to every other delay in the loop (section 3). Free leaves this off, so damping can still pull the pitch flat. |
| Fractional delay | 4-point cubic Lagrange (FIR, no state). | **Adopt for Locked** (reasons in section 3.3). D7 is still open if the droop is ever heard. |
| Decay | per-pass gain `G = 0.001^(1/cycles)` (T60 in cycles, 35..950) or seconds (0.2..4 s), divided by the LP magnitude at f0 so the *fundamental* rings for the asked time whatever Damping is. | **Adopt** the compensation in both modes; Decay is a T60 in seconds (D2). No cycles mode in v1. |
| Polarity | feedback sign +/-1, same delay length. | **Do not adopt the same-length delay.** "−" uses a half-length delay so it sounds at the same pitch as "+" (D3). |
| Exciters | three single-cycle bursts of length `T0 = 1/f0` fed in once: 0->+1 ramp, -1->+1 ramp, "Center-Edge Trisaw" (0->+1, jump +1->-1 at p, -1->0). | **Not in the module.** Comb Resonator stays audio-in. Reproduced by a demo patch (section 10). |
| Clamps | loop value clamped to +-2.5, output to +-1 and scaled 0.46. | **Drop.** That is fake clipping. Our loop is unbounded with the non-finite reset (comb_core.h). |
| UI | piano, scopes, sliders | ignored |

Numbers for the lab's default Locked sound, used as the reference preset in the
tests: Damping 0.35 gives `m = 13.8` (fc = 13.8 x f0); Decay 0.52 gives 195
cycles, T60 = 0.886 s at A3 (220 Hz).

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
(100 cents at 3.5 kHz, Damping 0.7), and the amount depends on the note. That
flattening is the **pitch-bending flexibility** Argi wants to keep: it is the
Free law. Locked is the one that takes it out. Also:

- The LP magnitude at f0 at Damping 0.7 is 1.000 at 110 Hz but 0.847 at 3520 Hz
  and 0.634 at 7040 Hz, so **today's Decay is not the decay you hear** on high
  notes. T60 with gain compensation (section 4) fixes that in both modes.
- The Thiran allpass alone (Damping 0) is accurate to about 1 cent up to 3.5 kHz
  but 8 cents flat at 7 kHz. It is also a recursive filter: changing its
  coefficient while it runs (ƒ gliding) is not click-free.
- `comb_feedback_gain` (one `exp`) and `comb_hp_coef` (one `exp`) run on every
  sample on every stereo lane. That is today's cost floor (section 8).
- Polarity "−" uses the same delay as "+", so it sounds an **octave below** ƒ.
  That jump is what bothers him, including in the current module.

The lab's recipe fixes the first three when Lock is on, and D3 fixes the
octave jump in both modes. The lab's Lagrange read with its LP compensation
measures within 0.02 cents up to 3.5 kHz and 0.6 cents at 7 kHz (same analysis);
the plan's extra correction pass makes 7 kHz exact.

## 2. What "pitch-locked" means here

One sentence: **in Locked, the loop's total phase delay at the resonant
frequency is exactly one period (or half a period for "−"), so the lowest
resonance sits on the note to a fraction of a cent, whatever Damping, Decay
and the note are.**

Definition of the loop at the note `f0` (Hz) with `w0 = 2 pi f0 / fs` and
`T = fs / f0` samples:

```
total loop delay at f0 =   D_read          (integer tap + fractional part)
                         + (interp phase delay at f0 - mu)   (tiny for Lagrange)
                         + tau_lp(f0)      (loop damping LP, exact, atan2)
                       =   T          for "+"  (and Feedforward "+")
                       =   T / 2      for "−"  (D3, both modes)
```

Locked means we solve that equation for `D_read` every time `f0`, Damping or
the sample rate changes (not every sample if nothing changed), and we also
solve the **gain** so that one pass at the sounding fundamental has gain
exactly `G` (section 4). Everything the lock needs is a function of `(f0,
Damping, Decay, Hold, Polarity, Topology, fs)`; no state, no feedback into the
solve.

Free uses the same polarity rule (`D = T` or `T/2`) and the same T60 gain
solve, but **does not subtract `tau_lp`**, so the sounding pitch can still go
flat as Damping rises. That is the old bend, kept on purpose.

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
(`resolve_f_pitch_knob_hz`: ƒ, else `midi_to_hz(Pitch)`, else knob, then the
floor and Nyquist clamp below). The Notcher keeps its own copy in
`spectral_notcher.cpp` (`applySources`); this plan does not touch the Notcher.
Moving both onto one library helper afterwards is a separate small job.

The Hz policy line ("Frequency and ƒ are absolute Hz, they do not track `pitch`")
is the reason Hz modules had no Pitch jack. Adding ♯/♭ here follows the
Notcher precedent Argi chose; APP_POLICY gets one sentence in the same commit.

**Low ƒ is continuous (D6).** There is no hold-last-pitch rule and no special
meaning for 0. A wired ƒ of 0 is treated the same as 0.0001: both are floored
to the Frequency parameter definition's min (today 10 Hz; that definition is
the only source of the floor, including the native `kMinHz`). Non-finite
values (NaN, Inf) floor to the same min, so they are not a back-door "hold
last" either. Above the min, Hz is used as-is, then clamped at Nyquist in the
DSP, then goes to the solve. A Keyboard ƒ that drops to 0 on note-off
therefore retunes the ring to the floor, not to the last note.

### 3.2 The solve (one function, library)

New header `library/include/soemdsp/filter/comb_lock.h` (additive; `comb_core.h`
is unchanged, which keeps Comb Pluck bit-identical). One pure function, used by
both Free and Locked (Free skips the `tau_lp` subtraction and uses today's
fixed-Hz damping pole):

```
struct CombLock { double dRead; int dInt; double mu; double c0,c1,c2,c3;
                  double lpPole; double g; double dTrap; double tauLp; double passGain; };
CombLock comb_lock_solve(double f0, double fs, double damping, double decay,
                         int hold, int polarityMinus, int topologyFF, int capacity,
                         int locked);
```

Steps (the lab's math plus the generalisation):

1. `f0` floored at the Frequency definition's min and clamped at Nyquist and
   the buffer limits (DSP-side clamp, not a second limit on the knob).
2. Target total delay `Dtot = T` (+) or `T/2` (−), in both modes (D3).
3. Loop LP:
   - Locked (D4 still open; recommended law): `fc = min(0.46 fs, f0 * m(Damping))`,
     `m = 48 * (1.35/48)^Damping`, `a = exp(-2 pi fc / fs)`; Damping 0 = LP
     exactly off (pole 0).
   - Free: today's pole `damping^2` (fixed Hz), Damping 0 = off.
   Complex response `Hlp(w0)`; `tau_lp = -arg(Hlp)/w0` (the lab's atan2).
   Feedforward has no loop LP: `tau_lp = 0`.
4. `D_read = Dtot - tau_lp` in Locked, `D_read = Dtot` in Free;
   `dInt = floor(D_read)`, `mu = D_read - dInt`;
   Lagrange taps `c0..c3` (formulas in the lab, nodes -1,0,1,2) when using
   Lagrange (Locked; also Free if D7 lands that way).
5. One correction pass, Locked only: the cubic's own phase delay at w0 is
   `mu + eps(mu, w0)` with `|eps| < 0.02` sample at 0.25 fs; subtract `eps`
   from `D_read` and recompute `dInt/mu/c0..c3` once. (Measured: the 7 kHz
   note goes from -0.6 cents to 0.00, and the 14 kHz note from +9..10 cents to
   -1.6.) Two lines, no iteration to convergence.
6. Gain: section 4, in both modes.
7. DC-trap window: `dTrap = Dtot` (the true loop period), **not** `D_read`.
   The trap is exact for partials that are periodic over its window; with the
   LP compensation `D_read` is shorter than the period, so using it would leave
   a trace of the fundamental in the mean. For "−", no DC trap (section 6).

Minimum read delay: the 4-tap read needs `dInt >= 2` (taps at `dInt-1 ..
dInt+2`, `1` is the freshest written sample), so `D_read >= 2`. That is `f0`
up to about 0.4 fs for "+" (the engine's own clamp is 0.499 fs) and about 0.2 fs
for "−" (T/2). Above that the delay sits on its floor and the pitch stops
following. It is physics, not a limit we add, and the display shows it
(section 7).

### 3.3 Interpolator: why 4-point Lagrange, and what it costs

Lab choice, and Argi likes the sound. Properties measured at 48 kHz:

| | phase-delay error, mu = 0.5 | magnitude, mu = 0.5 |
|---|---|---|
| 4-pt Lagrange | 0 samples (exact at mid), <= 0.018 samples at 0.25 fs for mu = 0.25 | 0.00 dB at 0.05 fs, -0.15 dB at 0.15 fs, -1.07 dB at 0.25 fs, -2.2 dB at 0.3 fs, **per pass** |
| 1st-order Thiran (today) | +0.003 samples at 0.05 fs, +0.09 samples at 0.25 fs | 0 dB (allpass) |

- Lagrange is FIR: no state, so a changing `D` is click-free; Thiran's
  recursive state clicks when its coefficient moves (section 5). That matters
  whenever ƒ itself is moving (a Note Glide, an envelope, a cable sweep), in
  both modes.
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
  so we can look at them instead of arguing (D7).

Recommendation, still open as D7: use 4-point Lagrange in **Locked**, and also
in **Free** so there is one click-free read path when ƒ changes. Free's
"old sound" is the uncompensated LP delay and the fixed-Hz damping pole, not
Thiran's own 8-cent error at 7 kHz. If he would rather Free stay bit-identical
in the interpolator, Free can keep Thiran and accept clicks while ƒ is moving.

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

**Decay is a T60** (seconds for the ringing fundamental to fall 60 dB) in
**both** modes (D2). Today's Decay is "seconds to 1/e", i.e. tau = T60 / 6.908.
The key stays `decay`; the definition's tooltip text and unit label change.
The default stays 1, now meaning 1 s T60, so a patch that stored `decay = 1`
rings about 7× shorter. That is on purpose (easier to dial); there is no
migrator (APP_POLICY §1). In Free, T60 is the wall-clock time of the
**sounding** fundamental (the slightly flat note), not of the uncompensated
ƒ.

Updated passive per-pass gain (see the authoritative decision above):

```
g = 10^( -3 * loopPassSeconds / Decay )
Hold: g = 1 - 1e-12
Actual pass magnitude = g * |Hlp| * |Hinterp|
```

Use the actual loop traversal duration; negative polarity traverses roughly
half a fundamental period, not a full period. Never compensate magnitude
losses by increasing `g`. Damping can shorten the achieved T60 in both modes.

The following discussion records the superseded compensation proposal only;
it is not an implementation or acceptance requirement:

In Locked, `f_r = f0`. In Free, `f_r` is the actual (possibly flat) resonance.
This is the lab's "divide by the filter magnitude at f0". Effect: **Damping
only changes how fast the partials above the fundamental die; it no longer
shortens the fundamental, and Decay holds at every pitch.** Seconds already
mean the same wall-clock time at every note; the compensation is what keeps
them true when Damping or pitch changes. The Free pitch-bend is unchanged by
this: only the ring time is made honest.

Is `g` safe? For "+" the feedback teeth are at k f_r and `g |H(k f_r)| <=
g |H(f_r)| = G < 1`; DC is the only other tooth and the DC trap makes its loop
gain `g/2`, so we need `g < 2`. With the lab's Damping range (`m >= 1.35`,
`|H(f0)| >= 0.8`), `g = G / 0.8 <= 1.25`: **no gain cap is needed**. Keep one
invariant assert `g < 1.9` (a stability invariant, not a loudness limit); if the
Damping range is ever widened, the bound has to be re-derived. For "−" the
teeth are the odd harmonics and DC is not a tooth, so there is no extra bound.
The lab's `min(0.9982, ...)` cap is dropped: it silently defeated the Decay at
dark settings (its 950-cycle decay became about 30 cycles at the darkest
Damping).

No clipping anywhere: loud input or Hold may ring as loud as it likes; the only
guard stays `comb_nonfinite_reset`.

Decay "cycles" mode (T60 as a count of periods, the lab's 35..950 cycles): not
in v1. A cleaner future form than a second unit is one **Decay Track** amount
(0 = seconds, 1 = cycles); only if listening asks for it.

## 5. Behaviour when the pitch changes

- The comb **just follows its ƒ** (else Pitch, else the Frequency knob) after
  the D6 floor. There is no Glide parameter and no Glide jack on this module
  (D5). If a note should glide, put **Note Glide** (or any other slew) *upstream*
  of the ƒ or Pitch cable; the comb tracks whatever Hz arrives.
- `comb_lock_solve` runs on that Hz (event-driven: only when the resolved Hz,
  Damping, Decay, Hold, Polarity, Topology, Tuning or fs differ from the cached
  solve; no timer, no per-sample branch on "is it modulated").
- `D_read` moving = the read tap moves through the stored ring. With the FIR
  Lagrange read that is a smooth pitch bend of the ring (like changing a
  string's length), no click from the interpolator, which is why a smoothly
  changing ƒ (Note Glide upstream, an envelope, a sweep) stays click-free.
  A **step** on ƒ (a new MIDI note, or Note Glide set to 0) is a jump of the
  tap: the ring that is already in the loop (period T1) is read back at T2,
  which gives a short burst of the old pitch fading as the loop rebuilds. That
  is the same as any comb retune and is also what today's module does; it is
  not a regression.
- LP pole and gain follow f0 (they are functions of it), so a moving ƒ keeps
  the mode's timbre law; the ring's level changes only through `G`.
- Free <-> Locked toggle: same buffer, law changes, no reset. Available at any
  time (permanent switch).

## 6. Polarity, odd harmonics, Feedforward

What bothers him is that flipping polarity sounds like the pitch jumps an
octave. Today (and in the lab) "−" keeps the same delay as "+", so negative
feedback resonates at odd multiples of **half** that delay's frequency: the
note drops an octave (f0/2, 3f0/2, …) with a hollow colour. **In both Free and
Locked, "−" uses `Dtot = T/2`**, so the resonances are f0, 3f0, 5f0
(closed-pipe / clarinet colour) and the note stays put when you flip the
switch (D3).

- "+" : resonances at k f0 (all harmonics). `D = T`. DC trap on, as today.
- "−" : odd harmonics of f0. `D = T/2`. No DC trap (the loop already cancels
  DC every pass, as today).
- Feedforward ("+"): peaks at k f0 with `D = T` and the same interpolator
  (and, in Locked, the same compensation; no loop LP). Feedforward "−":
  `D = T/2` so peaks sit at f0, 3f0, 5f0 and notches at 0, 2f0, 4f0. Depth,
  Damping and Decay behave as today (Depth FF only; Damping/Decay FB only).
- Hold: section 4.

## 7. Displays: chances to *show* it

All GPU lines through `gl-line-renderer.js`, drawn from the math (as the
existing decay view is), 1:1 with what the DSP does, no timers, no
`title=`. Argi learns by seeing and hearing, so these are the useful ones, in
order of value:

1. **Response (comb teeth) with a ƒ line.** Magnitude of
   `1 / (1 - g H(w) e^{-jwD})` on a log-frequency axis, with a vertical line at
   the note and a **cents readout** between the first tooth and the line. In
   Free the tooth is visibly off the line on high notes (the bend he wants to
   keep); in Locked it sits on it. This is the picture of "pitch lock", and of
   why the switch exists.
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
   the T60 law in both modes (−20/−40/−60 dB ticks, top-partial curve). It also
   marks the case where the delay is on its 2-sample floor (pitch not
   tracking) and shows the achieved T60.

**Moth, commit ef82243f (2026-12-01):** the workspace GL canvas, at a
fractional `devicePixelRatio` (125 / 150 / 175 percent, or browser zoom), was
being composited bilinearly at a fractional offset and was smearing or losing
1 px lines in every pixel-snapped face. It now samples **nearest** (only while
1:1 with the screen) and is seated just off the half-pixel tie. Sturmian Grid
gutters were also fixed to stay 1 device px. The planned Response / Taps /
Phase / Poles views, and the decay view, all draw GPU lines on that canvas.
They must stay 1:1 and must not reintroduce bilinear sampling or half-pixel
seating that smears 1 px strokes at fractional DPR. Do not redo Moth's canvas
work; treat it as a constraint on these displays.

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
  static knobs and unwired ƒ it costs nothing per sample, and a
  stage-0 cache also removes today's two `exp` per lane per sample
  (bit-identical results from identical inputs).
- Worst case: ƒ or Pitch moving every sample (including a Note Glide upstream)
  = one solve per sample per node. Budget (measured in stage 0 and
  stage 3 with the wasm harness, goal): static <= today; ƒ moving <=
  2x today. If it misses, the first cut is solving every N samples with linear
  interpolation of `D_read`; the second, a cheaper `atan2` (the LP phase delay
  has a closed form). Both are mechanical, but do not do either unless the
  measurement says so.
- Memory: unchanged (one pool block of 23048 floats per lane; "−" needs half the
  delay). The memory-reservation work discussed separately is not part of this.
- **Debugger cost badges** (`constraint: "cpu" | "ram" | "gpu"` on a parameter
  definition): mark **Tuning** `constraint: "cpu"` (the per-sample solve when ƒ
  moves).
  Do **not** mark Frequency or Decay (delay length and time are not CPU cost,
  APP_POLICY). No `ram` marks. New display modes: `gpu`, matching what other
  line faces get today.

## 9. Parameters, jacks, patch compatibility

Permanent shape (this is also the end state; the switch is not removed):

| Item | Key | Notes |
|---|---|---|
| Jack | `Pitch` (♯/♭) | new, before ƒ |
| Jack | `f` (ƒ) | existing |
| Frequency | `frequency` | unchanged range from the definition (10..20000, mid 110). That min is also the floor for a wired ƒ (D6). |
| Decay | `decay` | T60 in seconds, both modes (D2); range stays from the definition; default 1 now means 1 s T60 |
| Tuning | `tuning` | permanent choice, Free (default) / Locked, persisted by stable key not index |
| Hold, Damping, Low Cut, Topology, Polarity, Depth, Amplitude | unchanged keys | Damping law changes only in Locked (section 3.2). Polarity "−" is half-length in both modes (D3). |

Face: one `choices` row "Free / Locked". Engine: a spare
generic Control for `tuning` (the module already reuses
`timingMode`, `mode`, `stages`, `shape`, `width`, `hpfFrequency` for its own
keys; `native-graph.js` has the push list; `process_comb_resonator` and
`comb_resonator.cpp` signatures gain a `tuning` int;
version 3 -> 4; metadata JSON mirrors the definition's limits).

**Why the switch stays, and the single-law alternative.** Free and Locked
differ on more than one axis:

1. Phase-delay compensation off vs on (the pitch bend he wants to keep).
2. Damping cutoff: today's fixed-Hz `damping^2` vs the lab's pitch-coupled
   `48× .. 1.35× f0`.

A single **Compensate** amount 0..1 (0 = no `tau_lp` subtraction, 1 = full
lock) would morph only axis 1. It cannot also keep the old fixed-Hz damping
timbre and the new pitch-coupled timbre unless we add a second control for
axis 2. That is more, not less, than one Free | Locked switch that packages
the two musical sounds. So there is not a single law that covers both sounds
without losing anything; the permanent switch is the one that does not lose
the old bend.

APP_POLICY section 1: **no legacy helpers, no migrators, no dual keys.**
`tuning` is a musical mode, not a compatibility layer. Even with default
Free, saved patches change in two shared ways: Decay is T60 (~7× shorter for
the same number) and "−" no longer drops an octave. The Architect re-tunes
them. Patches on disk that use Comb Resonator: `patches/acoustic/bass1.json`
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
  Pluck should adopt the lock (or T60, or the half-length "−") does it get
  `comb_lock.h`.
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
trap. The **solve is shared** by the three lanes (same ƒ /
Pitch / knobs for the whole node), computed once per sample (or once per
change) and passed to the lane calls, so stereo costs three reads, not three
solves. Left+Right with the same input must give identical outputs in each
mode (test). Outputs Mono / Left / Right and the "Mono = average when running
separately" rule are unchanged.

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

**Stage 1 — ƒ / Pitch / Frequency priority (no DSP change besides the floor).**
Pitch jack, helper, engine wiring, definition, one APP_POLICY sentence, D6
floor.
Test: ƒ wins over Pitch and knob; Pitch 69 = 440 Hz equals ƒ 440 equals knob 440
(identical output); Pitch 57 = ƒ 220; unwired = knob; ƒ = 0 and ƒ = 0.0001
produce the same output as ƒ = the Frequency definition min (today 10 Hz);
non-finite ƒ also floors to that min; no hold-last state (a jump 440 → 0 → 220
must not ring at 440 in the middle). Unwired Free output, with ƒ unused, still
equals the stage-0 goldens.

**Stage 2 — the lock core, offline (library only).**
`comb_lock.h` plus a node/C++ harness that prints, for f0 from 30 Hz to 0.3 fs
and Damping 0, 0.35, 0.7, 1: detune of the fundamental in cents (Free and
Locked), per-pass gain at the sounding fundamental, achieved T60, `D_read`,
`mu`; and the same for the tuned-allpass alternative.
Test: Locked |detune| < 0.5 cent everywhere up to 0.15 fs and < 2 cents up to
0.3 fs (measured with the correction pass: 0.00 at 7 kHz, -1.6 at 14 kHz);
Free detune matches the table in section 1 (the old bend); `g < 1.9` always;
achieved T60 within 3 % of Decay for "+" and "−"; "+" and "−" at the same ƒ
have fundamentals within 1 cent of each other (no octave jump); Hold gives
`G` = 1 - 1e-12 at f_r and partials still decay. This is the table that goes
into the doc as "built".

**Stage 3 — wire Locked behind permanent `tuning` (default Free), plus the
shared T60 and "−" half-delay laws.**
`comb_resonator.cpp`, engine, push list, definition + Free/Locked face row,
`cpu` badge on Tuning. After this stage, Free is **not** bit-identical to
stage 0 on Decay or on "−" (those two shared changes); it keeps the
uncompensated pitch bend.
Test, through the real wasm: Free with T60 and half-length "−" matches a
converted reference (tau → T60, "−" delay halved, no compensation), not the
raw stage-0 goldens; Locked: FFT peak of the impulse response within 1 cent of
ƒ at 110, 440, 1760, 7040 Hz for both polarities and Damping 0 / 0.35 / 0.7;
flipping polarity at a fixed ƒ does not move the fundamental by an octave
(peak stays within 1 cent of ƒ in both modes); Feedforward peaks/notches at the
predicted frequencies; measured T60 vs Decay (fundamental, Goertzel envelope)
in both modes; Left/Right identical for identical input; no NaN/inf for ƒ
stepping 100 Hz -> 10 kHz and back, or 440 → 0 → 220; Comb Pluck and Mode Ping
goldens unchanged.

**Stage 4 — pitch-change behaviour (no Glide on the comb).**
The comb follows ƒ; do not add a Glide parameter or jack. Tests: a step on ƒ
(e.g. 110 Hz → 220 Hz) is a delay jump with no NaN/inf, and a click metric
(max sample jump relative to the ring level) is recorded; a smooth 50 ms ƒ
ramp (the kind Note Glide would feed) stays click-free with the Lagrange
read (the click metric is well below the step case) and has no NaN/inf, in
both Free and Locked.

**Stage 5 — displays.**
Response, Taps, Phase (Poles later) as `displayModes` on the existing face; the
decay view moves to the T60 law in both modes. Respect ef82243f (nearest
sampling while 1:1, no half-pixel smear of 1 px lines at fractional DPR).
Test: the display's numbers (first tooth position, `D_read`, `tau_lp`,
achieved T60) equal the native solve to 1e-9 for a grid of settings in both
modes; Comb Pluck and Mode Ping faces render unchanged; GPU-only, no DOM text
beyond the existing readout style.

**Stage 6 — listening pass (both laws stay).**
Argi (or a short A/B he asks for) plays the lab's sweep E2, B2, E3, B3, E4, B4,
E5 through the demo patch (section 10) in Free vs Locked, flips polarity, and
hears a moving ƒ (Note Glide upstream, if he wants). The switch is not
removed. Update definition text and
`module_faces_inventory.json` if any labels moved; bump the engine version if
it was not bumped in stage 3; hand the 7 patches to the Architect for the T60
and "−" changes. D4 and D7 can be closed from this listening if they are still
open.

## 13. Decisions

### Decided (2026-12-01)

- **D1. Free | Locked is permanent.** He likes the old pitch bending, where
  damping pulls the pitch flat, and does not want to lose that flexibility.
  Default is Free. The switch is not a temporary A/B and is not deleted in
  stage 6. A single Compensate 0..1 amount would cover only the pitch-bend
  axis, not also the damping-cutoff law, so it is not a lossless replacement
  for the switch (section 9).
- **D2. Decay is T60 in seconds**, both modes, same key `decay`, same range,
  default 1 now means 1 s T60 (about 7× shorter than today's tau = 1 s). Easier
  to dial in. No cycles mode in v1.
- **D3. Polarity "−" sounds at the same pitch as "+".** Half-length delay, odd
  harmonics of ƒ, in Free and in Locked. Flipping the switch must not jump an
  octave. That jump already bothered him in the current module.
- **D5. No Glide on the Comb Resonator.** The comb just follows ƒ (else
  Pitch, else Frequency). Glide comes from **Note Glide** placed upstream.
  Click-free interpolation is kept so a changing ƒ does not click.
- **D6. Low ƒ is continuous.** 0 is the same as 0.0001: both floor to the
  Frequency parameter definition's min. Non-finite values use that same min.
  No hold-last-pitch rule.

### Open (not in any stage until decided)

- **D4. Damping law (Locked).** Recommended: the lab's `48x .. 1.35x` of f0,
  exponential, with exactly zero = LP off. One thing to listen for: the step
  between Damping 0 and just above 0 (0 is off, 0.001 is already a 5 kHz LP at
  110 Hz). If automation from 0 shows a step, switch to a law that tends to
  infinity at 0 (e.g. `m = 1.35 / Damping`), and the plan changes only the
  mapping. Free keeps today's `damping^2` either way.
- **D7. Interpolator.** Recommended: 4-pt Lagrange in Locked, and in Free too
  so a changing ƒ (including Note Glide upstream) is click-free (section 3.3).
  The tuned allpass is the fallback if the high-partial droop is ever heard.
  The stage-2 numbers settle it; no decision needed unless he hears a
  difference, or wants Free to keep Thiran.

Questions about other bots' work (the Notcher's shared helper, Comb Pluck's
future, patches/acoustic, the GL canvas from Moth's ef82243f) are for Argi to
take to the bot in charge (Badger, Misty, Sandy or Moth); this plan does not
ask them.
