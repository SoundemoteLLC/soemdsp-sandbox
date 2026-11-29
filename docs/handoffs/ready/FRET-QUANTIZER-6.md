# FRET-QUANTIZER-6 - Clean rework of Fret outputs and shape controls

Argi (2026-11-28): forget the current Up Feel / Down Feel, Fret Distance and Fret Offset; it got convoluted. Replace them with the layout below. Keep scale/key, Stick, Overshoot, Settle, and the FQ-5 fretboard display (meters now show the two new Fret outputs).

## Layout
INS: Pitch, Scale
OUTS: Pitch, F, Fret 0-1, Fret -1+1
(F = whatever the existing frequency/"f" output is; keep it.)

PARAMETERS (in this order, colors stay at the bottom of display settings):
- Stick
- 0-1 Up Shape: Hard Edge | Smooth
- 0-1 Down Shape: Hard Edge | Smooth
- -1+1 Up Shape: Hard Edge | Smooth
- -1+1 Down Shape: Hard Edge | Smooth
- Overshoot
- Settle
UPDATE (Argi): the four shape params are CONTINUOUS 0..1 sliders, not switches: 0.0 = Hard Edge, 1.0 = Smooth, in-between values blend the amount of S-curve before the edge. Stick stays as an overall control on top of them (global amount/scale of the sticking), not removed. Defaults: 1.0 (Smooth) for all four.

## Fret output shapes
Let p = position between the fret below and the fret above, 0..1.
- Hard Edge = saw-like but NOT a linear ramp: an S-curve across the gap that ends in a hard edge (a jump) at the fret. Think S-curve segments with an edge, not a straight ramp.
- Smooth = sine-like: smooth S, no jump.
- Fret 0-1 is unipolar 0..1, Fret -1+1 is bipolar -1..+1 (same shape idea, bipolar range).
- Direction is per motion: while pitch is rising, the output uses that output's Up Shape; while falling, its Down Shape. Switching shape on a direction change must not click (crossfade or start from the current value).
- Same shape setting = identical feel up and down; range (0-1 vs -1+1) must never change the feel by itself.

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No HTML/SVG in circuit builder displays, no hover effects/animations. Params are the single source of truth.

## Testing scope
- One focused test: for each output, Smooth vs Hard Edge gives sine-like vs saw-like shape, Up/Down switches apply per direction, and matching settings give mirror-identical up/down.
- Build. Commit, report, stop. Argi does his own flow testing. No REAPER.