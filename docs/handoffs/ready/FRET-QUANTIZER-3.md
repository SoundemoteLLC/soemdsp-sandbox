# FRET-QUANTIZER-3 - Separate Up / Down feel

## Why (Argi, 2026-11-28)
With Stick around -1..+1, moving UP sounds smooth (trumpet-like) and moving DOWN sounds plucky. The pluckiness comes from the transition shape reversing on down vs up: the same curve traversed backwards hits fast instead of easing in. Argi wants each direction controllable.

## Goal
- Add two params: **Up Feel** and **Down Feel**, each a slider from Smooth to Plucky (bipolar -1..+1, 0 = current behavior for that direction).
- Smooth = ease into the target fret (the current "up" shape); Plucky = fast arrival then settle (the current "down" shape).
- Direction is decided per transition (target fret above or below the current output). Up Feel shapes upward moves, Down Feel shapes downward moves, so either direction can be smooth or plucky.
- Defaults reproduce today's sound exactly (no change to existing patches).
- Works with existing Stick, Overshoot and Settle; Fret Distance and Fret Offset outputs keep their meaning.
- Params are the single source of truth. Sliders go above the color settings (colors stay at the bottom).

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No HTML/SVG in circuit builder displays, no hover effects/animations. Buttons never resize.

## Testing scope
- One focused test: with defaults, output matches current behavior; with Up Feel = Plucky and Down Feel = Smooth, the up and down transition shapes swap.
- Build. Commit, report, stop. Argi does his own flow testing. No REAPER.