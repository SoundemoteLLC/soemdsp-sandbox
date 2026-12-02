# Known Bugs

This is the shared list of bugs Argi has reported, kept here for every bot and his AI engine. Check this list when working in a related area. When a bug is fixed, mark it fixed (with the commit hash and date) or remove it. New bugs go at the top of the Open section.

## Open

### Leftover parameter clamps still need a decision (APP_POLICY §25.8)

- **Reported:** 2026-12-02, by the owner (relayed)
- **Symptoms:** Engines still clamp in places where only parameter definitions should set ranges (amplitude, level and gain are never clamped). List: (1) brown noise walk clips at `noise_colors.h:75` and SIMD clip at `noise_generator.cpp:141`; softpop's variance 0.343276 depends on it. (2) sample-rate `maxPitch`/`chaosMax` caps. (3) `blit_trigger` caps. (4) sidechain envelope and ratio limits. (5) formant 60 Hz floor. (6) `pluck_envelope_fb`. (7) hypersaw2 `clamp_pos_scale`. (8) softpop `kModClamp`. (9) spectral notcher envelope map. (10) dsf rotate-gain cap. (11) `kMaxWarpContour`. (12) dispersion when `spreadOct<0`. (13) softwave waveform 5. (14) JS twins of the random walks may still clip.
- **Notes:** Log only, no fix yet. Each needs a decision (remove, or keep with a `// SAFETY: <reason>` comment). Full list in `docs/handoffs/ready/PARAM-CLAMPS-AUDIT.md`. Checker: `scripts/check_param_clamps.mjs`.

### Display chain status shows only in the console

Reported 2026-12-01 by DISPLAY-IO-2 (not by the owner). A Display chain that cannot run ("not per-display yet: <Label>", "cycle in Display chain", "Display chain: N displays not processed, memory") leaves the displays raw and reports through `nodeGraphDisplayLaneStatus()` and `console.warn` only. Display Out has no face, so nothing on the module says why. Area: `public/node-graph-display-lanes.js` (`nodeGraphDisplayLaneSetStatus`), Display Out in `public/node-graph-module-definitions.js`.

## Fixed

### Trigger law options wrap under the Trig label — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `c3985d3a`. The Trigger law row still used a four-column grid after Half was added, so Half wrapped under the "Trig" label. The row now uses five equal option columns, one control-row height, and no wrapping. The "Trig" label is the app-wide trigger jack glyph (`NODE_GRAPH_TRIGGER_GLYPH`, U+238D) from `public/node-graph-port-geometry.js`. The param keys and values (unipolar, risingOnly, bipolar, absolute, half) are unchanged. The options still use the shared Command Center PDC toggle switch.
- **Verification:** `scripts/test_trigger_law_row.mjs` (headless Chrome: Command Center at the 380px default width; the glyph and all five options share one 31px row; none sit under the label; clicking each option sets `patch.audio.triggerLaw`). Screenshots: `%TEMP%\trig-row\trig-row.png` and `trig-row-panel.png`.
- **Symptoms:** In the Command Center, the Trigger law row shows the title "Trig" followed by Uni, Rise, Bi and Abs on one line, and Half wraps onto a second line under the title. The row looks messy.
- **Notes:** Area: `#nodeSceneTriggerLawControl` in `public/index.html`, `public/perform.html`, and `public/styles.css`.

### Command Center pages other than Display are stuck behind the Canvas — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `534e422a`. The Canvas stage sits at z-index 200000. Only Display Settings (`#nodeTraceDisplaySettingsPopover`) was raised to 200080, so Visibility and the other Command Center pages opened behind the stage. All `.node-unified-window` pages and the Command Center dock now share that higher stack. Show in Canvas still acts on one display while arranging, autosave while arranging is unchanged, and hiding the last display still closes the Canvas.
- **Verification:** `scripts/test_command_center_pages_in_canvas.mjs` (headless Chrome: arrange mode, right-click a tile, then every Command Center nav page is visible, has z-index above the stage, and receives clicks; the same holds for Visibility in Canvas perform mode; Show in Canvas still targets the one open display).
- **Symptoms:** While a Canvas is open, the Command Center can show Display Settings, but clicking any other page (Visibility and the rest of the nav) does not bring that page forward.
- **Notes:** Area: `public/styles.css` (`body.node-layout-canvas-active`). The Mini Canvas corner preview still hides while the full Canvas is open, by design, and says it will show when the Canvas closes; the Mini Canvas Command Center page itself is usable.

### Disabling any module stops the audio engine — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `03f77bae`. Root cause: `nodeGraphLiveConnectionUpdatePayload` sent `reachableNodes: []` (the live plan has no reachable list), and the worklet read an empty list as "nothing is reachable", so the native graph compiled 0 nodes and stayed silent until a full `setPlan`. Introduced by `f3837918` (Compile only reachable nodes into the native audio graph). The payload now leaves the lists out when the plan has none, and `storeNativeGraphReachableFromPlan` treats an empty list as no list. Shared path, so it covers every module's enable / disable toggle.
- **Verification:** `scripts/test_bypass_keeps_audio.mjs` (headless Chrome: Display In -> Subpixel -> Screen Glass -> Display Out next to Hypersaw2 on Output; disabling and re-enabling each display module keeps the output peak around 0.33 with no "nodes=0" / "graph not compiled" status). The same test fails on the commit before the fix.
- **Symptoms:** With the engine playing, disabling Subpixel (or any other module) with its enable toggle makes the audio stop. Re-enabling the module does not bring the sound back. The plan pill shows "native graph: graph not compiled". Repro patch: `patches/bugs/audio engine stopping.json`.
- **Notes:** A bypass toggle keeps the plan shape, so the host sends a `setConnections` update instead of a full `setPlan`. Area: `nodeGraphLiveConnectionUpdatePayload` in `public/node-graph-live-runtime.js`, `storeNativeGraphReachableFromPlan` in `public/node-live-audio-worklet-native-graph.js`.

