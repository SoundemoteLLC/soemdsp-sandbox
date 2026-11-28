# FRET-QUANTIZER-5 - Fretboard display + fret signal meters

FRET-QUANTIZER-4.md was sent before its later sections were added. This plan carries those sections. Skip anything FQ-4's implementation already did (check its commit first).

## 1. Feel must not depend on range (Argi, 2026-11-28)
Different up/down feel only happens with the -1..+1 setting; 0..1 is smooth both ways. Make sure feel never depends on the range or sign; Up/Down Feel sliders alone decide smooth vs sharp. (Skip if FQ-4 already fixed this.)

## 2. Display (from FRET-QUANTIZER-2.md, same folder)
Horizontal one-octave fretboard spanning the FULL display width, one vertical line per scale-note fret, no horizontal lines, live Input and Output dots (no history) that wrap across sides. WebGL only, event-driven redraw.

## 3. Fret signal meters
Two thin vertical meters at the right edge: Fret Offset (bipolar -1..+1) fills up/down from center, Fret Distance (unipolar 0..1) fills up from the bottom. Live value only, no history.

## 4. Settings
Sliders first, then colors with alpha at the bottom: Input, Output, Fret lines, Offset meter, Distance meter.

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No HTML/SVG in circuit builder displays, no hover effects/animations. Params are the single source of truth.

## Testing scope
- One focused test: -1..+1 and 0..1 ranges give the same feel for the same slider values (only if section 1 needed work).
- One check that the display spans the full width and meters reflect the outputs.
- Build. Commit, report, stop. Argi does his own flow testing. No REAPER.