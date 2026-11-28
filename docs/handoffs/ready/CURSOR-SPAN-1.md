# CURSOR-SPAN-1: Range cursors on span widgets

Status: ready. Origin: Argi via MasterBot, 2026-11-28. Small; can ride along with the next plan.

## Problem
The min/max range cursors (public/cursors/range-min.svg `|-` and range-max.svg `-|`, CSS vars --node-range-min-cursor / --node-range-max-cursor, added in 5568f192) only trigger for face widgets of type "band" in nodeGraphModuleFaceHoverCursor (public/node-graph-module-face.js, around line 832). No module uses a band row, so nobody ever sees them.

## Fix
- Hook the same hover cursors up to "span" widgets, e.g. the Music Player / audioPlayer start/end span.
- `|-` over the start handle, `-|` over the end handle, nothing special in between.
- Mouse only. Keep the cursor during a drag of that handle.
- No hover effects, highlights, tooltips or animations; cursor change only.

## Addendum (Argi, 2026-11-28)
- Min/max sliders: same cursors. `|-` over the min handle, `-|` over the max handle, nothing special for the bar between. Make sure every min/max slider in the app gets them, not just one.
- Music Player display start/end points: the start and end markers drawn on the Music Player's waveform display get `|-` over start and `-|` over end, kept during drag.
- Start/end hitbox on the Music Player display: at zoom 1.0 each start/end handle hitbox is 3 px wide (screen pixels), and it grows proportionally with zoom (e.g. 6 px at 2.0). Keep the display-press priority from MUSIC-2 (display presses win inside the display rect).
- Testing: hover each cursor case once (span, one min/max slider, Music Player start/end) and check the hitbox width at zoom 1.0 and one other zoom. Same Testing scope rules below still apply.

## Standing rules
- patches/bugs/ is Argi's sketch pad. Skip it and never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist. Do not look for it.

## Testing scope
- Test only that span hover, once.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- 15-minute time box.
- Commit, then stop after reporting. Argi does his own flow testing.
