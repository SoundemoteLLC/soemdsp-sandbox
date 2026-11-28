# FRET-QUANTIZER-4 - Absolute Up / Down feel (fix of FRET-QUANTIZER-3, dea1d320)

## Problem (Argi, 2026-11-28)
Up Feel / Down Feel are confusing and cannot produce all four combos: smooth up + smooth down, smooth up + sharp down, sharp up + smooth down, sharp up + sharp down.
Cause: FQ-3 made each slider RELATIVE (0 = that direction's current shape). Because the down move traverses the Stick curve in reverse, the same slider value means a different feel per direction.

## Goal
- Make both sliders ABSOLUTE and identical in meaning: **0 = Smooth** (eases into the target fret), **1 = Sharp** (fast arrival into the target fret, then settle). Unipolar 0..1, continuous.
- The transition shape is always computed in the direction of travel (from current output toward target), so it never flips when going down. Same value on Up Feel and Down Feel = same feel both ways.
- All four combos above must be reachable with the two sliders at their ends.
- Defaults: Up Feel 0 (smooth), Down Feel 1 (sharp), which reproduces today's sound, so existing patches don't change. Migrate any saved FQ-3 bipolar values sensibly (old 0 -> new defaults).
- Labels: "Up Feel" and "Down Feel", with the slider ends reading Smooth ... Sharp. Sliders stay above the colors.
- Stick, Overshoot, Settle, Fret Distance and Fret Offset keep their meaning.

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No HTML/SVG in circuit builder displays, no hover effects/animations. Params are the single source of truth.

## Testing scope
- One focused test: all four combos (0/0, 0/1, 1/0, 1/1) give the expected shape per direction, and equal values give mirror-identical up and down transitions; defaults match pre-FQ-3 output.
- Build. Commit, report, stop. Argi does his own flow testing. No REAPER.
## Clue (Argi, 2026-11-28)
The different up/down feel only happens when the setting is -1..+1. With 0..1 everything is smooth both ways. So the asymmetry likely comes from the bipolar range mapping: the negative half mirrors/reverses the curve. Fix it at that source so feel never depends on the range or the sign; the Up/Down Feel sliders alone decide smooth vs sharp. Add a -1..+1 case and a 0..1 case to the focused test.
## Also include: display changes (Argi, 2026-11-28)
Implement FRET-QUANTIZER-2.md (same folder) in this pass too, if it isn't already done: horizontal one-octave fretboard spanning the full display width, one vertical line per scale-note fret, no horizontal lines, live Input and Output dots (no history) that wrap across sides, with Input/Output/Fret colors plus alpha at the bottom of settings below the sliders. WebGL only. Add one check that the display spans the full width.
## Also show the two fret signals on the display (Argi, 2026-11-28)
Show the live Fret Offset (bipolar -1..+1) and Fret Distance (unipolar 0..1) on the fretboard display: two thin vertical meters at the right edge, Offset filling up/down from its center, Distance filling up from the bottom. Live value only, no history, WebGL only, event-driven redraw. Add colors with alpha for both meters at the bottom of settings with the other colors.