# SAMPLE-DRAG-2 - Drag out past the edge (upgrade to SAMPLE-DRAG-1)

## Why (Argi, 2026-11-28)
After recording, dragging the rendered sample just drags the playhead, which is good and must stay. Starting a sample drag-out needs no new UI.

## Goal
- Inside the recorder/sample display a drag behaves exactly as today (moves the playhead).
- Once the pointer leaves the display's bounds during that drag, it becomes a sample drag: the cursor changes to a small sample icon (CSS cursor asset in public/cursors/, like the range cursors; no new overlay elements).
- Pointer back inside the bounds before release: it is a playhead drag again (icon gone).
- Release outside: same drop behavior as SAMPLE-DRAG-1 (empty spot opens the Sample/Spectral/Additive drop menu; dropping on an existing Sample Player loads it directly). Reuse that code, don't duplicate it.
- Esc or pointercancel cancels the sample drag with no change.
- The playhead position after a drag-out is restored to where it was when the pointer left the bounds.
- Mouse and touch both work.

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No HTML/SVG in circuit builder displays (the drop menu is the one approved HTML exception), no hover effects/animations. Params are the single source of truth.

## Testing scope
- One focused test: a drag inside stays a playhead drag; a drag that leaves the bounds and is released on an empty spot opens the drop menu.
- Build. Commit, report, stop. Argi does his own flow testing. No REAPER.