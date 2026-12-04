# Circuit Explorer Diagram

## Approved Direction

Use a read-only, compact projection of the saved builder layout, not an
auto-arranged graph. Preserve the author's spatial organization. Render labeled
boxes, collapsed input/output anchors, and actual connections. Omit sliders,
displays, custom face widgets, and performance controls.

The Circuit tab is placed before Canvas and Text. Text remains the current
default. The initial implementation lives in node-graph-presets-page.js.

Argi's implementation refinement: one inlet and one outlet per module, no port
name lists. Each box has a fixed compact title height; width fits its title but
does not exceed its saved width. Saved top-left anchors stay unchanged. Parallel
connections between the same ordered module pair share one visible wire, with
all real endpoints retained in the cached model. No virtual portal cables.

## Layout Options

1. Full builder miniature: most faithful, but labels and widgets become too
   small. Do not use as the initial design.
2. Saved positions with compact boxes: recommended. Keep saved top-left anchors
   anchors; shrink width to the title and height to one title row, as if all
   face controls and port lists were hidden. Never alter the saved patch.
3. Auto-arrangement: potentially denser, but disrupts familiar grouping, needs
   feedback-loop handling, and can jump between variations. Defer it.

Collapsing boxes leaves vertical gaps. Accept these first; fit the bounds of
the compact boxes, not the old full module rectangles. If a sparse circuit is
still unreadable, consider an explicit Compact Layout option later. Do not
silently reposition modules or introduce collision resolution in v1.

## Implementation Queue

1. Audit existing graph snapshot, node placement, port labeling, wire geometry,
   WebGL text, and camera helpers. Identify pure reusable pieces, not live DOM
   or engine dependencies. Inspect multiport, portal, modulation, and spectral
   connections before settling the projection contract.
2. Build a pure diagram model from the selected preset's parsed patch, using
   the Explorer detail cache. Include node id/type/alias, saved position,
   compact rectangle, labeled port anchors, and actual endpoint connections.
   Dynamic ports must come from that patch, never the currently loaded circuit.
   Keep unknown nodes visibly represented; do not fabricate connections.
3. Prove one read-only diagram with the existing shared WebGL primitives and
   shader text rendering. All diagram graphics are WebGL/shaders: no SVG,
   Canvas 2D, or HTML module-face fallback. Do not relocate or shrink the live
   builder DOM, instantiate DSP, or start a second audio engine.
4. Add zoom-to-fit with a small inset. Preserve aspect ratio and use current
   device-pixel ratio. The existing Explorer splitters determine viewport size.
   Recompute fit on selection, active-tab entry, and panel resize. Empty and
   one-node patches must have well-defined bounds.
5. Add pan/zoom only if fit-only is insufficient. Keep diagram camera state
   separate from builder camera state. No module selection/editing, wiring,
   dragging, DSP meters, or animated scope faces in this pass.
6. Integrate cached models for originals and variations. Render only Circuit
   when active; Text and Performance remain independent. Handle stale fetches
   by selected item identity. Request draws from selection, resize, camera, or
   GL restoration events, never an idle polling timer or perpetual frame loop.
7. Verify a tiny circuit, Analog Horror portals, a dense feedback circuit,
   dynamic ports, and a variation. Confirm the live patch, dirty state,
   builder camera, engine state, and saved files remain unchanged. Check
   viewport/DPR changes, readable GL labels, nonblank output, hidden-tab idle
   behavior, and context cleanup. Commit a bounded proof before adding extras.

## Boundaries

- No engine C++, plugin build, scheduler, new shared renderer framework, or
  cross-project dependency.
- No patch migration or writeback of projected layout.
- Reuse wire styles and antialiasing policy; no decorative circuit symbols
  unrelated to real modules or invented badges.
- Explicit approval is needed before auto-arrangement or a broad renderer
  extraction. A narrowly scoped diagram adapter is the initial target.

## Follow-up Decisions

- Should Circuit become the default tab once the diagram is working?
- Saved overlapping anchors are not automatically untangled. Consider explicit
  compaction only if the title-only boxes still overlap in authored circuits.
