# FRET-QUANTIZER-2: Fretboard display (input and output dots)

Status: ready. Origin: Argi, 2026-11-28. Replaces the display from FRET-QUANTIZER-1 (e4e9aa24). DSP unchanged.

## New display
- A simple horizontal fretboard: one octave spans the FULL display width, left to right (pitch class 0..11, wraps every octave).
- Frets are VERTICAL lines, one per scale note in the active scale/key. No horizontal lines at all.
- Two dots move left/right along the fretboard in real time:
  - Input dot: where the incoming pitch is right now.
  - Output dot: where the fretted output pitch is right now (shows Stick and Overshoot as it moves).
- Not a graph over time. No history trail, no transfer curve, no pitch grid rows.
- When pitch wraps past the octave edge, the dot jumps to the other side.

## Bug to fix
- The current display does not span the entire width of the display. The new fretboard must fill the full display rect width (and height for the fret lines).

## Display settings
- Slider settings (if any, e.g. dot size) first.
- Colors at the bottom: Input color + alpha, Output color + alpha. Fret line color + alpha can go there too.

## Rules
- WebGL only on the display. No HTML/SVG in the circuit builder. No hover effects, no animations beyond the live dot positions.
- Params are the single source of truth.
- patches/bugs/ is Argi's sketch pad. Skip it and never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist. Do not look for it.

## Testing scope
- Test only the touched files and their direct dependents.
- Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- 15-minute time box.
- Commit, then stop after reporting. Argi does his own flow testing.
