# Gates, Triggers & Reset (app-wide)

**Status:** binding spec. Implement toward this; do not invent a second detector.  
**Related:** [PORT_TYPES.md](./PORT_TYPES.md) (`digital` = white round), [APP_POLICY.md](./APP_POLICY.md).

Nominal bus: **0 rest, +1 full on.** Height **is** velocity. Negative is allowed (invert / thru mix). It is not the normal on-state.

---

## 1. Jacks

| | Gate | Trigger | Reset |
|---|---|---|---|
| Port key | `Gate` | `Trigger` | `Reset` |
| Stamp | **▮** `U+25AE` | **⎍** `U+238D` | **↺** `U+21BA` |
| Spoken | Gate | Trigger | Reset |
| Chrome | white round (`digital`) | white round (`digital`) | white round (`digital`) |

- Keys stay ASCII (`Gate` / `Trigger` / `Reset`). The face shows only the glyph.
- Order: **Gate, then Trigger**, adjacent (same idea as ♯/♭ then ƒ). **Reset** sits with them when present (after Trigger).
- Thru: same names in and out (`Gate` in → `Gate` out). Reset has no thru unless a module explicitly adds Reset in and Reset out.
- Aliases on load: `Trig` → `Trigger`, `Gate Pulse` → `Gate`. Clock **Pulse / T** = Trigger. Clock **Digital Out** = Gate.
- `audio` ↔ `digital` stays allowed. A gold cable into a white Gate is a voltage.

**Not Gate/Trigger:** Env, Amp, ƒ, pitch, Play Keys / Arp Keys / Chord Memory (colored square buses).

---

## 2. Voltage

- Rest = **0**. Full hit = **+1**. Invert = **−1**.
- **Velocity is the height** of the Gate or Trigger sample. No extra velocity jack unless a module truly needs a second tap.
- Keyboard key: `out = on ? velocity : 0` (usually `velocity = 1`). A 0.4 pulse is a 0.4 hit.
- Analog (LFO, envelope, audio) on a Gate/Trigger jack is the same bus: a voltage that spends time above 0.

---

## 3. Detector (one detector, four laws)

There is one trigger detector in the app, the **dynamic trigger** (`dynamic_trigger_hit`). Every Trigger, Clock, Retrigger, Advance, Latch, Clear and Reset inlet detects its hits with it. No module has its own threshold, hysteresis or edge rule.

The law it runs is a **per-patch setting**: Command Center **Trig** switch, next to PDC (**Uni** / **Rise** / **Bi** / **Abs**; tooltips and aria labels say Unipolar, Rising only, Bipolar, Absolute), saved as `patch.audio.triggerLaw` = `"unipolar"` | `"risingOnly"` | `"bipolar"` | `"absolute"`. A missing or unknown value is Unipolar, and new patches always start Unipolar (the last choice is not remembered). Plan and decisions: [handoffs/ready/TRIGGER-LAW-SWITCH-1.md](./handoffs/ready/TRIGGER-LAW-SWITCH-1.md) (Argi, 2026-12-02).

C++ (`soemdsp::math`, `trigger.h`), `x` = now, `p` = last:

```c
on  = x > 0;                                    // gate_on(x), the held part of a Gate (same in every law)
hit = dynamic_trigger_hit(x, &p);               // runs the patch's law
v   = dynamic_trigger_velocity();               // size of the hit, always >= 0
h   = dynamic_trigger_height(x);                // sign(x) * v, -1..1; Absolute: |v|, 0..1 (oscillator Reset)
```

| Law | Hit | Velocity |
|---|---|---|
| **Unipolar** (1, default; Argi 2026-12-01) | `\|x\| > \|p\|`, or `p <= 0 < x` | `\|x\| - \|p\|`, or `x` on the upward crossing |
| **Rising only** (2) | `p <= 0 < x`, or `p > 0 && x > p` | `x` on the upward crossing, else `x - p` |
| **Bipolar** (3) | `p <= 0 < x`, `p >= 0 > x`, `p > 0 && x > p`, or `p < 0 && x < p` | `\|x\|` on either crossing, else `\|x - p\|` |
| **Absolute** (4; Argi 2026-12-02) | same as Unipolar | same as Unipolar (height is |v|, 0..1) |

Worked examples (height of the hit; "—" = no hit):

