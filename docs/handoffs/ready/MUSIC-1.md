# MUSIC-1: Music player playback fixes (release blockers)

Argi wants these fixed before the release. Keep every fix small and targeted. Find the music player / audio player module and its wiring and playback code yourself.

## 1. Rewire doesn't restore playback (THE real bug, do first)
Disconnect a wire on the music player's path, then reconnect it: playback never comes back.
Expected: reconnecting the same wiring brings sound back right away, with no refresh and no button toggling.
Likely cause: something is torn down or flagged on disconnect (audio node, worklet port, "connected" state, playing state) and not rebuilt or re-armed on reconnect. Fix the root cause, not a workaround.

## 2. Autoplay after refresh
If the patch was saved or reloaded with the player in Play mode, the circuit is on and everything is wired, then refreshing the page should start playback by itself. Right now it shows Play but stays silent.
Note: browsers block audio until a user gesture. If that is the cause, resume the audio context on the very first click or keypress anywhere, so playback starts with no extra press of Play. Do not add popups or overlays.

## 3. Dragging the display moves the module
When the mouse is over the music player's display while changing zoom, the module gets dragged.
Expected: presses on the display go to the display (zoom, playhead) only and never move the module. Same fix pattern as the Gradient display in PASTE-13b. Also check whether the end-point hitbox overlaps the display edge and steals the press. If it does, the display wins inside its own rect.

## 4. Playhead width can go to 0px
On soundemote.com/music the playhead width setting has a minimum of 1px. Allow 0 (0 means no playhead drawn). If the limit lives in the music player preset or display settings in soemdsp-sandbox, change it there. If it lives in the soundemote-com site code, say so in the report and do not edit that repo.

## Rules
No HTML or SVG rendering in the circuit builder, no hover effects, animations, tooltips or popups. Params are the single source of truth. Event-driven redraws only. Bump `?v=` cache-busts for touched files.

## Testing scope
- Test only the touched files and their direct dependents. Run each test once; re-run only failures.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- No REAPER.
- 15-minute time box. Commit, then stop after reporting. Argi does his own flow test.