### Subpixel glow collapses when Gap is large — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `85cb297c`. Root cause: the in-pass `profile()` glow radius was proportional to the gapped core width, so raising Gap shrank the halo with the site and the RGB elements looked like hard thin pixels. `maskProfile()` now keeps the default-gap look at Gap 0.2 or below, and above that grows the inward and outward spreads from the default-gap stripe softness by gap / 0.2, so the glow keeps bleeding into the dark matrix while the gaps stay visible. Scanlines still use the unscaled `profile()`. Same shader on the per-display lane path and the Viewport chain path.
- **Verification:** `scripts/test_subpixel.mjs`. Headless Chrome renders at Gap 0.2 / 0.5 / 0.85 (Pixel Size 24, Glow 0.25): default-gap before and after are identical (0 pixels changed); larger gaps keep a soft halo and a visible dark matrix.
- **Symptoms:** Raising Gap on the Subpixel picture module kills the soft glow, so the RGB sites look like hard separate pixels instead of keeping that soft bleed into the dark matrix.
- **Notes:** Area: `public/modules/subpixel/subpixel-gl.js`.

### Subpixel layout choices are cramped on the face — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `85cb297c`. The six long layout names were a divided `kind: "choices"` button row that did not have enough room. Layout now uses the shared face choice switch (`kind: "cells"`, one horizontal cell). The parameter key, values (0–5) and labels are unchanged, so saved patches load as they did.
- **Verification:** `scripts/test_subpixel.mjs` (face row is the choice switch; the six choice labels and range are unchanged).
- **Symptoms:** The six layout names (Stripe RGB, Stripe BGR, Stripe RGB H, PenTile, Aperture Grille, Shadow Mask) are shown as a divided button row that does not have enough room, so the labels are hard to read.
- **Notes:** Area: `public/modules/subpixel/subpixel-register.js`.


### Bug-panel log floods with parameter changed / parameter synced — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `04f01660`. `setNodeGraphScriptStatus()` in `public/node-graph-script-status.js` still updates the help strip for every status, but routine per-tweak statuses are filtered out of the `SE.VM` / bug-panel log in one shared place. Autosave messages, errors (including a quiet status with a "; schedule blocked" suffix), and real status changes still log. Also silenced as equally spammy on the same path: metadata synced, slider adjusted, seed changed, parameter returned to default, and timing synced. Explicit "parameter reset to default" still logs.
- **Verification:** `scripts/test_script_status_quiet_log.mjs`.
- **Symptoms:** Every parameter tweak writes `LIVE vm [status] parameter changed` and `LIVE vm [status] parameter synced` into the bug-icon log. Nothing turns those lines off. Autosave messages should keep appearing.
- **Notes:** Parameter writes share the script-status bridge. The help strip / status pills still need the updates; only the log should stay quiet.

### Engine start fails with "error" (nodeGraphTriggerLaw is not a function) — FIXED

- **Reported:** 2026-12-02, by the owner (the Engine panel showed `error` with the plan row replaced by a PORTAL_DEBUG line)
- **Fixed:** 2026-12-02, `301f14fd`. Root cause: the Trigger law reader `nodeGraphTriggerLaw()` (`public/node-graph-live-runtime.js`) has the same name as the number slot `globalThis.nodeGraphTriggerLaw` that the plan publishes for the JS twin. A global function and that slot are one property, so publishing the law replaced the function, and the next call (`syncNodeGraphTriggerLawControl`) threw. The first plan was blocked ("plan blocked: nodeGraphTriggerLaw is not a function"), the start was rolled back and the status ended on `error`. The reader is now `nodeGraphPatchTriggerLaw()`; the slot keeps its name (the JS twin, the test and the docs read it).
- **Verification:** `scripts/test_display_chain_live_and_engine_start.mjs` (headless Chrome: Play with Display In / Screen Glass / Display Out in the patch reaches "running" with no plan block; it showed the error before the fix).
- **Symptoms:** Pressing Play leaves the Engine status on `error`, the engine idle and the schedule stopped. The real reason sits only in the status tooltip, because the plan row was overwritten (next entry).
- **Notes:** Introduced with the Trigger law switch (TRIGGER-LAW-SWITCH-1). It blocked every patch, not just Display chains.