| `p -> x` | Unipolar | Rising only | Bipolar | Absolute |
|---|---|---|---|---|
| `0.1 -> 0.2` | +0.1 | +0.1 | +0.1 | +0.1 |
| `-0.1 -> -0.2` | -0.1 (long way) | — | -0.1 (long way) | +0.1 (short way) |
| `-0.2 -> 0.5` | +0.5 | +0.5 | +0.5 | +0.5 |
| `0.5 -> -0.5` | — | — | -0.5 | — |
| `-1 -> +1` (square up) | +1 | +1 | +1 | +1 |
| `+1 -> -1` (square down) | — | — | -1 | — |
| `0 -> -1` | -1 (long-way hard reset) | — | -1 (long-way hard reset) | +1 (short-way hard reset) |
| `0.5 -> 0.2`, `-0.2 -> -0.1`, `-1 -> -0.5` | — | — | — | — |
| BLEP fall `0.3 -> -0.9` | -0.6 | — | -0.9 | +0.6 |
| BLEP fall `-0.9 -> -1` | -0.1 | — | -0.1 | +0.1 |

- **0..1 gates, clocks and triggers hit the same under every law** (same hits, velocities and heights). The laws only differ once a signal goes below zero.
- Unipolar: **every sample where |x| grows is a hit**, and its velocity is how much it grew. A ramp 0, 0.01, 0.2, 0.8 hits on every sample at 0.01, 0.19, 0.6. A bipolar -1 / +1 square fires once per cycle on its rising edge.
- Rising only: only the positive part counts. Falling or downward moves never fire, so there are no negative heights and no long-way resets; an antialiased -1..1 square fires only on its rising BLEP ([TRIGGER_RISING_ONLY_PLAN.md](./TRIGGER_RISING_ONLY_PLAN.md)).
- Bipolar: Rising only mirrored. A rise above zero fires up, a fall below zero (including the downward crossing) fires down with a negative height. A -1..1 square fires twice per cycle, and the falling BLEP of an antialiased square fires again.
- Absolute: Unipolar's hits and velocity, but the height is always positive (`|v|`, 0..1). A reset always takes the short way; `0 -> -1` is a full short-way reset, and `0.5 -> -0.5` still does not fire. The Command Center button is labelled **Abs**; its tooltip and aria label say Absolute.
- Velocity is always >= 0 (envelopes and drums read it as a level). The height carries the side, except under Absolute, where it is always positive.
- Hits are the **edge sample**; nothing waits to see if the cable stays high. No Schmitt trigger, no 0.5 level.
- An unplugged inlet reads 0, so the next cable-in can hit.
- Scope Sync / Reset (`public/lib/visual/scope-sync.js`) is a display trigger and stays a plain upward zero crossing in every law.

**Chatter:** noise flipping around 0 will retrigger. No extra Schmitt until we see it in the field.

Gate, Trigger and **Reset** inlets (and Clock / Advance / Retrigger / Latch / Clear) all use `dynamic_trigger_hit`; held Gate follow uses `gate_on`. A Gate rises as a hit (an envelope attacks on it) and falls when `current <= 0`.

**Plumbing:** the law lives in one slot in `trigger.h` (`dynamic_trigger_law_mode`, an inline variable, so the combined wasm has one copy shared by graph_engine and every module). graph_engine stores the patch's law on the circuit (`soemdsp_graph_set_trigger_law(handle, 1|2|3|4)`) and publishes it once per block; each module wasm also exports `soemdsp_trigger_set_law(mode)` for standalone use. The worklet gets `triggerLaw` on setPlan / setConnections and a `setTriggerLaw` message when the switch changes. The JS twin is `nodeGraphDynamicTriggerHit` (`node-graph-shared-dsp-helpers.js`), reading `globalThis.nodeGraphTriggerLaw`. Test: `node scripts/test_trigger_laws.mjs`.

History: 2026-10-01 (`f2357e10`) used a Planck-silence law; 2026-10-20 the first sample > 0 after <= 0 (velocity = that sample); 2026-11 the absolute-rise experiment; 2026-12-01 the absolute-rise law became the unipolar trigger; 2026-12-02 the detector became `dynamic_trigger_*` with the per-patch Unipolar / Rising only / Bipolar / Absolute switch.

---

## 4. What each jack publishes

Same detector. Two publications:

| Jack | While | Voltage |
|------|--------|---------|
| **Trigger** | the hit sample only | strike height, then **0** (one engine sample) |
| **Gate** | every sample with `gate_on(current)` (`current > 0`) | **live** `current`. **0** when `current <= 0` |
| **Reset** | the hit sample only | action pulse (same as Trigger). Height ignored — fire or don’t |

Trigger never holds. Gate is the hold. “Stop holding” is only **`current <= 0`**.

Keyboard keys go 0 → velocity in one sample, so Trigger height and Gate height match on the strike, then Gate holds that velocity until key-up.

Analog ramp `0, 0.01, 0.2, 0.8`:

- Every sample is a unipolar hit: velocities 0.01, 0.19, 0.6 (Reset fires on each)
- Gate = 0.01, then 0.2, then 0.8, until <= 0

