# SAMPLE-DRAG-1: Drag a recording from Sample Recorder into a Sample Player

Status: ready. Origin: Argi, 2026-11-28. Builds the first slice of HP-28 (Drag-out recording). Related ideas, not in scope: HP-25, HP-26 (Additive Resynth), HP-27 (Additive Grid).

## Goal
Record in Sample Recorder, drag the recorded sample out, drop it, pick "Sample", and get a working Sample Player loaded with that recording.

## 1. Drag out of Sample Recorder
- Press on the Sample Recorder's recorded waveform and drag. While dragging, show a simple drag cursor or ghost. No hover effects.
- Dropping onto empty graph space opens the drop menu (item 2) at the drop point.
- Dropping onto an existing Sample Player loads the recording into that player directly. No menu needed.
- Pressing Escape or releasing over nothing valid cancels with no side effects.

## 2. Drop menu: Sample | Spectral | Additive
- A small floating HTML/CSS window near the drop point, like a right-click menu, styled in the Sandbox style: three clean rectangle choices stacked: Sample, Spectral, Additive.
- Argi approved HTML for this menu. It is a transient popup menu, not a module display, so the WebGL-only display rule does not apply to it.
- Sample creates a Sample Player at the drop point, preloaded with the recording.
- Spectral and Additive are shown but disabled, labeled "under construction". Clicking them does nothing and the menu stays open.
- Clicking outside the menu or pressing Escape closes it. No animations, no hover effects, no tooltips. Fixed widths, so nothing resizes.
- Build it so later choices plug in cleanly: Spectral will become STFT Resynthesis and Additive will become Additive Resynthesis (HP-28 b/c).

## 3. Sample Player load fixes
- Load File in Sample Player is broken. Fix it so picking a file loads it into the player.
- Remove Load Folder from Sample Player's display settings. Sample Player doesn't need it.
- Sample Player looks like it was copied from the music player. Disconnect it from the music player code where that causes these bugs, so Sample Player owns its own simple load path (file load, drag-drop load). Don't change the music player's behavior.
- The recording should live in the patch the same way a file-loaded sample does, so it survives save and reload. If that is not possible with the current storage, report what it would take and do not invent a new format.

## 4. Remove the "load sample" text
- There is "load sample" HTML text underneath the Sample Player's controls in the circuit builder. Remove it. The circuit builder must not have HTML text on modules.

## Standing rules
- patches/bugs/ is Argi's sketch pad. Skip it when judging whether a patch or test works, and never edit it.
- CODEGUIDE/protocols/agent_memory.md does not exist. Do not look for it.
- Params are the single source of truth. Event-driven redraws only.

## Testing scope
- Test only the touched files and their direct dependents.
- Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- 15-minute time box.
- Commit, then stop after reporting. Argi does his own flow testing.