### The PORTAL_DEBUG report is console only: the debug button does not get it, and it overwrites the plan status — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `301f14fd`. The worklet posts a PORTAL_DEBUG report on every compile. The main thread only called `console.log` and set the plan status to "PORTAL_DEBUG is in the console — copy that", which hid the real plan result ("plan blocked: <reason>"). Now each new report is written to the bug panel log with `SE.NOTE` (so the panel's Copy button carries it with no console) and is kept in `globalThis.nodeGraphPortalDebug`. The plan status is no longer touched.
- **Verification:** `scripts/test_display_chain_live_and_engine_start.mjs` (the report is in `SE.entries()` after Play and the plan pill never shows it).
- **Symptoms:** The Engine panel plan row read "PORTAL_DEBUG is in the console — copy that", and the debug (bug) button's log did not contain the report.
- **Notes:** The report is a normal compile report, not an error. It is only logged when its text changed since the last one.

### Screen Glass (and every Display chain picture module) goes black while the transport is stopped — FIXED

- **Reported:** 2026-12-02, by the owner (Display In -> Screen Glass -> Display Out, Screen Glass face black)
- **Fixed:** 2026-12-02, `301f14fd`. Regression from DISPLAY-IO-2: the picture modules keep stepping with the engine stopped only while `nodeGraphScreenFxState.active` (the Viewport In / Out chain) is on. With only Display In / Out in the patch that flag is off, so a stopped transport counted as "paused", the face never ran its step and stayed black. New shared flag `nodeGraphScreenFxState.live` (`active` or Display In / Out in the patch, `public/node-graph-screen-fx.js`) replaces `.active` in all 15 picture modules' display and ui files.
- **Verification:** `scripts/test_display_chain_live_and_engine_start.mjs` (stopped transport: the Screen Glass lane input and output are the source display's colour, not black) and `scripts/test_display_io_lanes_browser.mjs` (still passes).
- **Symptoms:** Screen Glass face fully black with controls set and the chain wired, transport stopped.
- **Notes:** With no plain display module in the patch there is no preview source, so Display In has nothing to hand on and the chain modules' own faces stay black (by design, Decision 1 of DISPLAY-IO-2); the status for that is not shown anywhere yet (see the Open entry on chain status).

### Garbled characters (mojibake) in the source — FIXED

- **Reported:** 2026-12-02, by the owner (the PORTAL_DEBUG status line showed garbage characters where the dash should be)
- **Fixed:** 2026-12-02, `301f14fd`. Double-encoded UTF-8 (text that was saved as UTF-8, read as Windows-1252 and saved again, sometimes twice) repaired back to the intended characters in `public/node-graph-live-runtime.js` (58 lines, including the vm debug placeholder and the secure-context message), `public/modules/metamodule/metamodule-core.js` (23), `public/modules/spectrogram/spectrogram-gradient-editor.js` (53, including the user-visible gradient hints) and `public/node-graph-jack-chrome.js` (17; one of them was the 📺 port-key compare, which could never match). The repair decodes each garbled run back to bytes and re-reads them as UTF-8, so only garbled runs changed.
- **Verification:** Re-scan of the four files finds no garbled runs; `node --check` on each; the engine-start test above.
- **Symptoms:** The PORTAL_DEBUG line in the Engine panel read "... console", then three garbage characters instead of the dash, then "copy that"; and similar garbage in a few hints and comments.
- **Notes:** Still garbled, not touched: comments in `public/modules/fbmField/fbm-field-gl.js` and `public/modules/metamodule/metamodule-register.js`, C++ comments in `native_modules/*` and `library/include/soemdsp/math/scalar_helpers.h`, a few docs (`docs/APP_POLICY.md`, `docs/LOFI_PITCH_SHIFT_PLAN.md`, `docs/SPECTRAL_DISPLAY_UPGRADE_PLAN.md`), and tooltips inside saved patches under `patches/`. Engine C++ is mid-edit by other agents, so it was left.

### Clock Rate typing above max does not raise the parameter max — FIXED

- **Reported:** 2026-12-02, by the owner
- **Fixed:** 2026-12-02, `63eea6c1`. Typing past a slider end now extends that end to the typed value, capped at hardMax/hardMin when those ceilings exist, instead of skipping the shared extend path whenever a wider type-in ceiling is set. The ceiling itself is not written into paramMeta unless the typed value reaches it. The same shared-path fix also covers Hyperpluck Darkness, Velvet Reverb Darkness, Velvet Reverb Taps, Sturmian Grid Reset after, and Mix / Stereo Mix Amp (those Mix files were not edited).
- **Verification:** `scripts/test_typed_parameter_maximum.mjs` (Clock Rate 100 raises max to 100 not 999; values past hardMax cap at 999; Hyperpluck-style 80 raises max to 80 not 1024).
- **Symptoms:** Typing a Clock Rate value above the current parameter max leaves the max unchanged. Other parameters raise their max to fit the typed value.
- **Notes:** Clock Rate uses the shared typed-range path, but a type-in hardMax (999 Hz) made that path skip the extension entirely. Other Rate parameters (oscillators, sequencers) have no hardMax, so they already extend.

### A module overlapping another module sends its clicks to the one underneath (Inv over Keyboard presses a key) — FIXED

- **Reported:** 2026-12-01, by the owner
- **Fixed:** 2026-12-01, `e9e7739b`. Root cause (two parts). (1) `nodeGraphGlHitPointerDown` (and the right click and hover help paths) returned early for any native target such as the Keyboard surface (`nodeGraphGlHitKeepsNativeTarget`) without asking whether a module drawn in front covers the point. A module's HTML has pointer-events off, so a front module with no native control of its own (Inv) lets the press fall through to the control behind it, which took the key press. New `nodeGraphGlHitNativeCovered` (`public/node-graph-gl-graph.js`) makes a native target under a front plate count as covered, so the front module is hit, selected and dragged; the Keyboard's own document right-click handler and the hover help use it too. (2) Raising a module (every select / press raises it) re-sorted the drawn layers but not the hit-test plate records, so a raised module was drawn in front yet still counted as behind the module it covers. `nodeGraphModuleRaiseToFront` now calls `nodeGraphGlGraphSyncStackOrder`.
- **Verification:** `scripts/test_module_zorder_hit.mjs` (headless Chrome: Inv in front of Keyboard takes the press, is selected and gets the right click; the keys still play where Inv does not reach; Keyboard in front keeps the shared part; raising either module swaps who takes it). Failed before the fix.
- **Symptoms:** When a module (for example Inv) overlaps another (for example Keyboard), clicking the part of Inv that covers the keyboard presses a key instead of selecting or using Inv. Z order does not seem to apply to selection or clicks.
- **Notes:** Expected: the module drawn on top wins every click, drag, selection and display interaction, and selecting a module raises it to match what is drawn.

### Un-showing one display from the canvas in the Command Center clears the whole canvas — FIXED

- **Reported:** 2026-12-01, by the owner
- **Fixed:** 2026-12-01, `a30f24f9` and `ccbf8188`. Root cause: the Show in Canvas / Show module boxes in Display Settings acted on the whole selection (`nodeGraphLayoutCanvasSelectionIds`), and a patch-view selection carries into the Canvas, so with every tile selected the un-tick un-showed every display, emptied `view.canvases.root.elements` and closed the Canvas. They now act on the one display whose Display Settings is open while a Canvas is open (the whole selection is still pinned as a group when the Canvas is off), and the Canvas closes when its last display goes. A second cause for the lost layout: autosave and the unload flush were switched off whenever a Canvas was active, so an arrangement was lost on refresh; arranging (edit mode) now saves like any other edit (the perform page still never saves). A third: the Display Settings window restored after a refresh showed the box unticked for a shown display; the box is now synced on restore and when the Canvas mode changes.
- **Verification:** `scripts/test_canvas_unshow_one_display.mjs` (headless Chrome: three displays arranged, all selected, right-click one tile and un-tick Show in Canvas, only that display leaves and the others keep their rects; the arrangement survives a refresh; the remaining displays can be un-shown one by one and the Canvas closes after the last).
- **Symptoms:** In canvas mode while arranging, the owner right-clicked to open the Command Center and un-showed one display from the canvas. All displays went away and the canvas was completely reset (the arrangement was lost).
- **Notes:** Expected: only that one display leaves the canvas and every other display keeps its position and size, also after a refresh. Possibly related to the earlier fix that unified the DSF F-toggle canvas and arrange sources of truth (`public/node-graph-layout-canvas.js`, `ui.showInCanvas`).

### Modules show no IO by default — FIXED

- **Reported:** 2026-11-26 (as "Output Mono shows no IO by default"); the owner confirmed 2026-12-01 that it is not just Output Mono and not intended.
- **Fixed:** 2026-12-01, `2077003d`. Root cause (two parts). (1) A module added to the patch was rebuilt into the GL chrome before its jack positions were published, so it got no IO pills (its jacks are switched off in View A, the pills are the only IO shown), and nothing rebuilt it after the publish. It showed no IO until something else redrew. `nodeGraphGlGraphIoPills` now remembers such a module and `nodeGraphModuleGeometryPublishFromDom` triggers one rebuild when its jacks land. (2) Modules with no pill strip (Portal, Meta In / Out, Voice jacks, Metamodule, Group) had their jacks switched off by View A with no pills to stand for them, so they never showed IO. View A now only collapses the jacks of modules that have the strip.
- **Verification:** `scripts/test_default_io_visible.mjs` (headless Chrome: 6 display modules and 4 portal modules added to an empty patch show pills / jacks with no other redraw; a module with `ui.ioHidden` stays without pills; View B unchanged). `scripts/test_io_view_compact_label_browser.mjs` still passes.
- **Symptoms:** A module added from the browser or a patch spawns with no visible IO circles. Every display module (Output, Gain, PolyBLEP, Input) showed empty strips until a redraw, and Portal modules showed no jacks at all in View A. Tab (View B) showed the full jacks.
- **Notes:** The 2026-11-27 recheck called this intended View A behavior ("compact side pills and no individual jacks"). It was half right: View A collapses jacks into pills, but the pills themselves were missing. Saved patches that hide a module's IO (`ui.ioHidden`) are untouched.

### Viewport In changes circuit-builder grid lighting; grid nearly vanishes after removal — FIXED

- **Reported:** 2026-12-01
- **Fixed:** 2026-12-01, `25ccc04c`. Root cause: Viewport In turns on the screen-fx composite, which treats the plate canvas as premultiplied (so the GPU grid lights and module glows look correct). The normal 2D present path copied those same premultiplied pixels onto a canvas whose compositor treats them as straight alpha, and the browser multiplied them by alpha again, so the grid nearly vanished once Viewport In was removed. The 2D present path now un-premultiplies alpha-blend batches; face textures stay premultiplied for the composite. The grid looks the same with or without Viewport In, and after it is removed.
- **Verification:** `scripts/test_viewport_in_grid_light.mjs` (headless Chrome: workspace screenshots before adding Viewport In, with it present, and after removing it; grid halo brightness stays up and the three views match).
- **Symptoms:** If a Viewport In module is in the circuit builder, the workspace background grid lighting changes. After the Viewport In module is removed, the grid basically disappears.
- **Notes:** The circuit-builder background grid changes brightness while a Viewport In module exists, and after that module is deleted the grid nearly vanishes. Likely suspects are shared WebGL state that Viewport In changes and does not restore (blend func, framebuffer binding, viewport/scissor, a program uniform such as brightness/exposure/alpha, colour mask), a global lighting or room-dimmer value it sets, or a teardown path that leaves a value at 0. The grid should look the same with or without Viewport In, and be fully restored after removal.

### Sturmian Grid lines disappear and gridlines go missing depending on zoom — FIXED

- **Reported:** 2026-12-01
- **Fixed:** 2026-12-01, `ef82243f`. Two causes. (1) The shader drew its 1 px gutters only when a cell was 16 px or more, so every grid line vanished at once when zooming out (and the track and playhead strokes doubled up to 2 px). Gutters are now 1 device px at every zoom from a 4 px cell up, from one JS `layoutGutter` rule shared by layout and shader; the grid still never stretches (whole-pixel cell, centered black margin). (2) At a fractional device scale (125 / 150 / 175 percent, browser zoom) the workspace GL canvas was composited bilinearly at a fractional offset, which smeared or lost 1 px lines in any pixel-snapped face. `nodeGraphGlGraphFit` now has the canvases sample nearest while they are 1:1 with the screen, and `nodeGraphGlGraphSeatCanvas` seats them just off the half-pixel tie where nearest sampling still doubles and drops rows. A 3x phone (canvas scaled up by the 2x cap) keeps the smooth filter. A cell under 4 px still has no gutters (nothing sensible to draw).
- **Verification:** `scripts/test_sturmian_pixel_perfect_chrome.mjs` (headless Chrome, zoom 0.37 to 2.1 x device scale 1 / 1.25 / 1.5 / 2, reads back the face texture and the composited page pixels: screen equals texture, every line present, 1 px thick, even pitch). 24 of 24 pass; 14 of 24 failed before. Also passed at 1.1 and 1.75 and with the canvas offset moved by 0.3 / 0.55 / 0.8 CSS px.
- **Symptoms:** In the Sturmian Grid, grid lines disappear and some gridlines are missing, depending on the workspace zoom (and screen scaling). Strokes are not uniform.
- **Notes:** `1b57e918` sized the face texture to the quad's device pixels but lines still drop out at some zooms, so texture pixels, the quad's device-pixel rect and the cell pitch still disagree somewhere. Wanted: a pixel-perfect fix with an integer pixel pitch and an integer line width (at least 1 device px) at every zoom and device scale. The display does not need to stretch to fill its whole area (uneven outer edges are fine) so every line and cell is drawn. See `public/modules/sturmianGrid/sturmian-grid-ui.js` (`sturmianGridLayout`, `sturmianScreenSize`) and `sturmian-grid.glsl` (gutters only when the cell is at least 16 px).

### Music Player stopped working — FIXED

- **Reported:** 2026-12-01
- **Fixed:** 2026-12-01, `2b8b0414`, confirmed solved by the owner
- **Symptoms:** The Music Player module no longer plays.
- **Notes:** Repro patch is `patches/bugs/music player stopped working.json`. Check the Music Player script includes in `public/index.html` and `public/perform.html` (those pages were rebuilt from a 1:26 PM snapshot during `7f353428`), the audio decoding and streaming path, unipolar trigger changes in `7f353428`, shared playback code, and whether worktree wasm is leftover from a verification build.

### Restored view drifts away after a page refresh — FIXED

- **Reported:** 2026-12-01
- **Fixed:** 2026-12-01, `6c5b6220`. Root cause: after the saved pan/zoom was restored, the empty-viewport safety net (`nodeGraphRecoverViewportIfModulesOffscreen`, run from session restore and again by the boot retries) autoframed the patch whenever no module was on screen, replacing the restored view. A saved view with no module showing (looking at empty space, panned away from the patch) therefore jumped on every refresh. A view restored from the user's own session is now kept as-is (`nodeGraphMvp.workspaceViewRestored`). The shipped default session, `?autoframe=1`, `?resetview` and an absurd saved pan (beyond 1e7) still get the safety net.
- **Verification:** `scripts/test_view_restore_stays.mjs` (headless Chrome: a view showing no module is exact after reload and after boot settles; a corrupt pan is still recovered). Before the fix, the same scenario reframed to a different pan and zoom during boot.
- **Symptoms:** After refreshing the page, the saved view (pan and zoom of the node graph) is restored, but then moves away from where it was. It does not stay put.
- **Notes:** Something runs after the restore and overrides it: a fit or center on load, the startup zoom and readiness logic (see the earlier startup zoom race fix), a resize or devicePixelRatio handler, a late layout or font load refit, or a save that happened before the restore. Check the boot and readiness commits `72c180fc` and `f5d9f05f` too.

### Wire drop target flickers on the outer half of a collapsed IO circle — FIXED

- **Reported:** 2026-11-29, by Argi
- **Fixed:** 2026-12-01, `aff6daa8`. Collapsed IO is the View A pill. Its real jacks and labels are skipped by the GL hit test, and the circle's outer half sits past the module wall with no plate, label or DOM jack under it, so only the inner half resolved. The pill is now one drop target across its whole disk (`nodeGraphGlHitPill`, same square as a jack): `patchPointTargetFromPoint` lands it on the side's first jack, ahead of parameter rows and the empty workspace, and the GL hover element resolves it too. Mid cable, row chrome under the pointer no longer clears the hover verdict before the proximity pass.
- **Verification:** `scripts/test_pill_drop_target.mjs` (both halves hit, wrong-side source misses, covered pill misses, hover not cleared mid cable). No browser run: eyes-on check by Argi.
- **Symptoms:** When dragging a wire onto a collapsed IO, the drop target (hover/snap) appears and disappears if the pointer is over the part of the IO circle that sticks out past the module edge. The inner part (the inlet/outlet plus its label, inside the module) works fine.
- **Notes:** Looks like two hitboxes: one inside the module (port plus label) and one for the outer half of the circle. The outer half probably fails or alternates with the module-body hit test, so the target toggles every move. The port hit area should cover the whole visible circle, including the part outside the module, and win over the empty workspace. Check the port hit test in `node-graph-wires.js` / `node-graph-gl-graph.js` for collapsed-IO geometry.

### Dangling wire end dot renders pixelated and opaque while dragging (regression) — FIXED

- **Reported:** 2026-11-27, by Argi
- **Fixed:** 2026-12-01, confirmed solved by the owner
- **Symptoms:** While dragging a wire, the dot at the loose (unconnected) end has no antialiasing and no alpha. It looks pixelated, with hard edges, fully opaque.
- **Notes:** Regression, probably from the recent wire-drag gesture and perf changes (`82380fa0` / `fdfda54f`, `node-graph-wires.js`, gesture-only cable updates). The dot may now be drawn through a different path (a hard-edged quad, or with blending off) instead of the usual smooth, alpha-blended dot shader.

### Output module Waterfall draws the zero line during silence (regression) — FIXED

- **Reported:** 2026-11-27, by Argi
- **Fixed:** 2026-12-01, `aff6daa8` (first committed as `7461981b`, since squashed). The waveform stroke added later (`waveYs`) never got the silence rule the bars already had, so it drew the 0 line for quiet audio. A column whose raw extent is at or below Planck now draws no stroke, using the shared `nodeGraphPlanck()` via `nodeGraphWaterfallExtentIsSilent`.
- **Verification:** `scripts/test_waterfall_silence_stroke.mjs` (silent levels draw nothing, just above Planck still draws, both stroke inks).
- **Symptoms:** The Waterfall display on the Output module draws its "0 line" when the audio is below the silence threshold. It should stay blank.

### Sturmian grid draws uneven stroke widths — FIXED

- **Reported:** 2026-11-27, by Argi
- **Fixed:** 2026-12-01, `1b57e918`. The cells were already whole-pixel with an integer centered margin (the layout never stretched). The cause was the face texture size: it was `round(css x zoom)` but the GL graph snaps the quad to `round(css x zoom x device scale)` device pixels, so at any devicePixelRatio above 1 the nearest-neighbour copy duplicated or dropped texel rows and the 1 px gutters came out 1 or 2 px. `sturmianScreenSize` now sizes a workspace plate in device pixels (`nodeGraphGlGraphSharpenScale()`), so texture and quad are 1:1.
- **Verification:** `scripts/test_sturmian_device_pixel_texture.mjs` (texture size equals the compositor snap size at devicePixelRatio 1 to 2 and fractional zooms; fails on the old code). Headless Chrome at devicePixelRatio 1.25: vertical gutters were 1 px / 2 px in a 868 : 281 mix, now 1 px only. Eyes-on check by Argi still wanted.
- **Symptoms:** At a fixed zoom the Sturmian grid sometimes draws 2-pixel horizontal black strokes and 1-pixel vertical strokes, unevenly and intermittently.
- **Notes:** Argi's likely fix: let the grid fit itself to whole-pixel cell sizes instead of stretching to fill the display exactly. The outermost edges can be uneven (leftover margin) if needed. Stretching to fill forces fractional cell sizes, so strokes land on half pixels and round to 1 or 2 px.

### Boot can report ready before deferred module definitions register — FIXED

- **Reported:** 2026-11-27, in PASTE-10.
- **Fixed:** 2026-11-27, `72c180fc`. Startup now awaits the deferred-script load events before patch/module readiness. The eight-second watchdog only reports a slow load and no longer races startup or marks the interface ready early.
- **Verification:** `test_boot_deferred_modules.mjs` throttles Chrome CPU 8×, waits for earliest readiness, checks all 12 factory module types, loads a full factory patch, and spawns Analog Distortion. `test_event_binding_boot.mjs` also passes.

### Text sharpens in two visible passes after camera settle — FIXED

- **Reported:** 2026-11-27, by Argi.
- **Verified:** 2026-11-27, `144f7ce8`. The per-stack browser probe records exactly one visible text-stack transition per changed stack, zero repaint for unchanged stacks, and verifies every stack ends at the settled zoom × device scale with no fallback atlas. One guitar-pluck run: 21/21 changed stacks repainted once; 23 shared glyph-atlas bake completions were counted across 13 final camera atlases.
- **Notes:** Atlas bakes are shared by font and pixel size, so their raw count is not one-to-one with module text stacks. The visible transition count is the regression criterion.

### Input regressions after PASTE-9 (middle pan, drag-in, snake wire selection) — FIXED

- **Reported:** 2026-11-27, by Argi (via Badger)
- **Symptoms:** (1) Middle mouse no longer pans or zooms, though WASDQE still works. (2) No module can be dragged in from anywhere. (3) Snake select can't select a wire.
- **Fixed:** 2026-11-27, `f5d9f05f`. `4efc7120` removed both duplicate Magnifier script includes, but workspace event binding still registered `beginNodeGraphMagnifier` without a guard. That ReferenceError aborted the workspace binder before pan, placement, and marquee listeners were attached. Restored one include in each page and improved binding diagnostics to print the message and stack.
- **Verification:** `test_event_binding_boot.mjs` reports no binding errors; `test_paste10_pointer_recovery.mjs` performs a real middle drag, wheel zoom, and MIDI store drag-in; `test_gradient_drag_grip.mjs` verifies Gradient and Mutator drag-in; `test_selection_snake.mjs` now finds and crosses a real on-screen wire with the mouse and checks wire selection (no programmatic fallback).

### Module drag makes shrunk title text flicker big to small — FIXED

- **Reported:** 2026-11-27, by Argi
- **Fixed:** 2026-11-27, `008071d3`. The focused narrow-title drag probe retains the same GL module record and reports zero text calls and atlas bakes during the drag.
- **Symptoms:** While dragging a module, a title too long to fit (so it gets shrunk to fit) jitters from full size to the shrunk size, then stays small.
- **Notes:** Probably related to the text-redraw group below (module drag text rebuild, fixed in `82380fa0`). The title seems to be drawn at full size for a frame before the fit-to-width shrink is applied again, so the fitted size isn't kept in the retained text record during a drag.

### Right double-click on a module title acts like left double-click — FIXED

- **Reported:** 2026-11-26, by Argi
- **Fixed:** 2026-11-27, `167b8490`. Both DOM and GL title-action paths now require the left button.
- **Symptoms:** Double-clicking a module title with the right mouse button triggers the same action as a left double-click.
- **Notes:** The title double-click handler probably doesn't check which button was pressed (`event.button === 0`). Right-click should keep its own behavior (context menu or selection).

### Module title text remains visible while editing — FIXED

- **Reported:** 2026-11-27, by Argi
- **Fixed:** 2026-11-27, `bec022e3`. Targeted browser probe confirms the old GL title is hidden during edit, committed text appears, and cancel restores the committed title.
- **Notes:** Title edit/commit/cancel now dirties only the owning module's GL value chrome and presents once per completed action.

### Text redraws during drag, pan, zoom, and wire pull — FIXED

These reports probably share a root cause: text in the GL text and label rendering rebuilds or re-renders when it shouldn't. MasterBot owns the viewport, text, and culling rendering code and is partway through a module display rewrite (`docs/MODULE_DISPLAY_REWRITE_PLAN.md`).

- **Notes:** The owner's theory (2026-12-01): text recalculates its size on every redraw instead of remembering it, even when the size has not changed (no zoom). A pan can trigger this because the text re-quantizes to the pixel grid, and in doing so throws away its last size.

#### Module drag redraws text on every pixel - FIXED

- **Reported:** 2026-11-25, by Argi
- **Fixed:** 2026-11-26, `82380fa0`. Retained module GL records move and reorder without rebuilding text; gesture test verifies zero text calls and atlas bakes.
- **Symptoms:** Clicking a module's title to drag it makes the text redraw before the module has even moved. After that, the text redraws on every pixel the mouse moves.
- **Notes:** Grouped with the other text-redraw reports above.

#### WASD panning leaves text blurry - FIXED

- **Reported:** 2026-11-25, by Argi
- **Fixed:** 2026-12-01, `eebce549`. Cause: the end of a WASD pan repainted GL through a full rebuild, which re-recorded every text stack with fallback atlases (10 of 22 stacks changed and 2-3 stayed soft on the bass2 fixture). Fitted labels also lost their fitted size after the atlas sweep, and the paused sharpen job was never resumed. Now a camera-only gesture end keeps the module records, fitted bake sizes are remembered, and a paused sharpen job restarts the settle loop. Verification: `scripts/test_text_pan_zoom_settle.mjs` (pan and long pan: 0 stack changes, 0 text records, 0 fallbacks, 0 soft stacks at dpr 1 and 1.5).
- **Symptoms:** Panning with WASD seems to make text rebuild. After panning stops, the text stays blurry for about a second.
- **Notes:** Grouped with the other text-redraw reports above. A focused probe reports no GL text calls or atlas bakes during WASD pan, but this is not visual confirmation. The owner later confirmed the symptom and asked for a fix.

#### Zoom then middle-mouse triggers a leftover text redraw - FIXED

- **Reported:** 2026-11-25, by Argi
- **Fixed:** 2026-12-01, `eebce549`. Cause: the middle-button release (and a WASD pan) ended a camera gesture with a full GL rebuild that re-recorded every stack mid-sharpen, so every stack changed twice after the wheel stopped. Now the gesture end keeps the current records and the zoom sharpen finishes with one swap per stack. Verification: `scripts/test_text_pan_zoom_settle.mjs` (zoom then middle press, middle drag, or WASD: each stack changes once, none goes soft again, all end 1:1).
- **Symptoms:** After zooming, simply pressing the middle mouse button down triggers another text redraw it doesn't need. The redraw after the zoom may not have finished, and the mouse-down completes it — or something else is going on.
- **Notes:** Grouped with the other text-redraw reports above. A focused probe reports no GL text calls or atlas bakes after zoom then middle press, but this is not visual confirmation. The owner later confirmed the symptom and asked for a fix.

#### Wire drag from Flower Child re-renders text - FIXED

- **Reported:** 2026-11-25, by Argi
- **Fixed:** 2026-11-26, `82380fa0`. Gesture-only cable updates retain module ink; real Clock and Flower Child wire-pull tests verify zero text calls and atlas bakes.
- **Symptoms:** Dragging a wire out of the Flower Child filter makes text re-render. This is probably not limited to that one module.
- **Notes:** Grouped with the other text-redraw reports above.

#### Wire drag is slow, with a low framerate - FIXED

- **Reported:** 2026-11-26, by Argi
- **Fixed:** 2026-11-26, `82380fa0`. Removed duplicate pointer-move paints and full plate/plan refreshes. Measured mean frame time improved from 25.47-30.90 ms to 16.67 ms on the focused fixture. Broader camera-performance limits remain documented in `TEXT_KEYBOARD_BUGFIX_REPORT.md`.
- **Symptoms:** Dragging a wire is slow, with a low framerate. This may be caused by the constant text redraws in this group.
- **Notes:** Grouped with the other text-redraw reports above. Measure frame time while dragging a wire, before and after a text-redraw fix.

### Deleting Viewport Out dims or hides the workspace grid — FIXED

- **Reported:** 2026-11-25, by Argi
- **Fixed:** 2026-12-01, confirmed solved by the owner
- **Symptoms:** Deleting the Viewport Out module makes the circuit builder grid lines dim until they seem to disappear, as if Viewport Out has to exist for the workspace background to render correctly.
- **Notes:** MasterBot owns viewport and workspace rendering. See also the module display rewrite in `docs/MODULE_DISPLAY_REWRITE_PLAN.md`. Rechecked directly on 2026-11-27 by adding Viewport In → Viewport Out, then deleting Out and comparing the workspace screenshots; the grid did not visibly dim in this run. No fix was indicated, so this remains open.

### Keyboard key color highlighting is missing or intermittent - FIXED

- **Reported:** 2026-11-25, by Argi
- **Fixed:** 2026-11-26, `82380fa0`. State changes dirty owning module chrome; Grid also uses the shared GL painter/hit route. Real stopped-transport pointer/pixel tests cover plain, Shift, Ctrl and chord-slot colors without starting DSP.
- **Symptoms:** Keyboard key color highlighting (blue, gold, and the other highlight colors) doesn't work, or works only sometimes, on any click, including Shift-click and Ctrl-click.
- **Notes:** Argi suspects this regressed when timer polling (`setInterval`) was converted to event-driven updates, so the keyboard likely lost a refresh a timer used to drive. Check MasterBot's conversion commits `958808b4`, `9eb8b7ca`, `cb686247`, and `9ab21898` first. In Argi's words, the keyboard "doesn't really update properly" and isn't highlighting at the moment.

### Music Player will not replay after a track ends — FIXED

- **Fixed in:** `7553e6e8`
- **Notes:** Previously logged 2026-11-20 (via MasterBot from Argi). The Music Player module would not replay music after it finished playing.

### Screen Glass effects render unevenly on rectangular aspects — FIXED

- **Fixed in:** `6bd82f17`
- **Notes:** Previously logged 2026-11-20 (via MasterBot from Argi). Screen Glass effects like screen fringe rendered unevenly: a rectangular aspect made horizontal edges sharper or softer than vertical ones. Likely needed aspect-correct distances so all sides match.

### MIDI Listen dropdowns — FIXED

- **Fixed:** 2026-12-01, confirmed solved by the owner
- **Notes:** Logged earlier. No detail recorded yet.

### Monitor DOM graphics — FIXED

- **Fixed:** 2026-12-01, confirmed solved by the owner
- **Notes:** Logged earlier. No detail recorded yet.

### Elan's `cursor: move` breaks the no-arrow-cursor lint — RESOLVED (approved exception)

- **Status:** resolved, kept as an approved exception (2026-12-01): the owner likes the four-way move cursor on the Patch View label
- **Notes:** `cursor: move` at `styles.css` around line 12715 (`cfbaa592`) breaks the no-arrow-cursor lint (APP_POLICY §24).