Envelopes that fire from **Trigger** latch attack from the strike sample. Envelopes that follow **Gate** track live height.

---

## 5. Thru

On a module that **has Gate/Trigger in and out** (Keyboard, and any later thru):

```
out = clamp(internal + inlet, -1, +1)
```

Then the detector / publication above applies to what you **emit**, and to what a downstream module **reads**.

- Several cables into one inlet already sum; then this add; then clamp.
- Two +1s stay +1. 0.5 + 0.5 = 1. +1 and −1 cancel.
- **Clamp −1…+1 only on thru outputs.** A Trigger inlet with no thru (Pluck Envelope) reads analog height as velocity and does not have to emit a clamped copy.
- Trigger thru can pulse while Gate is still high. That is a new strike on the Trigger bus. Gate thru while high only changes height.
- **Keyboard / Grid Keyboard** are not native DSP. Live compile expands
  `Src → Keyboard.Gate` + `Keyboard.Gate → Dst` into a native `Src → Dst`
  leg (`expandControllerDigitalThruConnections`). Key Gate stays on the
  host CV feeder (key-only). Same for Trigger. Keyboard Gate/Trigger **out**
  for scopes is refreshed after native publish (`refreshControllerDigitalThruOuts`).

---

## 6. Consumers

- **Trigger / Reset inlets:** `dynamic_trigger_hit`. Trigger uses height as velocity. Reset ignores height (zero phasors / rewind).
- **Gate-follow inlets** (envelope Gate, VCA): `gate_on` live voltage; off when <= 0.
- **Pluck Envelope:** Trigger height = velocity. No Velocity knob.
- Do not wait to see if the cable will stay high. First `hit` is enough to start an attack.

---

## 7. Reset

Reset is in this standard. Same detector as Gate/Trigger:

```c
if (dynamic_trigger_hit(resetIn, &lastReset)) { /* zero phasors / rewind */ }
```

- White round, stamp **↺**, port key `Reset`.
- **Action, not velocity.** The hit sample fires once; held Reset does not retrigger until a sample <= 0.
- `0 → −1` resets under Unipolar and Bipolar (height −1; an oscillator Reset goes the long way), under Absolute (height +1; the short way), and not under Rising only (§3).
- No thru-sum unless the module has Reset in **and** Reset out; then `clamp(internal + in, -1, +1)` like Gate/Trigger.
- Unplugged Reset is 0 (`lastReset = 0`) so the next cable-in can hit.
- **Oscillator Reset is different on purpose** (`resetTrigger: true` oscillators): it uses the hit's height. A hit of height `h` moves the phase `|h|` of the way to the cycle start (`h < 0` the long way), via `dynamic_trigger_height` + `partial_reset_phase`. **PolyBLEP** also takes back-to-back rising hits (up to 4 samples, heights summing to at most 1) as one driver edge, so an antialiased edge split 70/30 over two samples adds up to one reset at the edge's sub-sample time, and with Antialiasing On it band-limits its own jump on each hit sample. See `SYNC_RESET_SUBSAMPLE_PLAN.md`.

---

## 8. Clock family

- **Pulse / T** = Trigger (one sample).
- **Digital Out** = Gate (held high for the clock high phase).
- Same glyphs, same detector, same −1…+1 if the module grows thru.

---

## 9. Note-off

Gate falling to ≤ 0 is enough. No extra note-off Trigger unless a module asks for it.

---

## 10. Implementation

1. Done: `dynamic_trigger_hit` / `dynamic_trigger_velocity` / `dynamic_trigger_height` / `gate_on` in `trigger.h`, with the per-patch law switch (§3); `nodeGraphGateOn` in `node-graph-semath.js` (x > 0).
2. Done: Keyboard / Grid Keyboard `Gate` + `Trigger` in, add to key outs, clamp −1…+1.
3. Any other Gate/Trigger thru uses the same add+clamp.
4. Envelopes: every Gate / Trigger inlet uses `dynamic_trigger_hit` (Pluck Envelope, Curve AR, Exp ADSR, Linear Envelope, Ping, Vactrol Retrigger, ...). No `rising_edge`.
5. Reset inlets: graph_engine osc Reset, Hyperpluck / Robin / wavetable / sequencers / attractors / LFO resets etc. use `dynamic_trigger_hit`. Clock Divider, Trigger Divider, Delayed Trigger, Trigger Counter, Random Clock and Sample & Hold have no Threshold knob (the Threshold only existed to detect the trigger; a saved value is ignored). Pluck exciter (Comb Pluck, Mode Ping): same law, velocity = the hit's velocity.
6. Clock Pulse/Digital Out: align if they still use 0.5.

Do not special-case a patch. Do not invent a second edge law for analog vs digital — analog is the same voltage, slower.
