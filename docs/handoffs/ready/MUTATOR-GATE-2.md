# MUTATOR-GATE-2 - Keyboard pitch/gate sample alignment

## Bug (Argi, 2026-11-28)
On the Mutator keyboard, when a key is pressed the gate opens and THEN the pitch changes, so the attack starts with a blip of the old note. This is the old keyboard block/sample sequencing misalignment, back again.

## Goal
Events are delivered at block timing, but inside the block the samples must be sequenced correctly:
- A key press stamps the pitch change and the gate-on with the SAME sample offset in the block.
- Pitch is applied first, at or before that sample; the gate never rises on a sample where the old pitch is still output.
- Legato drag (gate held, new key) changes pitch only, at its sample offset.
- Gate-off is unaffected.
Find why it regressed (e.g. pitch smoothed/applied next block, or gate processed before pitch in the event loop) and fix the ordering at the source. Do not add latency or delay the gate a block.

## Standing rules
- patches/bugs/ is Argi's sketch pad: ignore it when judging if a patch or test works, never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist; don't look for it.
- No HTML/SVG in circuit builder displays, no hover effects/animations, params are the single source of truth.

## Testing scope
- One focused test: a key press from note A to note B shows the output pitch already at B on the first sample the gate is high (no old-pitch samples under an open gate).
- Build. Commit, report, stop. Argi does his own flow testing. No REAPER.