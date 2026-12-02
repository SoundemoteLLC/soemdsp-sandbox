# DISPLAY-IO-2: Display In / Display Out, one chain per display

Status: built 2026-12-01, not pushed, for retest in the sandbox app (see §0 "As built"). Plan text below is the original plan. Decisions from Argi, 2026-12-01 (t59u). Origin: Argi, 2026-12-01 ("this needs to edit the displays of every display pre-rendering... it can't be thrown on top like viewport io. it needs to be organically done per display, and efficiently ideally."). Written by Badger from a read of the current `master` tree. No code was changed.

Supersedes the screen-layer design in `docs/DISPLAYS_IN_OUT_PLAN.md` (built in `543d7a36`): its "faces layer", Phase 3 "tile map / Per Display" and "Mask to tiles" are replaced by this plan. Fixes the known limit written into `docs/handoffs/ready/RGB-SUBPIXEL-1.md` (second follow-up, `60b54c20`): "Anchoring the grid to each tile would need a world-space Display In layer; that is a separate core change." This is that change, done the other way round: no layer at all.

Related: `docs/VIDEO_GRAPH_PLAN.md`, `docs/DISPLAY_SCALE_REWRITE.md` and `docs/APP_POLICY.md` §1, §3, §15, §16, §23, §24.

## 0. As built (2026-12-01)

Commits (local, not pushed): `00007a51` step 1 (lane registry, pure test), `75ef01e9` step 2 (lanes switched in, the screen-sized layer, its capture and Mask to Tiles deleted), `a8671e19` step 3 (Subpixel per display, browser test), `3fb13251` steps 4 and 5 (every stateless picture effect and Screen Space Shader), `64f38568` (took back two unrelated `?v=` bumps swept into `3fb13251`), `f68f8544` step 9 (Video Delay and Image Ghost, cost probe).

