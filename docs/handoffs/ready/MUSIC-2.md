# MUSIC-2: Release bug fixes (after MUSIC-1)

MUSIC-1 did not fix these. Keep every fix small and find the root cause.

## 1. Rewire still kills playback (top priority)
Music player in Play mode. Disconnect a wire on its path and reconnect it: no sound. Pressing Loop does not help either. Nothing brings it back except a page refresh (Ctrl+R).
Being silent at the end of the song is fine. But Loop, or any normal play action, must always recover playback.
Find what state gets stuck after a disconnect (a dead or stale audio node, a worklet port, an "ended" or "stopped" flag, a source node that can only start once) and make reconnecting, Play and Loop rebuild or re-arm it. Before reporting, reproduce the bug, then show it fixed.

## 2. The end of the music player display is a module-drag target
Clicking near the right end of the waveform display should move the playhead to the end of the song. Right now that strip drags the module. Inside the display rect, presses always go to the display. Shrink or move whatever hitbox overlaps the display's right edge (an end point or outlet hitbox, or the module border).

## 3. Wire-drag end dot is pixelly
While dragging a wire, the end dot has hard, aliased edges. Give it smooth antialiased edges that fade out, like the shared line and dot drawing (for example a smoothstep falloff in the shader or SSAA). WebGL only.

## Standing rules for the AI (also add these to your own notes)
- patches/bugs/ is Argi's sketch pad. Skip it when deciding whether patches or tests pass. Never edit, fix or add files in it, and never fail a test because of it.
- CODEGUIDE/protocols/agent_memory.md does not exist. Stop looking for it.
- Don't run the Gradient module live-browser test. Argi tests flows himself.

## Rules
No HTML or SVG rendering in the circuit builder, no hover effects, animations, tooltips or popups. Event-driven redraws only. Bump `?v=` cache-busts for touched files.

## Testing scope
- Test only the touched files and their direct dependents. Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- No REAPER. 15-minute time box. Commit, then stop after reporting.
