# FRET-QUANTIZER-1: Fret Quantizer module

Status: ready. Origin: Argi, 2026-11-28. New generator-side module, the fancier sibling of Pitch Quantizer. Pitch Quantizer itself stays unchanged.

## Idea
Pitch in, fretted pitch out. Pitch sticks to each fret (scale note) and glides between frets, never a hard edge. Extra outputs report how far the pitch is from a fret so it can drive other things like brightness.

## Params
- Scale/key: same scale and key system as Pitch Quantizer (reuse its code, don't copy-paste a fork).
- Stick: 0 = straight line (no frets), 1 = hard steps. In between, a hyperbolic S-curve (tanh-style) between frets: flat near each fret, steep in the middle. Normalize so the curve always hits each fret exactly.
- Overshoot: on landing, pitch goes slightly past the target fret and settles back, like a springy string bend. 0 = off. Over time (needs a short settle time param, Settle, in ms).

## Jacks
- In: Pitch.
- Out: Pitch (fretted).
- Out: Fret Distance, unipolar 0..1. 0 on a fret, 1 exactly halfway between two frets. Measured from the output pitch, so overshoot shows up in it.
- Out: Fret Offset, bipolar -1..+1. Which side of the nearest fret: negative = flat, positive = sharp.

## Display (WebGL only)
- One octave tall: 12 rows, notes 0..11, pitch wraps every octave (climbing past the top comes back in at the bottom). Scale notes visibly marked as frets.
- Draw the pitch line over time on that wrapped grid, plus the transfer staircase with rounded shoulders so Stick is visible.
- No HTML/SVG in the circuit builder, no hover effects, event-driven redraws; color controls at the bottom of display settings.

## Later (not this plan)
- Scala .scl (+ optional .kbm) files as the fret source.
- Same fret curve as a curve option in graph/Mutator editors.

## Standing rules
- patches/bugs/ is Argi's sketch pad. Skip it and never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist. Do not look for it.
- Params are the single source of truth.

## Testing scope
- Test only the touched files and their direct dependents.
- Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- 15-minute time box.
- Commit, then stop after reporting. Argi does his own flow testing.