- Lanes live in `public/node-graph-display-lanes.js`. Each module registers `nodeGraphDisplayLaneRegister(type, { options: nodeGraph<P>StepOptions, gl: "<P>", key })`; its face and its lanes read the same options function.
- Chain modules: Subpixel, Brightness Contrast, Chroma Color, Screen Glass, Place, Aberration, Kaleidoscope, CRT Raster, Screen Shake, Bloom Glow, Analog Signal, Analog Distortion, Screen Space Shader (own adapter in `node-graph-screen-fx.js`, `uResolution` = the display's size), Video Delay and Image Ghost (one history per display, run every frame). Anything else in the chain gives the status "not per-display yet: <Label>" and raw displays.
- Video Feedback is now Spectrum Circle and has no 📺 in, so it cannot sit in the chain; nothing to adapt.
- Kaleidoscope feeds back its own last frame and its options carry a frame counter, so its lanes re-run every frame (each display keeps its own history), like the stateful modules.
- Preview (step 6) differs from the plan: Display In publishes the preview lane's input by reference, so every chain module's own face runs on that display with no per-module early return. It costs one duplicate run of the chain for the preview display.
- Status ("cycle in Display chain", "not per-display yet: ...", memory budget) goes to `nodeGraphDisplayLaneStatus()` and `console.warn`; Display Out has no face, so it is not shown on the module yet.
- With Include Picture Modules on, the chain modules' own faces are lanes too; they repaint every frame, so they re-run every frame even when the displays are static (3 lane runs per frame for a 3-stage chain in the probe below).
- Step 7 (Perform) was not tested. Step 8 (stage-major batching) was not built: the measured cost below did not call for it.

Measured (`scripts/probe_display_lanes_perf.mjs`, ArchIV, headless Chrome on SwiftShader at DPR 1, chain Subpixel -> Screen Glass -> Brightness Contrast, 184 x 69 px displays, 20 frames each, lane pass time). "Dirty" forces every lane to re-run every frame. 50 displays put 40 on screen (only visible displays get lanes), plus the 3 chain module faces.

| Displays | Lanes | Static, ms per frame | Dirty, ms per frame | Stage steps per frame (dirty) | Lane memory |
| --- | --- | --- | --- | --- | --- |
| 1 | 4 | 0.36 | 0.35 | 12 | 3.2 MB |
| 10 | 13 | 0.39 | 0.57 | 39 | 6.2 MB |
| 50 (40 visible) | 43 | 0.38 | 1.12 | 129 | 16.4 MB |

The times are CPU submit time; with `gl.finish()` around the pass the numbers were the same on SwiftShader, so GPU fill on a real GPU is not measured here.

## 1. The problem in one paragraph

Today `nodeGraphDisplayFxCapture` (`public/node-graph-screen-fx.js`) copies every display's face texture into ONE screen-sized texture, each at its on-screen rect (`nodeGraphDisplayFxFor` records `x0,y0,x1,y1` in device pixels from the graph camera), and publishes that as Display In. The shader chain (Subpixel, Screen Glass, Brightness Contrast, ...) then runs once over the whole screen picture, and each display quad samples its rect of Display Out's result. So every effect is in **screen space**: its pixel grid, its centre, its edges and its `uResolution` are the screen's, not the display's. Pan or zoom the graph and the displays slide under the effect. That is a Viewport In / Out effect in disguise, only cropped back to the tiles.

## 2. What is already true in the code (the design leans on this)

1. **Every display already owns a native-resolution texture that ignores pan and zoom.** `faceEnsure` in `public/lib/visual/picture-device.js` creates one texture per face key (`"<nodeId>#<slot>"`, `nodeGraphDisplayFaceKey`) sized to the face box, which `nodeGraphDisplayCanvasSize` / `nodeGraphSizeDisplayCanvas` set as layout CSS box x `devicePixelRatio` (cap 2). Graph zoom is a camera over those pixels (`DISPLAY_SCALE_REWRITE.md`, APP_POLICY §15). Nothing needs to be rendered "at native size": it already is.
2. **Every face texture has a change counter.** `entry.gen` is bumped by the one paint path (`nodeGraphSharedGlCopyToContext`, `picture-device.js`, and `nodeGraphSharedGlFaceFill`). It is a free "this display changed" signal.
3. **Every picture shader module is already host-agnostic.** Subpixel, Screen Glass (`screenBend`), Brightness Contrast, Chroma Color, Place, Aberration, Kaleidoscope, CRT Raster, Screen Shake, Bloom & Glow, Analog Signal / Distortion, Video Delay, Video Feedback and Image Burn all follow the same shape in `public/modules/<type>/<type>-gl.js`: a shared device (program + uniform locations, created once per GL context) plus `Ensure(host, w, h)` / `Step(host, options)` where `host` is just an object that carries a renderer under a key (`host[KEY]`), sized to the **incoming picture** (`subpixel-display.js` passes `picture.width/height`). The "host" is today the module's face box, but nothing requires that. Pass any object and you get an independent set of surfaces. That is the lane.
4. **One hook decides what a display quad samples.** `drawImages` in `public/lib/visual/gl-line-renderer.js` (~line 3370) calls `nodeGraphDisplayFxFor(batch, im, face, quad)` for every display face quad, in the workspace plates pass, Perform face hosts, whole-module tiles, Mini Perform and screen solo (they all end in `drawImages`). It already swaps the texture and UV rect. Jack holes, ink (frame and labels, drawn after the picture at screen resolution by `nodeGraphGlGraphDrawDisplayInk`), z-order and the nearest-above-2.5x rule are all outside that hook, so they do not change.
5. **`nodeGraphDisplayFxFor` already runs once per visible face per plates pass**, and `nodeGraphDisplayFxBatchStart` drops records of faces that left the workspace (except Perform-visible ones). So the existing `st.display.faces` map is already "the set of displays being drawn right now". The per-display chain reuses it as its work list instead of inventing a visibility system.
6. **The 📺 graph (`nodeGraphPictureEdges`: `inlets`, `upstream`) and the video-graph pull-based culling already know the Display In -> ... -> Display Out path.** Display Out is already an always-visible sink in `neededSet()` (`node-graph-video-graph.js`).

## 3. Design: a lane per display

**Lane** = one display's private run of the Display chain. A lane is a plain JS object keyed by face key:

```
lane = {
  key,                 // "<nodeId>#<slot>", the face key
  w, h,                // the face texture size, in pixels
  seenGen,             // face entry.gen at the last run
  epoch,               // chain epoch at the last run
  input,               // surface w x h: the face texture, flipped to picture orientation
  stages: Map(nodeId -> hostObject),   // one module renderer per chain module
  out: texture,        // the last stage's output texture (what the quad will sample)
  bytes, lastRunFrame
}
```

Each frame, in the screen-fx tick, for every lane that is **visible and dirty**:

1. **Ingest.** One small blit copies the display's face texture into `lane.input` (the face texture is top-down, 📺 pictures are bottom-up, so this is where the flip happens, exactly as `kit.face` does in `nodeGraphDisplayFxCapture` today). Nothing is drawn at a screen rect. There is no screen-sized texture anywhere.
2. **Stages.** For each module on the path Display In -> Display Out, in topological order, call that module's own existing `Ensure(laneHost, w, h)` and `Step(laneHost, options)` with `options.picture = previous stage's output`, `options.nodeId = ""` (so it does not publish a shared picture) and the module's current parameters. The picture is the display's own, so `uOutSize` / `uResolution` is the display's own size. **That alone fixes the Subpixel limit**: its grid is anchored to the display's top-left, the display is the whole picture, pan and zoom cannot reach it.
3. **Output.** The last stage's texture becomes `lane.out`. A display quad then samples it through `nodeGraphDisplayFxFor`, returning `{ texture: lane.out, rect: [0, 1, 1, 0] }` (the whole texture, v flipped). No per-tile crop, no tile map, no neighbour to leak into.

### Why this is "organic" and also cheap

The effect is applied to the display's own pixels before they are drawn on the plate. A display is processed exactly the same whether it is panned, zoomed, in Perform, in a Mini Canvas or in a Metamodule mirror, because they all sample the same lane output through the same hook (`nodeGraphDisplayFxFor` looks the lane up by face key). It is not a post-process on top of anything. Nothing about the plates, cables, dots, parameter faces or ink is touched.

### Which displays get the chain

- **All display faces that are being drawn** (`node-display-face` boxes with a face texture): workspace, Perform, Mini Perform, whole-module tiles, screen solo, Metamodule mirrors. That is "every display", and it is what Argi asked for.
- **Include Picture Modules** (Display In switch, already built, default On) stays: Off leaves picture-module faces (Screen Glass, Subpixel, Viewport In/Out, Display In/Out, ... `nodeGraphDisplayFxIsPicture`) out of the chain. On gives the existing one-frame hall of mirrors, which cannot freeze because a lane's input is always the raw face texture, never the lane's own output.
- Not processed in v1, shown raw: quads whose source is not a face texture (an `Image` or Canvas module bitmap uploaded through `s.texCache`, and `glSnapshot` textures). They never call `nodeGraphDisplayFxFor` today either (`face && ...`).
- One Display In per patch stays (`uniqueInPatch: "block"`), so "per Display In scope" does not arise. No per-display opt-out (Decision 5): every display is processed. Include Picture Modules stays as the one filter.

### What each module needs (one small adapter, no shader rewrite)

New shared registry, new file `public/node-graph-display-lanes.js` (loaded after `node-graph-screen-fx.js` in `public/index.html` and `public/perform.html`, with the usual `?v=` bump):

```
nodeGraphDisplayLaneRegister("subpixel", {
  params: (nodeId) => ({ ...same object the face draw builds today... }),
  ensure: nodeGraphSubpixelGlEnsure,
  step: nodeGraphSubpixelGlStep,
  output: (host) => host[KEY].shown.texture,   // the finished surface the module publishes today
  dispose: nodeGraphSubpixelGlDispose,
  animated: false,    // true when the output changes with time alone (Analog Signal)
  stateful: false     // true when it keeps history (Video Feedback, Video Delay, Image Burn)
})
```

For each module this is: pull the options-building block out of `drawNodeGraph<X>FaceItem` into `params(nodeId)` (the face draw then calls the same function, so there is one source), add an `output` accessor (each gl file already holds its finished surface: `shown`, or `read` for Video Delay), add the register call. About 10 to 20 lines per module, shaders untouched. The parameter reader stays `nodeGraphPictureParam`, so MOD cables work.

A module's own little screen: see §7.

### Stage signature and dirty rule (the efficiency core)

Per frame, once per stage (not per lane): `sig = JSON.stringify(params(nodeId))` plus the frame time if the stage is `animated`. If any stage's signature changed, `chainEpoch += 1`, which makes every lane dirty once. A lane re-runs only if `face.entry.gen !== lane.seenGen` (the display repainted) or `lane.epoch !== chainEpoch`. A static display under a static chain costs 0 passes. A modulated parameter changes its signature every frame, so that case re-runs everything every frame, correctly.

The quad redraw is dirty-driven too: today the plates batch replays every frame while Display Out is on (`nodeGraphDisplayFxResolve`). New rule: ask for `nodeGraphGlGraphPresentDisplaysSoon()` only when at least one lane produced a new `out` this frame, or the camera moved (that already redraws), or the chain switched.

### Chain shape

- The set of stages is the modules on a 📺 path from Display In to Display Out (walk `nodeGraphPictureEdges().inlets` back from Display Out's `rgba`, keep only nodes reachable from Display In). A DAG is fine (a stage may also read other 📺 inputs, for example a Screen Space Shader sampler; those read the normal published picture of non-lane sources such as an fBm Field, via `nodeGraphPictureRead`). A cycle is refused loudly (Display Out status "cycle in Display chain"); feedback inside the chain is what Video Feedback is for.
- `nodeGraphScreenFxChainFed(outputId)` still gates it: an unfed Display Out shows raw displays.
- A chain containing a module with no lane adapter (Viewport In / Out, anything not yet registered) is **not run**; Display Out shows its status ("not per-display yet: Video Feedback") through the existing `nodeGraphScreenFxSetStatus` path and the displays stay raw. Loud, not silent (APP_POLICY §1, §10).
- Screen Space Shader (user GLSL, `nodeGraphScreenFxRunShader`): its program map is already per node id and shared; only its output ping-pong pair needs a lane key (`id|laneKey`), and `uResolution` becomes the lane size.

## 4. Render-target lifecycle and sizing

- **Size = the face texture size.** `lane.w/h = face.w/h`, already CSS box x DPR(<=2), already capped at the device's 4096. Graph zoom and pan never change it; a display resize, a DPR change or a view switch does, and then `Ensure` reallocates the stage hosts the way it does today.
- **Created lazily** the first time a face is drawn with the chain on. That frame the quad draws raw (the lane has no output yet); the next frame shows the processed picture. Same one-frame lag Display In has today.
- **Freed** when the face leaves `st.display.faces` (the existing batch-start rule: a full plates pass that did not report it, and it is not Perform-visible), when Display In/Out leaves the patch, on context loss (`SoemGl.watchContextLoss`), and when the face is deleted (`nodeGraphSharedGlFaceForget`). Each stage host is disposed through its module's own `dispose`.
- **Never read and written in the same frame.** A lane's `input` is written by the ingest and only read by stage 1; each stage reads the previous stage's `shown`; the quad reads `lane.out` in the next plates replay. The existing "capture the raw layer, never the processed picture" rule holds by construction.
- **Always native resolution (Decision 4).** Lane size is the face texture size at every zoom. A zoomed-out view of 50 displays still costs 50 native-size runs when they are dirty. A half / quarter zoom-out size is not in this plan; only revisit later if the step-3 numbers on ArchIV show a real problem.
- **Memory.** Per display, per stage: two RGBA8 surfaces (about 8 bytes per pixel), plus the input (4) and nothing extra for the output (it is a stage texture). Estimate with 3 stages for a 320 x 200 CSS display: 1x DPR about 2 MB, 2x DPR about 7 MB. 50 visible displays: roughly 100 MB at 1x, 350 MB at 2x. Hidden lanes are freed, so this is only the visible set. A later optimisation shares scratch surfaces between stateless stages by size class (only `out` must persist per lane). Over budget is a loud status on Display Out ("Display chain: 12 displays not processed, memory"), never a silent skip (APP_POLICY §23).

## 5. Efficiency (estimates from the plan; measured numbers are in §0)

Assumptions: a 320 x 200 CSS display; chain = Subpixel -> Screen Glass -> Brightness Contrast (3 stages); v1 calls each module's existing `Step` per lane (about 15 to 25 GL calls, roughly 0.05 ms CPU each, which is the usual WebGL cost per small draw) plus 0.02 ms for the ingest blit. GPU fill is small: one run at 2x DPR is about 0.25 Mpx per pass.

| Displays visible and changing every frame | New per-display CPU | New GPU fill per frame | Today's screen layer |
| --- | --- | --- | --- |
| 1 | about 0.2 ms | about 1 Mpx | about 0.5 ms CPU, 8 to 32 Mpx (4 screen-sized passes at 2 to 8 Mpx) |
| 10 | about 1.7 ms | about 10 Mpx | same, constant |
| 50 | about 8.5 ms worst case (half a 60 fps frame) | about 50 Mpx | same, constant |

Reading it honestly: the per-display path is cheaper than the screen layer for GPU fill at any count where the displays cover less than the screen, and about the same or cheaper in CPU up to roughly 10 displays. It is more expensive in CPU only when dozens of displays are visible AND all change every frame. What pulls that down in practice:

1. **Dirty skip** (display unchanged and chain unchanged = 0 passes). Static scopes, paused engine, tuner faces: free.
2. **Visible-only** (the existing face records) and **sleep** (video graph `neededSet`).
3. **Stage-major batching** (step 8, after measuring): run each stage across all dirty lanes in one loop, bind the program and set the parameter uniforms once, then only bind the lane's input / output and draw. That is about 5 calls instead of 20 per lane-stage, so roughly 0.015 ms; 50 displays x 3 stages is about 2.5 ms.

Never a chain per display on the CPU side that rebuilds programs: programs, uniform locations and the quad are shared per module device; only the tiny per-lane surfaces differ. Why not an atlas (pack all displays into one texture and run each stage once)? WebGL2 has no layered rendering without extensions, so an atlas still needs one draw per display per stage (scissored), and it forces every shader to become tile-aware (tile id texture and rect table for edge-based effects like Screen Glass, Place, Kaleidoscope, Bloom blur kernels clamped to a tile). That is the earlier Phase 3. It saves state changes, not draws, and costs a rewrite of 15 shaders. Not recommended; the stage-major loop gets the same saving without touching shaders.

## 6. Non-GPU and unusual displays

- APP_POLICY §3: every module display is WebGL2 into a face texture, so every real display is covered. Parameter faces (knobs, sliders, choice rows) are not displays and are never processed (unchanged).
- DOM or 2D-canvas display leftovers: none are in the chain path. A face box with no texture yet shows nothing today and is skipped (`faceTexture` returns null).
- Metamodule shell mirrors (`display-layer-compositor.js` -> `nodeGraphGlLinesImage` of the face) go through `drawImages` with the same face texture entry, so they sample the same lane by face key and show the processed picture too. Verify once (step 7). Meta root views are drawn by the workspace pass and need no change.
- Non-face quads (Image, Canvas bitmaps, `glSnapshot`): raw, see §3.

## 7. Module faces, Display In / Out faces, Perform, peek, Viewport

- **Chain modules' own little screens (Decision 1).** Today they preview the whole screen layer, scaled. With N lanes there is no single picture. Each lane keeps every stage's output texture, so a module's screen can show one lane's stage. The **preview lane** is the last selected display module, with a fallback (rules below). After a lane run, if the preview lane re-ran or the preview target changed, publish its stage texture for each chain module (`nodeGraphPicturePublish(nodeId, tex, w, h, { byReference: true })`) and have the module's face draw present that texture instead of stepping on its own (a three-line early return in each `drawNodeGraph<X>FaceItem`, through one shared helper `nodeGraphDisplayLanePreview(nodeId)`). Display In's screen shows the preview lane's input, Display Out's its final output. A preview blit must not run every frame on an unchanged target (the module screens are displays too and would wake their own lanes). Switching last-selected only changes which lane is published; it does not re-run every lane.
  - **What "last selected" means.** Use the existing helper `nodeGraphLastSelectedModuleId()` in `public/node-graph-selection.js`. It returns `nodeGraphMvp.lastSelectedModuleId` when that module still exists (`nodeGraphPatchNode`) and is in `activeNodes`, else `""`. It is written by `nodeGraphRememberLastSelectedModule`, called from `setNodeGraphSelection` whenever the selection is type `"node"` or `"nodes"`. The stored id is `nodeGraphSelectedNodeIdsInOrder(selection)[0]`. A single click stores that module. A multi-selection stores the first-added module: `setNodeGraphNodeSelection` keeps earlier ids first and appends newly added ones ("first added stays first, leftmost in F-grid"), so the remembered module is the first one added to the current selection, not the most recently shift-clicked one. That is how last-selected already works for Command Center (`nodeGraphCommandCenterFocusNodeId` falls back to the same function); do not invent a second last-clicked tracker. Clicking empty workspace or a wire does not clear `lastSelectedModuleId`, so the preview keeps that module until another module is selected, or the module is deleted / leaves `activeNodes`. Do not use `nodeGraphModuleActionTargetNodeId()` as the preview source: that is the live selection only and returns null when nothing is selected, which would blank the preview on a click in empty space.
  - **Choosing the lane.** If `nodeGraphLastSelectedModuleId()` has at least one included display face (a lane), use that module's first display slot (`nodeGraphDisplayFaceKey`) as the preview lane. A picture module is allowed if the user last-selected it (Include On gives the usual one-frame hall of mirrors; Include Off excludes it and falls back). Fallback when last-selected is empty, the module has no display, or all its displays are excluded by Include Picture Modules: the first included non-picture display in patch order. Keep the preview lane in the work list even if that module is scrolled off the workspace, so the chain modules' screens do not go blank.
- **Perform and Performance view (`perform.html`).** `perform.html` and `index.html` load the same scripts (same `node-graph-screen-fx.js`, `node-graph-video-graph.js`, `picture-device.js`, `node-graph-gl-graph.js`; compare the script lists), so there is no second code path. Perform face hosts (`nodeGraphGlGraphPresentFaceHost`), whole-module tiles (`nodeGraphGlGraphPresentTile` / `ReplayTile`) and Mini Perform (`node-graph-gl-mini-perform.js`) all draw display quads through `drawImages`, so the lane output is what they show, at the face's own native resolution (sharper than today, where Perform cropped a screen-sized layer). A Perform-visible display whose module is scrolled off the workspace keeps its record in `st.display.faces` (existing `nodeGraphDisplayFxBatchStart` rule), so its lane keeps running. No Perform-only compositor.
- **Peek (hold R).** Unchanged: `d.out = null`, quads draw raw faces, lanes keep running so releasing R does not hitch.
- **Viewport In / Out.** Unchanged and not touched. The scene composite sees processed display quads exactly as it does now, because they are drawn in the plates pass. Display chain then Viewport chain still composes, with no shared texture between them.
- **Hit testing, ink, holes.** Unchanged (see §2, item 4).
- **Nearest above 2.5x.** `drawImages` sets the sampler filter on the face texture only. A lane output is a different texture, so `nodeGraphDisplayFxFor` / `drawImages` must set `TEXTURE_MIN/MAG_FILTER` on `fx.texture` from `im.nearest` before the draw (the capture code does the same for faces today). Otherwise the zoomed-in processed display would be blurry while the raw one is crisp.

## 8. How this replaces the current screen-layer path (hard cutover, APP_POLICY §1)

Delete in the same series, no flag, no second path:

- `nodeGraphDisplayFxCapture`, `st.display.layers`, `layerIndex`, the layer ping-pong, and the `kit.face` / `NODE_GRAPH_SCREEN_FX_FACE_VS` capture program in `node-graph-screen-fx.js` (the ingest reuses a trimmed copy).
- The `rect`, `spill` and `imgFxRect` UV-crop plumbing in `drawImages` (`gl-line-renderer.js`): the hook returns a whole texture. The `spill` branch (plate-sized quad for Mask Off) goes.
- Display In no longer publishes a screen picture. Its 📺 out now means "per display" (Display In -> chain). Its description and tooltip say so.
- **Mask to Tiles** (`maskToTiles`, the Display Out face row, its tooltip): removed. With a per-display picture nothing can spill. A saved `maskToTiles` is an unknown key and is ignored as absent (§1). Spilling an effect (a glow) beyond the display would need an overscan margin per lane; that is a later feature, not in this plan (Decision 2).
- `docs/DISPLAYS_IN_OUT_PLAN.md`: rewrite the status block, the "faces are not their own canvas" and "Cost" sections and delete Phase 3, pointing at this plan. `RGB-SUBPIXEL-1.md`: strike the "Known limit" paragraph; the Pixel Size tooltip drops "(for Display In, the display layer)".

## 9. Migration of existing patches

No repo patch uses Display In / Display Out (searched `patches/`: only Argi's sketch pad `patches/bugs/music player stopped working.json`, which is his and is not touched). No migrator. A patch that wires Display In -> Subpixel -> Screen Glass -> Display Out keeps loading and now simply shows the per-display result. The visible differences are the intended ones: the grid and the glass follow each display; Mask to Tiles is gone. No load-time alias or shim of any kind.

## 10. Build order (small, committable, each leaves the app working)

Each step: implement, run only its listed tests, commit, stop. Every edit to `public/index.html` and `public/perform.html` (script tags and `?v=` bumps) must be a minimal targeted edit: those two files currently carry other agents' uncommitted changes and were wiped once today. Check `git diff` on both first and stage only your own hunks (coordinate with MasterBot before committing them).

1. **Lane registry, no GL.** `public/node-graph-display-lanes.js`: `nodeGraphDisplayLaneRegister`, chain resolve (path from Display In to Display Out, topological, cycle and unsupported-module detection), stage signature and dirty rule, lane lifecycle (create, resize, free), `chainEpoch`. Pure-logic test `scripts/test_display_lanes.mjs` (vm style like `scripts/test_subpixel.mjs`): ordering, DAG, cycle refusal, dirty rule (gen change, epoch change, static = no run), free-on-leave, preview-lane choice (last-selected display, last-selected with no display falls back, empty last-selected falls back to the first plain display, last-selected survives a deselect, multi-select uses first-added / `selectionOrder[0]`).
2. **Ingest + switch the quads to lanes, delete the screen-layer path (§8) in the same commit.** With zero registered modules a Display In -> Display Out cable is the identity; a chain with an unregistered module shows the loud status and raw displays. Probe `scripts/test_display_io_identity_browser.mjs` (real page, `nodeGraphSharedGlFacePixels` on one face, compare raw vs In -> Out).
3. **Subpixel adapter (first module) + measurement probe.** The known failing case: Display In -> Subpixel -> Screen Glass -> Display Out. Test: pan and zoom the graph, same display pixels (the existing two-zoom test idea from `60b54c20`, now on the real lane), the grid origin sits at each display's top-left. The probe `scripts/probe_display_lanes_perf.mjs` records CPU ms per frame and GL call counts at 1 / 10 / 50 displays; one run on ArchIV, paste the numbers into this doc's §5.
4. **Stateless adapters, two commits:** (a) Brightness Contrast, Chroma Color, Screen Glass; (b) Place, Aberration, Kaleidoscope, CRT Raster, Screen Shake, Bloom & Glow, Analog Signal, Analog Distortion. Each commit: its modules' static test plus one browser pixel check that a lane output differs from the raw face and matches the same module run on a standalone picture of the same size.
5. **Screen Space Shader lane run** (lane-keyed output pair, lane `uResolution`).
6. **Module screens and Display In / Out faces** (§7 preview lane: last selected display, fallback to the first plain display), plus the filter-on-`fx.texture` fix for nearest above 2.5x. Browser check: click a display, confirm the chain modules' screens follow it; click empty workspace, confirm they keep that display; click a module with no display, confirm the fallback.
7. **Perform and friends.** Check Perform face host, whole-module tile, Mini Perform, screen solo and a Metamodule mirror all show the processed picture; a Perform-visible display on a scrolled-off module keeps updating. Browser probe, one patch with five displays.
8. **Efficiency pass, only as the step-3 numbers justify:** dirty-driven plates replay, stage-major batching, shared scratch for stateless stages. No zoom-out size cut (Decision 4).
9. **Stateful modules last (Decision 3)** (Video Delay, Video Feedback, Image Burn): per-lane history and memory budget status. They stay "not per-display yet" until this lands.
10. **Docs:** `DISPLAYS_IN_OUT_PLAN.md`, `RGB-SUBPIXEL-1.md`, `handoffs/INDEX.md` row.

## 11. Risks

- **CPU at dozens of visible, animated displays** (§5). Mitigated by dirty skip and step 8; measured at step 3 before more is built.
- **Memory** with many visible displays at DPR 2 (§4). Hidden lanes freed, loud budget status, scratch sharing as a follow-up. A zoom-out size cut is not in this plan (Decision 4).
- **Subpixel cell size is in picture pixels, as for Viewport.** A DPR 2 display has twice the pixels, so Pixel Size 8 looks half as big on a DPR 2 screen as on DPR 1. Same as the Viewport chain today; noted, not changed. (A `uPixelRatio` could fix it later.)
- **Graph zoom now pixelates the effect with the display** (§15: zoom pixelates). That is the point, but Argi will see a Subpixel grid grow with the display when zooming in, and go crisp (nearest) above 2.5x.
- **Module faces repainting forever.** If a chain module's screen is also a display in the chain, republishing the preview each frame wakes its lane each frame. The "only when the preview lane re-ran" rule in §7 exists for this; test it.
- **Alpha and orientation at ingest.** Face textures are top-down, pictures bottom-up, and the alpha convention is whatever `kit.face` / `faceBlendFor` produce today. The identity test in step 2 is what catches a flip or a darkening.
- **Time lag.** Lane output is computed in the screen-fx rAF and drawn in the next plates replay: one frame behind, the same as today. The old plan's "one frame driver" remains a later idea.
- **Shared files.** Every module's display file and `index.html` / `perform.html` are touched; many agents have dirty files. Commit by path.

## 12. Decisions (Argi, 2026-12-01)

From t59u. These close the earlier open questions.

1. **Chain module preview shows the last selected display module.** With one chain per display there is no single result. Each chain module's own little screen (and Display In / Display Out's faces) shows the processed result of the last selected display module. "Last selected" is `nodeGraphLastSelectedModuleId()` in `public/node-graph-selection.js` (see §7): it is the module stored when a node selection is applied, survives a click on empty workspace or a wire, and in a multi-selection is the first-added module (`selectionOrder[0]`). Fallback when none is selected yet, or the last-selected module has no included display: the first included non-picture display in patch order.
2. **Remove Mask to Tiles.** Yes. Each display is processed on its own, so nothing can spill onto a neighbour or the plate. The switch, the Display Out face row, and the `spill` path go (see §8). A saved `maskToTiles` is an unknown key and is ignored as absent (APP_POLICY §1). An overscan glow past a display's edge would be a later feature, not in this plan.
3. **Ship the three modules with history last.** Yes. Video Delay, Video Feedback and Image Burn need their own history per display, which is the memory-heavy part. Ship all the stateless effects first (Subpixel, Screen Glass, Brightness Contrast, Chroma Color, Place, Aberration, Kaleidoscope, CRT Raster, Screen Shake, Bloom & Glow, Analog Signal / Distortion, Screen Space Shader). Until the three are done, a chain containing one shows "not per-display yet" and the displays stay raw (step 9).
4. **Full native resolution.** Yes. Lane size is always the face texture size (CSS box x DPR, cap 2). No half / quarter zoom-out size in this plan. Revisit only later if the step-3 numbers on ArchIV show a real problem.
5. **No per-display opt-out.** Every display is processed. Include Picture Modules stays as the one filter (picture-module faces on or off). No switch in Display Settings to keep one scope clean.

## Standing rules

- `patches/bugs/` is Argi's sketch pad. Skip it and never edit it.
- No push. No stash, reset, force, branch switch or amend. Commit only your own files by path (`git commit -- <path>`), waiting on `index.lock`.
- No legacy helpers, aliases, dual keys or migration layers (APP_POLICY §1). Delete the replaced path in the same change.
- Parameter definitions own ranges and tooltips (§25); no hover pop-ups (§12); no arrow cursors (§24); displays are WebGL2 only (§3).

## Testing scope

- Test only the touched files and their direct dependents: the lane registry, `node-graph-screen-fx.js`, `gl-line-renderer.js` `drawImages`, the module you are adapting, and the Display In / Out definitions.
- Run each test once; after a fix, re-run only the tests that failed.
- No full-patch or all-module testing unless Argi explicitly approves it in chat. This plan cannot pre-authorize it.
- 15-minute time box per step. No REAPER.
- Commit, then stop after reporting. Argi does his own flow testing in the app.
