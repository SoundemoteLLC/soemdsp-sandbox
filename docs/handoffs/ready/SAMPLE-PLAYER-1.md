# SAMPLE-PLAYER-1 - Simplify Sample Player, depart from Music Player

Drag/drop/play works (SAMPLE-DRAG-1/2). Now simplify the Sample Player. The Music Player keeps ALL of its current features below; only the Sample Player changes. Decouple shared code where needed so Music Player is unaffected.

## Remove from Sample Player (Music Player keeps them)
- Panel rounding / pill / squircle styling.
- Display playlist button.
- Zoom percentage readout on the display.
- Speed readout on the display.

## Add params
- **Zoom** as a module parameter (params are the single source of truth; display reads it).
- **Amplitude** (output gain).
- **Scroll** mode choice: Smooth, Snap, **Off**.
- **View Phase** 0..1: moves the display window through the sample yourself (used when Scroll is Off; ignored otherwise).
- **Start** 0..1 (where playback starts) and **Loop Start** 0..1 kept as SEPARATE params, so the play start and the loop start can differ.

## Playhead / scroll behavior
- Smooth: when the whole visible span fits (not zoomed in enough), the playhead cursor moves across a still view. When zoomed in enough that the playhead would leave the view, the view follows the playhead.
- Snap: the playhead travels to the right edge of the view, then the view jumps forward one display length and the playhead continues from the left edge.
- Off: view stays put (positioned by View Phase); playhead moves and may leave the view.
- Make sure the playhead is actually drawn and moving in all modes. WebGL only, event-driven redraws.

## Range cursors bug
The Sample Player's min/max slider and its start/end grab bars on the display show no `|-` / `-|` cursors on hover. Wire them to the existing range cursors (public/cursors/range-min.svg, range-max.svg, CSS vars --node-range-min-cursor / --node-range-max-cursor; see CURSOR-SPAN-1 and its addendum), mouse only, kept during drag.

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No HTML/SVG in circuit builder displays, no hover effects/animations, no WebGL in the Command Center. Buttons never resize. Colors at the bottom of display settings.

## Testing scope
- One focused test: Start and Loop Start are independent (playback begins at Start, loops back to Loop Start).
- One check that Music Player still has its playlist button, zoom %, speed and rounded panel.
- Build. Commit, report, stop. Argi does his own flow testing. No REAPER.